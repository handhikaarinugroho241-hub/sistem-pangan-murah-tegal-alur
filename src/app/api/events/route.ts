import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/auth";
import { createEventSchema } from "@/lib/validators";
import { checkRptraOperationalStatus } from "@/lib/subscription";
import { recordAuditLog } from "@/lib/audit";
import { EventStatus } from "@prisma/client";

export async function GET(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  const { searchParams } = new URL(req.url);
  const rptraIdParam = searchParams.get("rptraId");

  const where: Record<string, unknown> = {};

  if (session?.role === "ADMIN_RPTRA") {
    // Admin RPTRA hanya boleh melihat RPTRA miliknya sendiri
    where.rptraId = session.rptraId;
  } else if (session?.role === "WARGA") {
    // Warga otomatis hanya melihat kegiatan pada RPTRA sesuai RW binaannya
    where.rptraId = session.rptraId;
  } else if (rptraIdParam && rptraIdParam !== "ALL") {
    where.rptraId = rptraIdParam;
  }

  const events = await prisma.event.findMany({
    where,
    orderBy: [{ eventDate: "asc" }, { createdAt: "desc" }],
    include: {
      rptra: {
        select: {
          id: true,
          code: true,
          name: true,
          address: true,
          isServiceActive: true,
          subscriptions: { orderBy: { endDate: "desc" }, take: 1 },
        },
      },
      commodities: { orderBy: { createdAt: "asc" } },
      _count: { select: { registrations: true } },
    },
  });

  return NextResponse.json({ events });
}

export async function POST(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session || (session.role !== "ADMIN_RPTRA" && session.role !== "DEVELOPER")) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  try {
    const body = await req.json();
    const parsed = createEventSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message || "Data kegiatan tidak valid." },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const targetRptraId = session.role === "ADMIN_RPTRA" ? session.rptraId : data.rptraId;
    if (!targetRptraId) {
      return NextResponse.json({ error: "RPTRA tujuan wajib ditentukan." }, { status: 400 });
    }

    // Jika Admin RPTRA, pastikan hanya untuk RPTRA miliknya dan langganan 6 bulan aktif
    if (session.role === "ADMIN_RPTRA") {
      if (data.rptraId && data.rptraId !== session.rptraId) {
        return NextResponse.json({ error: "Anda tidak memiliki akses ke RPTRA lain." }, { status: 403 });
      }
      const ops = await checkRptraOperationalStatus(targetRptraId);
      if (!ops.isOperational) {
        return NextResponse.json({ error: ops.reason || "Operasional RPTRA sedang terkunci." }, { status: 403 });
      }
    }

    const rptra = await prisma.rptra.findUnique({ where: { id: targetRptraId } });
    if (!rptra) {
      return NextResponse.json({ error: "RPTRA tidak ditemukan." }, { status: 404 });
    }

    const created = await prisma.event.create({
      data: {
        rptraId: targetRptraId,
        title: data.title,
        description: data.description || null,
        eventDate: new Date(data.eventDate),
        startTime: data.startTime,
        endTime: data.endTime,
        location: data.location,
        participantQuota: data.participantQuota,
        status: EventStatus.OPEN,
        commodities: {
          create: data.commodities.map((c) => ({
            name: c.name,
            unit: c.unit,
            totalQuota: c.totalQuota,
          })),
        },
      },
      include: { commodities: true, rptra: true },
    });

    await recordAuditLog({
      userId: session.userId,
      actorName: session.fullName,
      actorRole: session.role,
      rptraId: rptra.id,
      rptraName: rptra.name,
      action: "CREATE_EVENT",
      entityType: "Event",
      entityId: created.id,
      afterData: {
        title: created.title,
        eventDate: created.eventDate,
        participantQuota: created.participantQuota,
        commodities: created.commodities.map((c) => ({ name: c.name, totalQuota: c.totalQuota, unit: c.unit })),
      },
    });

    return NextResponse.json({ message: "Kegiatan pangan murah berhasil dibuat.", event: created });
  } catch (error) {
    console.error("Create event error:", error);
    return NextResponse.json({ error: "Gagal membuat kegiatan baru." }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session || (session.role !== "ADMIN_RPTRA" && session.role !== "DEVELOPER")) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  try {
    const body = await req.json();
    const { eventId, title, description, eventDate, startTime, endTime, location, participantQuota, status, commodities } = body;

    if (!eventId) {
      return NextResponse.json({ error: "ID kegiatan wajib disertakan." }, { status: 400 });
    }

    const existing = await prisma.event.findUnique({
      where: { id: String(eventId) },
      include: { commodities: true, rptra: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Kegiatan tidak ditemukan." }, { status: 404 });
    }

    if (session.role === "ADMIN_RPTRA") {
      if (existing.rptraId !== session.rptraId) {
        return NextResponse.json({ error: "Akses ditolak untuk kegiatan RPTRA lain." }, { status: 403 });
      }
      const ops = await checkRptraOperationalStatus(existing.rptraId);
      if (!ops.isOperational) {
        return NextResponse.json({ error: ops.reason || "Operasional RPTRA sedang terkunci." }, { status: 403 });
      }
    }

    const nextQuota = participantQuota !== undefined ? Number(participantQuota) : existing.participantQuota;
    if (nextQuota < existing.registeredCount) {
      return NextResponse.json(
        { error: `Kuota peserta tidak boleh lebih kecil dari jumlah pendaftar saat ini (${existing.registeredCount}).` },
        { status: 400 }
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (Array.isArray(commodities)) {
        for (const c of commodities) {
          if (c.id) {
            const currentCom = existing.commodities.find((item) => item.id === c.id);
            if (currentCom && Number(c.totalQuota) < currentCom.allocatedCount) {
              throw new Error(
                `Kuota ${currentCom.name} tidak boleh kurang dari jumlah teralokasi (${currentCom.allocatedCount}).`
              );
            }
            await tx.eventCommodity.update({
              where: { id: c.id },
              data: {
                name: c.name ?? currentCom?.name,
                unit: c.unit ?? currentCom?.unit,
                totalQuota: Number(c.totalQuota),
              },
            });
          } else if (c.name && c.unit && c.totalQuota) {
            await tx.eventCommodity.create({
              data: {
                eventId: existing.id,
                name: String(c.name),
                unit: String(c.unit),
                totalQuota: Number(c.totalQuota),
              },
            });
          }
        }
      }

      const ev = await tx.event.update({
        where: { id: existing.id },
        data: {
          title: title !== undefined ? String(title) : existing.title,
          description: description !== undefined ? String(description) : existing.description,
          eventDate: eventDate ? new Date(eventDate) : existing.eventDate,
          startTime: startTime || existing.startTime,
          endTime: endTime || existing.endTime,
          location: location || existing.location,
          participantQuota: nextQuota,
          status: status ? (status as EventStatus) : existing.status,
        },
        include: { commodities: true },
      });

      await recordAuditLog(
        {
          userId: session.userId,
          actorName: session.fullName,
          actorRole: session.role,
          rptraId: existing.rptraId,
          rptraName: existing.rptra.name,
          action: "UPDATE_EVENT_OR_QUOTA",
          entityType: "Event",
          entityId: existing.id,
          beforeData: {
            title: existing.title,
            participantQuota: existing.participantQuota,
            status: existing.status,
            commodities: existing.commodities,
          },
          afterData: {
            title: ev.title,
            participantQuota: ev.participantQuota,
            status: ev.status,
            commodities: ev.commodities,
          },
        },
        tx
      );

      return ev;
    });

    return NextResponse.json({ message: "Kegiatan berhasil diperbarui.", event: updated });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Gagal memperbarui kegiatan.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
