import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

export async function GET() {
  const config = await prisma.systemConfig.findUnique({ where: { id: "default" } });
  return NextResponse.json({ config });
}

export async function PATCH(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session || session.role !== "DEVELOPER") {
    return NextResponse.json({ error: "Hanya Developer (Alvi) yang dapat mengubah konfigurasi sistem." }, { status: 403 });
  }

  const body = await req.json();
  const before = await prisma.systemConfig.findUnique({ where: { id: "default" } });

  const updated = await prisma.systemConfig.upsert({
    where: { id: "default" },
    update: {
      appName: body.appName ? String(body.appName) : undefined,
      defaultSubFee: body.defaultSubFee !== undefined ? Number(body.defaultSubFee) : undefined,
      maxLoginAttempts: body.maxLoginAttempts !== undefined ? Number(body.maxLoginAttempts) : undefined,
      lockoutMinutes: body.lockoutMinutes !== undefined ? Number(body.lockoutMinutes) : undefined,
      announcementText: body.announcementText !== undefined ? String(body.announcementText) : undefined,
    },
    create: {
      id: "default",
      appName: String(body.appName || "Sistem Pengelolaan dan Distribusi Pangan Murah Kelurahan Tegal Alur"),
      defaultSubFee: Number(body.defaultSubFee || 1500000),
      maxLoginAttempts: Number(body.maxLoginAttempts || 5),
      lockoutMinutes: Number(body.lockoutMinutes || 15),
      announcementText: body.announcementText ? String(body.announcementText) : null,
    },
  });

  await recordAuditLog({
    userId: session.userId,
    actorName: session.fullName,
    actorRole: session.role,
    action: "UPDATE_SYSTEM_CONFIG",
    entityType: "SystemConfig",
    entityId: "default",
    beforeData: before,
    afterData: updated,
  });

  return NextResponse.json({ message: "Konfigurasi sistem berhasil disimpan.", config: updated });
}
