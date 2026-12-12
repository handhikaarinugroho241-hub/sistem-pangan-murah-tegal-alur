import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/auth";
import { checkRptraOperationalStatus } from "@/lib/subscription";
import { generateTicketNumber, generateVerificationCode, generateQrDataUrl } from "@/lib/ticket";
import { recordAuditLog } from "@/lib/audit";
import { maskSensitiveNumber } from "@/lib/validators";

export async function GET(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const rptraIdParam = searchParams.get("rptraId");
  const eventIdParam = searchParams.get("eventId");
  const statusParam = searchParams.get("status");

  const where: Record<string, unknown> = {};

  if (session.role === "WARGA") {
    const profile = await prisma.wargaProfile.findUnique({ where: { userId: session.userId } });
    if (!profile) {
      return NextResponse.json({ registrations: [] });
    }
    where.wargaId = profile.id;
  } else if (session.role === "ADMIN_RPTRA") {
    // Isolasi data ketat antar RPTRA
    where.rptraId = session.rptraId;
  } else if (rptraIdParam && rptraIdParam !== "ALL") {
    where.rptraId = rptraIdParam;
  }

  if (eventIdParam && eventIdParam !== "ALL") {
    where.eventId = eventIdParam;
  }
  if (statusParam && statusParam !== "ALL") {
    where.status = statusParam;
  }

  const registrations = await prisma.registration.findMany({
    where,
    orderBy: [{ createdAt: "desc" }],
    include: {
      rptra: { select: { id: true, code: true, name: true, address: true } },
      event: {
        select: {
          id: true,
          title: true,
          eventDate: true,
          startTime: true,
          endTime: true,
          location: true,
          status: true,
        },
      },
      warga: {
        select: {
          id: true,
          fullName: true,
          nik: true,
          noKk: true,
          phone: true,
          address: true,
          rt: true,
          rw: true,
        },
      },
      ticket: true,
      commodities: {
        include: {
          eventCommodity: { select: { id: true, name: true, unit: true } },
        },
      },
      distributions: { orderBy: { createdAt: "desc" } },
    },
  });

  // Generate QR Data URL untuk tiket milik warga atau detail tiket
  const enriched = await Promise.all(
    registrations.map(async (reg) => {
      let qrDataUrl: string | null = null;
      if (reg.ticket) {
        const qrPayload = JSON.stringify({
          ticketNumber: reg.ticket.ticketNumber,
          verificationCode: reg.ticket.verificationCode,
          rptra: reg.rptra.name,
          queueNumber: reg.queueNumber,
          nik: maskSensitiveNumber(reg.warga.nik),
        });
        qrDataUrl = await generateQrDataUrl(qrPayload);
      }
      return {
        ...reg,
        warga: {
          ...reg.warga,
          nikMasked: maskSensitiveNumber(reg.warga.nik),
          kkMasked: maskSensitiveNumber(reg.warga.noKk),
        },
        qrDataUrl,
      };
    })
  );

  return NextResponse.json({ registrations: enriched });
}

export async function POST(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session || session.role !== "WARGA") {
    return NextResponse.json({ error: "Hanya akun Warga yang dapat mendaftar kegiatan pangan murah." }, { status: 403 });
  }

  try {
    const body = await req.json();
    const { eventId, commodityIds } = body;

    if (!eventId) {
      return NextResponse.json({ error: "Kegiatan wajib dipilih." }, { status: 400 });
    }
    if (!Array.isArray(commodityIds) || commodityIds.length === 0) {
      return NextResponse.json({ error: "Pilih minimal satu layanan komoditas pangan." }, { status: 400 });
    }

    // 1. Validasi profil warga & aturan 1 KK = 1 NIK
    const warga = await prisma.wargaProfile.findUnique({
      where: { userId: session.userId },
      include: { rptra: true },
    });

    if (!warga) {
      return NextResponse.json({ error: "Profil identitas warga belum lengkap." }, { status: 400 });
    }

    // 2. Validasi RW binaan kembali di backend
    const rwMap = await prisma.rwMapping.findUnique({ where: { rwNumber: warga.rw } });
    if (!rwMap || rwMap.rptraId !== warga.rptraId) {
      return NextResponse.json(
        { error: "Wilayah RW Anda tidak sesuai dengan RPTRA terdaftar. Hubungi pengelola." },
        { status: 403 }
      );
    }

    // 3. Cek status langganan 6 bulan & layanan RPTRA
    const ops = await checkRptraOperationalStatus(warga.rptraId);
    if (!ops.isOperational) {
      return NextResponse.json(
        { error: ops.reason || "Layanan RPTRA sedang tidak aktif sementara waktu." },
        { status: 403 }
      );
    }

    // 4. Transaksi Database Atomik: Validasi Wilayah, Kuota, Anti-Duplikasi, Nomor Antrean, & Penerbitan Tiket
    const result = await prisma.$transaction(async (tx) => {
      const event = await tx.event.findUnique({
        where: { id: String(eventId) },
        include: { commodities: true, rptra: true },
      });

      if (!event) {
        throw new Error("Kegiatan tidak ditemukan.");
      }

      // Warga tidak boleh mendaftar ke RPTRA di luar RW binaannya
      if (event.rptraId !== warga.rptraId) {
        throw new Error(
          `Akses ditolak: Anda terdaftar di wilayah RW ${warga.rw} (${warga.rptra.name}), sehingga tidak dapat mendaftar di ${event.rptra.name}.`
        );
      }

      if (event.status !== "OPEN") {
        throw new Error("Pendaftaran untuk kegiatan ini sudah ditutup atau selesai.");
      }

      if (event.registeredCount >= event.participantQuota) {
        await tx.event.update({ where: { id: event.id }, data: { status: "CLOSED" } });
        throw new Error("Mohon maaf, kuota peserta untuk kegiatan ini sudah penuh.");
      }

      // Cek pendaftaran ganda warga yang sama atau Nomor KK yang sama pada kegiatan ini
      const duplicateReg = await tx.registration.findFirst({
        where: {
          eventId: event.id,
          OR: [{ wargaId: warga.id }, { warga: { noKk: warga.noKk } }],
          status: { not: "DIBATALKAN" },
        },
      });

      if (duplicateReg) {
        throw new Error("Anda atau Nomor KK Anda sudah terdaftar pada kegiatan ini. Pendaftaran ganda tidak diizinkan.");
      }

      // Validasi & kurangi kuota setiap komoditas yang dipilih
      const uniqueCommodityIds = Array.from(new Set(commodityIds.map(String)));
      const selectedCommodities = [];

      for (const cId of uniqueCommodityIds) {
        const com = event.commodities.find((item) => item.id === cId);
        if (!com) {
          throw new Error("Komoditas yang dipilih tidak tersedia pada kegiatan ini.");
        }
        if (com.allocatedCount >= com.totalQuota) {
          throw new Error(`Kuota komoditas "${com.name}" sudah habis.`);
        }
        selectedCommodities.push(com);
      }

      // Hitung nomor antrean berikutnya secara aman di dalam transaksi
      const lastQueue = await tx.registration.findFirst({
        where: { eventId: event.id },
        orderBy: { queueNumber: "desc" },
        select: { queueNumber: true },
      });
      const nextQueueNumber = (lastQueue?.queueNumber ?? 0) + 1;

      // Buat Pendaftaran
      const registration = await tx.registration.create({
        data: {
          eventId: event.id,
          wargaId: warga.id,
          rptraId: event.rptraId,
          queueNumber: nextQueueNumber,
          status: "MENUNGGU",
          commodities: {
            create: selectedCommodities.map((c) => ({
              eventCommodityId: c.id,
              quantity: 1,
            })),
          },
        },
      });

      // Terbitkan Tiket Unik + Kode Verifikasi QR (1 Pendaftaran = 1 Tiket)
      const ticketNumber = generateTicketNumber(event.rptra.code, nextQueueNumber);
      const verificationCode = generateVerificationCode();

      const ticket = await tx.ticket.create({
        data: {
          registrationId: registration.id,
          ticketNumber,
          verificationCode,
        },
      });

      // Update kuota terpakai pada komoditas
      for (const com of selectedCommodities) {
        await tx.eventCommodity.update({
          where: { id: com.id },
          data: { allocatedCount: { increment: 1 } },
        });
      }

      // Update jumlah pendaftar & tutup otomatis jika kuota habis
      const updatedCount = event.registeredCount + 1;
      const shouldAutoClose = updatedCount >= event.participantQuota;

      await tx.event.update({
        where: { id: event.id },
        data: {
          registeredCount: updatedCount,
          status: shouldAutoClose ? "CLOSED" : "OPEN",
        },
      });

      await tx.distributionLog.create({
        data: {
          registrationId: registration.id,
          operatorName: warga.fullName,
          action: "TIKET_DITERBITKAN",
          itemsSummary: selectedCommodities.map((c) => `${c.name} (1 ${c.unit})`).join(", "),
          notes: `Nomor antrean #${nextQueueNumber} diterbitkan otomatis.`,
        },
      });

      await recordAuditLog(
        {
          userId: session.userId,
          actorName: warga.fullName,
          actorRole: "WARGA",
          rptraId: event.rptraId,
          rptraName: event.rptra.name,
          action: "REGISTER_AND_ISSUE_TICKET",
          entityType: "Registration",
          entityId: registration.id,
          afterData: {
            ticketNumber: ticket.ticketNumber,
            queueNumber: nextQueueNumber,
            eventTitle: event.title,
            commodities: selectedCommodities.map((c) => c.name),
            autoClosedEvent: shouldAutoClose,
          },
        },
        tx
      );

      return { registration, ticket, event, selectedCommodities };
    });

    return NextResponse.json({
      message: `Pendaftaran berhasil! Nomor Antrean Anda #${result.registration.queueNumber} dengan Tiket ${result.ticket.ticketNumber}.`,
      registration: result.registration,
      ticket: result.ticket,
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Gagal memproses pendaftaran.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
