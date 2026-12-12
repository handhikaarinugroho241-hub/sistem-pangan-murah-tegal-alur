import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { normalizeRw } from "@/lib/validators";

export async function GET() {
  const rptras = await prisma.rptra.findMany({
    orderBy: { name: "asc" },
    include: {
      rwMappings: { orderBy: { rwNumber: "asc" } },
      subscriptions: { orderBy: { endDate: "desc" }, take: 1 },
      _count: {
        select: {
          wargaProfiles: true,
          events: true,
          registrations: true,
        },
      },
    },
  });
  return NextResponse.json({ rptras });
}

// Developer: Tambah/Ubah RW Binaan atau Toggle Layanan RPTRA
export async function POST(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session || session.role !== "DEVELOPER") {
    return NextResponse.json({ error: "Akses ditolak. Hanya Developer (Alvi) yang diizinkan." }, { status: 403 });
  }

  try {
    const body = await req.json();
    const { action } = body;

    if (action === "ASSIGN_RW") {
      const rwNumber = normalizeRw(String(body.rwNumber || ""));
      const rptraId = String(body.rptraId || "");
      if (!rwNumber || !rptraId) {
        return NextResponse.json({ error: "Nomor RW dan tujuan RPTRA wajib diisi." }, { status: 400 });
      }

      const targetRptra = await prisma.rptra.findUnique({ where: { id: rptraId } });
      if (!targetRptra) {
        return NextResponse.json({ error: "RPTRA tidak ditemukan." }, { status: 404 });
      }

      const before = await prisma.rwMapping.findUnique({
        where: { rwNumber },
        include: { rptra: true },
      });

      const mapping = await prisma.rwMapping.upsert({
        where: { rwNumber },
        update: { rptraId },
        create: { rwNumber, kelurahan: "Tegal Alur", rptraId },
        include: { rptra: true },
      });

      await recordAuditLog({
        userId: session.userId,
        actorName: session.fullName,
        actorRole: session.role,
        rptraId: targetRptra.id,
        rptraName: targetRptra.name,
        action: "UPDATE_RW_MAPPING",
        entityType: "RwMapping",
        entityId: mapping.id,
        beforeData: before ? { rwNumber: before.rwNumber, rptra: before.rptra.name } : null,
        afterData: { rwNumber: mapping.rwNumber, rptra: targetRptra.name },
      });

      return NextResponse.json({ message: `RW ${rwNumber} berhasil ditetapkan ke ${targetRptra.name}.`, mapping });
    }

    if (action === "DELETE_RW") {
      const rwNumber = normalizeRw(String(body.rwNumber || ""));
      const before = await prisma.rwMapping.findUnique({
        where: { rwNumber },
        include: { rptra: true },
      });
      if (!before) {
        return NextResponse.json({ error: "Data RW tidak ditemukan." }, { status: 404 });
      }
      await prisma.rwMapping.delete({ where: { rwNumber } });

      await recordAuditLog({
        userId: session.userId,
        actorName: session.fullName,
        actorRole: session.role,
        rptraId: before.rptraId,
        rptraName: before.rptra.name,
        action: "DELETE_RW_MAPPING",
        entityType: "RwMapping",
        entityId: before.id,
        beforeData: { rwNumber: before.rwNumber, rptra: before.rptra.name },
      });

      return NextResponse.json({ message: `RW ${rwNumber} berhasil dihapus dari pemetaan.` });
    }

    if (action === "TOGGLE_SERVICE") {
      const rptraId = String(body.rptraId || "");
      const isServiceActive = Boolean(body.isServiceActive);
      const before = await prisma.rptra.findUnique({ where: { id: rptraId } });
      if (!before) {
        return NextResponse.json({ error: "RPTRA tidak ditemukan." }, { status: 404 });
      }

      const updated = await prisma.rptra.update({
        where: { id: rptraId },
        data: { isServiceActive },
      });

      await recordAuditLog({
        userId: session.userId,
        actorName: session.fullName,
        actorRole: session.role,
        rptraId: updated.id,
        rptraName: updated.name,
        action: isServiceActive ? "ACTIVATE_RPTRA_SERVICE" : "LOCK_RPTRA_SERVICE",
        entityType: "Rptra",
        entityId: updated.id,
        beforeData: { isServiceActive: before.isServiceActive },
        afterData: { isServiceActive: updated.isServiceActive },
      });

      return NextResponse.json({
        message: `Layanan ${updated.name} berhasil ${isServiceActive ? "diaktifkan" : "dikunci/dinonaktifkan"}.`,
        rptra: updated,
      });
    }

    return NextResponse.json({ error: "Aksi tidak dikenali." }, { status: 400 });
  } catch (error) {
    console.error("RPTRA API Error:", error);
    return NextResponse.json({ error: "Gagal memproses perubahan data RPTRA." }, { status: 500 });
  }
}
