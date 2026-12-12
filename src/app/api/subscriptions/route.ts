import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

export async function GET(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session || session.role === "WARGA") {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  const whereRptra: Record<string, unknown> = {};
  if (session.role === "ADMIN_RPTRA" && session.rptraId) {
    whereRptra.rptraId = session.rptraId;
  }

  const subscriptions = await prisma.subscription.findMany({
    where: whereRptra,
    orderBy: { createdAt: "desc" },
    include: {
      rptra: { select: { id: true, code: true, name: true, isServiceActive: true } },
      invoices: {
        orderBy: { createdAt: "desc" },
        include: {
          verifiedBy: { select: { fullName: true } },
        },
      },
    },
  });

  return NextResponse.json({ subscriptions });
}

export async function POST(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session || (session.role !== "DEVELOPER" && session.role !== "ADMIN_RPTRA")) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  try {
    const body = await req.json();
    const { action } = body;

    // Developer: Buat Tagihan & Periode Langganan 6 Bulan Baru
    if (action === "CREATE_INVOICE") {
      if (session.role !== "DEVELOPER") {
        return NextResponse.json({ error: "Hanya Developer (Alvi) yang dapat membuat tagihan." }, { status: 403 });
      }
      const { rptraId, periodLabel, startDate, amount, dueDate } = body;
      if (!rptraId || !periodLabel || !startDate || !amount || !dueDate) {
        return NextResponse.json({ error: "Semua kolom tagihan wajib diisi." }, { status: 400 });
      }

      const rptra = await prisma.rptra.findUnique({ where: { id: String(rptraId) } });
      if (!rptra) {
        return NextResponse.json({ error: "RPTRA tidak ditemukan." }, { status: 404 });
      }

      const start = new Date(startDate);
      const end = new Date(start);
      end.setMonth(end.getMonth() + 6); // Periode wajib 6 bulan

      const invoiceNumber = `INV-${rptra.code}-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`;

      const created = await prisma.$transaction(async (tx) => {
        const sub = await tx.subscription.create({
          data: {
            rptraId: rptra.id,
            periodLabel: String(periodLabel),
            startDate: start,
            endDate: end,
            status: "PENDING",
          },
        });

        const inv = await tx.invoice.create({
          data: {
            invoiceNumber,
            rptraId: rptra.id,
            subscriptionId: sub.id,
            amount: Number(amount),
            dueDate: new Date(dueDate),
            status: "UNPAID",
          },
        });

        await recordAuditLog(
          {
            userId: session.userId,
            actorName: session.fullName,
            actorRole: session.role,
            rptraId: rptra.id,
            rptraName: rptra.name,
            action: "CREATE_SUBSCRIPTION_INVOICE",
            entityType: "Invoice",
            entityId: inv.id,
            afterData: {
              invoiceNumber: inv.invoiceNumber,
              periodLabel: sub.periodLabel,
              startDate: sub.startDate,
              endDate: sub.endDate,
              amount: inv.amount,
            },
          },
          tx
        );

        return { sub, inv };
      });

      return NextResponse.json({
        message: `Tagihan ${invoiceNumber} (periode 6 bulan) berhasil dibuat untuk ${rptra.name}.`,
        data: created,
      });
    }

    // Admin RPTRA: Unggah / Kirim Bukti Pembayaran (URL atau Base64 tervalidasi)
    if (action === "SUBMIT_PAYMENT_PROOF") {
      const { invoiceId, paymentProofUrl, paymentNotes } = body;
      if (!invoiceId || !paymentProofUrl) {
        return NextResponse.json({ error: "Bukti pembayaran wajib dilampirkan." }, { status: 400 });
      }

      const proofStr = String(paymentProofUrl).trim();
      const isValidProof =
        proofStr.startsWith("data:image/") ||
        proofStr.startsWith("data:application/pdf") ||
        proofStr.startsWith("/uploads/") ||
        /^https?:\/\/.+/.test(proofStr);

      if (!isValidProof) {
        return NextResponse.json(
          { error: "Format bukti pembayaran tidak valid. Unggah gambar (JPG/PNG) atau PDF." },
          { status: 400 }
        );
      }

      const invoice = await prisma.invoice.findUnique({
        where: { id: String(invoiceId) },
        include: { rptra: true },
      });
      if (!invoice) {
        return NextResponse.json({ error: "Tagihan tidak ditemukan." }, { status: 404 });
      }

      if (session.role === "ADMIN_RPTRA" && invoice.rptraId !== session.rptraId) {
        return NextResponse.json({ error: "Anda tidak dapat mengunggah bukti untuk RPTRA lain." }, { status: 403 });
      }

      const updated = await prisma.invoice.update({
        where: { id: invoice.id },
        data: {
          paymentProofUrl: proofStr,
          paymentNotes: paymentNotes ? String(paymentNotes) : null,
          uploadedAt: new Date(),
          status: "WAITING_VERIFICATION",
          rejectionReason: null,
        },
      });

      await recordAuditLog({
        userId: session.userId,
        actorName: session.fullName,
        actorRole: session.role,
        rptraId: invoice.rptraId,
        rptraName: invoice.rptra.name,
        action: "UPLOAD_PAYMENT_PROOF",
        entityType: "Invoice",
        entityId: invoice.id,
        beforeData: { status: invoice.status },
        afterData: { status: updated.status, paymentNotes: updated.paymentNotes },
      });

      return NextResponse.json({
        message: "Bukti pembayaran berhasil dikirim dan menunggu verifikasi Developer.",
        invoice: updated,
      });
    }

    // Developer: Verifikasi atau Tolak Pembayaran & Aktifkan Langganan 6 Bulan
    if (action === "VERIFY_PAYMENT") {
      if (session.role !== "DEVELOPER") {
        return NextResponse.json({ error: "Hanya Developer (Alvi) yang dapat memverifikasi pembayaran." }, { status: 403 });
      }

      const { invoiceId, decision, rejectionReason } = body; // decision: "APPROVE" | "REJECT"
      const invoice = await prisma.invoice.findUnique({
        where: { id: String(invoiceId) },
        include: { rptra: true, subscription: true },
      });
      if (!invoice) {
        return NextResponse.json({ error: "Tagihan tidak ditemukan." }, { status: 404 });
      }

      if (decision === "APPROVE") {
        await prisma.$transaction(async (tx) => {
          await tx.invoice.update({
            where: { id: invoice.id },
            data: {
              status: "PAID",
              verifiedById: session.userId,
              verifiedAt: new Date(),
              rejectionReason: null,
            },
          });

          await tx.subscription.update({
            where: { id: invoice.subscriptionId },
            data: { status: "ACTIVE" },
          });

          await tx.rptra.update({
            where: { id: invoice.rptraId },
            data: { isServiceActive: true },
          });

          await recordAuditLog(
            {
              userId: session.userId,
              actorName: session.fullName,
              actorRole: session.role,
              rptraId: invoice.rptraId,
              rptraName: invoice.rptra.name,
              action: "VERIFY_PAYMENT_APPROVED",
              entityType: "Invoice",
              entityId: invoice.id,
              beforeData: { invoiceStatus: invoice.status, subStatus: invoice.subscription.status },
              afterData: { invoiceStatus: "PAID", subStatus: "ACTIVE", isServiceActive: true },
            },
            tx
          );
        });

        return NextResponse.json({
          message: `Pembayaran ${invoice.invoiceNumber} diverifikasi. Langganan 6 bulan ${invoice.rptra.name} kini AKTIF.`,
        });
      } else {
        await prisma.invoice.update({
          where: { id: invoice.id },
          data: {
            status: "REJECTED",
            verifiedById: session.userId,
            verifiedAt: new Date(),
            rejectionReason: rejectionReason ? String(rejectionReason) : "Bukti pembayaran tidak valid atau nominal tidak sesuai.",
          },
        });

        await recordAuditLog({
          userId: session.userId,
          actorName: session.fullName,
          actorRole: session.role,
          rptraId: invoice.rptraId,
          rptraName: invoice.rptra.name,
          action: "VERIFY_PAYMENT_REJECTED",
          entityType: "Invoice",
          entityId: invoice.id,
          beforeData: { invoiceStatus: invoice.status },
          afterData: { invoiceStatus: "REJECTED", rejectionReason },
        });

        return NextResponse.json({ message: `Pembayaran ${invoice.invoiceNumber} ditolak.` });
      }
    }

    return NextResponse.json({ error: "Aksi tidak dikenali." }, { status: 400 });
  } catch (error) {
    console.error("Subscription API error:", error);
    return NextResponse.json({ error: "Gagal memproses transaksi langganan." }, { status: 500 });
  }
}
