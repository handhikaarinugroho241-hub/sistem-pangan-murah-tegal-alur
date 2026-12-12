import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/auth";
import { checkRptraOperationalStatus } from "@/lib/subscription";
import { recordAuditLog } from "@/lib/audit";
import { RegistrationStatus } from "@prisma/client";

export async function POST(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session || (session.role !== "ADMIN_RPTRA" && session.role !== "DEVELOPER")) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  try {
    const body = await req.json();
    const { action, registrationId, ticketQuery, notes } = body;

    // Aksi pencarian/verifikasi tiket berdasarkan nomor tiket atau kode verifikasi QR
    if (action === "VERIFY_TICKET") {
      const code = String(ticketQuery || "").trim();
      if (!code) {
        return NextResponse.json({ error: "Masukkan nomor tiket atau kode verifikasi QR." }, { status: 400 });
      }

      const ticket = await prisma.ticket.findFirst({
        where: {
          OR: [
            { ticketNumber: { equals: code, mode: "insensitive" } },
            { verificationCode: { equals: code, mode: "insensitive" } },
          ],
        },
        include: {
          registration: {
            include: {
              rptra: true,
              event: true,
              warga: true,
              commodities: { include: { eventCommodity: true } },
            },
          },
        },
      });

      if (!ticket) {
        return NextResponse.json({ error: "Tiket tidak ditemukan atau kode verifikasi tidak valid." }, { status: 404 });
      }

      if (session.role === "ADMIN_RPTRA" && ticket.registration.rptraId !== session.rptraId) {
        return NextResponse.json(
          { error: `Tiket ini terdaftar untuk ${ticket.registration.rptra.name}, bukan RPTRA Anda.` },
          { status: 403 }
        );
      }

      return NextResponse.json({
        message: "Tiket terverifikasi valid.",
        ticket,
      });
    }

    // Aksi pembaruan status distribusi & antrean
    if (!registrationId) {
      return NextResponse.json({ error: "ID pendaftaran wajib disertakan." }, { status: 400 });
    }

    const reg = await prisma.registration.findUnique({
      where: { id: String(registrationId) },
      include: {
        rptra: true,
        event: true,
        warga: true,
        ticket: true,
        commodities: { include: { eventCommodity: true } },
      },
    });

    if (!reg) {
      return NextResponse.json({ error: "Data pendaftaran tidak ditemukan." }, { status: 404 });
    }

    if (session.role === "ADMIN_RPTRA") {
      if (reg.rptraId !== session.rptraId) {
        return NextResponse.json({ error: "Anda tidak berhak mengubah distribusi RPTRA lain." }, { status: 403 });
      }
      const ops = await checkRptraOperationalStatus(reg.rptraId);
      if (!ops.isOperational) {
        return NextResponse.json({ error: ops.reason || "Operasional RPTRA sedang terkunci." }, { status: 403 });
      }
    }

    const nextStatus = String(action) as RegistrationStatus;
    if (!["MENUNGGU", "DIPROSES", "SELESAI", "DIBATALKAN"].includes(nextStatus)) {
      return NextResponse.json({ error: "Status distribusi tidak valid." }, { status: 400 });
    }

    if (reg.status === "SELESAI" && nextStatus !== "SELESAI") {
      return NextResponse.json(
        { error: "Distribusi yang sudah SELESAI tidak dapat dibatalkan atau dikembalikan statusnya." },
        { status: 400 }
      );
    }

    if (reg.status === "DIBATALKAN") {
      return NextResponse.json(
        { error: "Pendaftaran yang sudah DIBATALKAN tidak dapat diproses lagi." },
        { status: 400 }
      );
    }

    await prisma.$transaction(async (tx) => {
      const now = new Date();
      const updateRegData: Record<string, unknown> = {
        status: nextStatus,
        notes: notes ? String(notes) : reg.notes,
      };

      if (nextStatus === "DIPROSES") {
        updateRegData.processedAt = now;
      }

      if (nextStatus === "SELESAI") {
        updateRegData.completedAt = now;
        if (reg.ticket && !reg.ticket.isUsed) {
          await tx.ticket.update({
            where: { id: reg.ticket.id },
            data: { isUsed: true, usedAt: now },
          });
        }
        // Tandai semua komoditas telah diambil & tambah distributedCount
        for (const item of reg.commodities) {
          if (!item.isDistributed) {
            await tx.registrationCommodity.update({
              where: { id: item.id },
              data: { isDistributed: true, distributedAt: now },
            });
            await tx.eventCommodity.update({
              where: { id: item.eventCommodityId },
              data: { distributedCount: { increment: item.quantity } },
            });
          }
        }
      }

      if (nextStatus === "DIBATALKAN") {
        updateRegData.cancelledAt = now;
        // Kembalikan kuota peserta & kuota komoditas agar bisa dipakai warga lain
        for (const item of reg.commodities) {
          await tx.eventCommodity.update({
            where: { id: item.eventCommodityId },
            data: { allocatedCount: { decrement: item.quantity } },
          });
        }
        await tx.event.update({
          where: { id: reg.eventId },
          data: {
            registeredCount: { decrement: 1 },
            status: reg.event.status === "CLOSED" ? "OPEN" : reg.event.status,
          },
        });
      }

      await tx.registration.update({
        where: { id: reg.id },
        data: updateRegData,
      });

      const itemsSummary = reg.commodities
        .map((c) => `${c.eventCommodity.name} (${c.quantity} ${c.eventCommodity.unit})`)
        .join(", ");

      await tx.distributionLog.create({
        data: {
          registrationId: reg.id,
          operatorName: session.fullName,
          action: `STATUS_${nextStatus}`,
          itemsSummary,
          notes: notes ? String(notes) : `Status diubah dari ${reg.status} menjadi ${nextStatus}.`,
        },
      });

      await recordAuditLog(
        {
          userId: session.userId,
          actorName: session.fullName,
          actorRole: session.role,
          rptraId: reg.rptraId,
          rptraName: reg.rptra.name,
          action: `DISTRIBUTION_${nextStatus}`,
          entityType: "Registration",
          entityId: reg.id,
          beforeData: { status: reg.status, queueNumber: reg.queueNumber, ticketNumber: reg.ticket?.ticketNumber },
          afterData: { status: nextStatus, wargaName: reg.warga.fullName, itemsSummary },
        },
        tx
      );
    });

    return NextResponse.json({
      message: `Status antrean #${reg.queueNumber} (${reg.warga.fullName}) berhasil diperbarui menjadi ${nextStatus}.`,
    });
  } catch (error) {
    console.error("Distribution error:", error);
    return NextResponse.json({ error: "Gagal memperbarui status distribusi." }, { status: 500 });
  }
}
