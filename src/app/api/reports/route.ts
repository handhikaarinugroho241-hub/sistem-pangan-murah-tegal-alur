import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session || session.role === "WARGA") {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const requestedRptraId = searchParams.get("rptraId");
  const eventId = searchParams.get("eventId");
  const startDate = searchParams.get("startDate");
  const endDate = searchParams.get("endDate");

  // Paksa isolasi jika role adalah ADMIN_RPTRA
  const effectiveRptraId =
    session.role === "ADMIN_RPTRA"
      ? session.rptraId
      : requestedRptraId && requestedRptraId !== "ALL"
      ? requestedRptraId
      : null;

  const dateFilter: Record<string, Date> = {};
  if (startDate) dateFilter.gte = new Date(`${startDate}T00:00:00.000Z`);
  if (endDate) dateFilter.lte = new Date(`${endDate}T23:59:59.999Z`);

  const wargaWhere: Record<string, unknown> = {};
  const eventWhere: Record<string, unknown> = {};
  const regWhere: Record<string, unknown> = {};

  if (effectiveRptraId) {
    wargaWhere.rptraId = effectiveRptraId;
    eventWhere.rptraId = effectiveRptraId;
    regWhere.rptraId = effectiveRptraId;
  }
  if (eventId && eventId !== "ALL") {
    eventWhere.id = eventId;
    regWhere.eventId = eventId;
  }
  if (Object.keys(dateFilter).length > 0) {
    eventWhere.eventDate = dateFilter;
    regWhere.createdAt = dateFilter;
  }

  const [
    totalWarga,
    totalRegistrations,
    totalTickets,
    hadirCount,
    belumHadirCount,
    diprosesCount,
    dibatalkanCount,
    events,
    rptraBreakdown,
  ] = await Promise.all([
    prisma.wargaProfile.count({ where: wargaWhere }),
    prisma.registration.count({ where: regWhere }),
    prisma.ticket.count({
      where: {
        registration: regWhere,
      },
    }),
    prisma.registration.count({ where: { ...regWhere, status: "SELESAI" } }),
    prisma.registration.count({ where: { ...regWhere, status: "MENUNGGU" } }),
    prisma.registration.count({ where: { ...regWhere, status: "DIPROSES" } }),
    prisma.registration.count({ where: { ...regWhere, status: "DIBATALKAN" } }),
    prisma.event.findMany({
      where: eventWhere,
      orderBy: { eventDate: "desc" },
      include: {
        rptra: { select: { id: true, name: true, code: true } },
        commodities: true,
        _count: { select: { registrations: true } },
      },
    }),
    prisma.rptra.findMany({
      where: effectiveRptraId ? { id: effectiveRptraId } : {},
      orderBy: { name: "asc" },
      include: {
        _count: {
          select: {
            wargaProfiles: true,
            events: true,
            registrations: true,
          },
        },
        registrations: {
          where: Object.keys(dateFilter).length > 0 ? { createdAt: dateFilter } : {},
          select: { status: true },
        },
        events: {
          where: Object.keys(dateFilter).length > 0 ? { eventDate: dateFilter } : {},
          include: { commodities: true },
        },
      },
    }),
  ]);

  // Agregasi komoditas tersalurkan
  const commodityMap: Record<string, { name: string; unit: string; allocated: number; distributed: number; quota: number }> = {};
  for (const ev of events) {
    for (const c of ev.commodities) {
      const key = `${c.name}__${c.unit}`;
      if (!commodityMap[key]) {
        commodityMap[key] = { name: c.name, unit: c.unit, allocated: 0, distributed: 0, quota: 0 };
      }
      commodityMap[key].quota += c.totalQuota;
      commodityMap[key].allocated += c.allocatedCount;
      commodityMap[key].distributed += c.distributedCount;
    }
  }

  const perRptraSummary = rptraBreakdown.map((r) => {
    const selesai = r.registrations.filter((x) => x.status === "SELESAI").length;
    const menunggu = r.registrations.filter((x) => x.status === "MENUNGGU").length;
    const diproses = r.registrations.filter((x) => x.status === "DIPROSES").length;
    const dibatalkan = r.registrations.filter((x) => x.status === "DIBATALKAN").length;
    const totalKomoditasTersalurkan = r.events.reduce(
      (acc, ev) => acc + ev.commodities.reduce((s, c) => s + c.distributedCount, 0),
      0
    );
    return {
      id: r.id,
      code: r.code,
      name: r.name,
      isServiceActive: r.isServiceActive,
      totalWarga: r._count.wargaProfiles,
      totalEvents: r._count.events,
      totalRegistrations: r.registrations.length,
      selesai,
      menunggu,
      diproses,
      dibatalkan,
      totalKomoditasTersalurkan,
    };
  });

  return NextResponse.json({
    summary: {
      totalWarga,
      totalRegistrations,
      totalTickets,
      hadirCount,
      belumHadirCount,
      diprosesCount,
      dibatalkanCount,
      totalDistribusi: hadirCount,
    },
    commoditiesSummary: Object.values(commodityMap),
    perRptraSummary,
    eventsHistory: events,
  });
}
