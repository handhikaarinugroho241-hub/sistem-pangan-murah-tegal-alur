import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { Role } from "@prisma/client";

export async function GET(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session || (session.role !== "DEVELOPER" && session.role !== "ADMIN_UTAMA")) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  const users = await prisma.user.findMany({
    orderBy: [{ role: "asc" }, { createdAt: "desc" }],
    select: {
      id: true,
      username: true,
      email: true,
      fullName: true,
      role: true,
      isActive: true,
      rptraId: true,
      rptra: { select: { id: true, name: true, code: true } },
      lastLoginAt: true,
      createdAt: true,
      wargaProfile: {
        select: { nik: true, noKk: true, rw: true, rt: true, phone: true },
      },
    },
  });

  return NextResponse.json({ users });
}

export async function POST(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session || session.role !== "DEVELOPER") {
    return NextResponse.json({ error: "Hanya Developer (Alvi) yang dapat membuat akun pengelola." }, { status: 403 });
  }

  try {
    const body = await req.json();
    const { username, email, fullName, password, role, rptraId } = body;

    if (!username || !fullName || !password || !role) {
      return NextResponse.json({ error: "Username, nama lengkap, password, dan role wajib diisi." }, { status: 400 });
    }

    if (!["DEVELOPER", "ADMIN_UTAMA", "ADMIN_RPTRA"].includes(role)) {
      return NextResponse.json({ error: "Role tidak valid untuk pembuatan akun staf." }, { status: 400 });
    }

    if (role === "ADMIN_RPTRA" && !rptraId) {
      return NextResponse.json({ error: "Admin RPTRA wajib ditugaskan ke salah satu RPTRA." }, { status: 400 });
    }

    const exists = await prisma.user.findUnique({ where: { username: String(username).toLowerCase() } });
    if (exists) {
      return NextResponse.json({ error: "Username sudah terdaftar." }, { status: 409 });
    }

    const passwordHash = await bcrypt.hash(String(password), 12);
    const created = await prisma.user.create({
      data: {
        username: String(username).toLowerCase(),
        email: email ? String(email).toLowerCase() : null,
        fullName: String(fullName),
        passwordHash,
        role: role as Role,
        rptraId: role === "ADMIN_RPTRA" ? String(rptraId) : null,
        isActive: true,
      },
      include: { rptra: true },
    });

    await recordAuditLog({
      userId: session.userId,
      actorName: session.fullName,
      actorRole: session.role,
      rptraId: created.rptraId,
      rptraName: created.rptra?.name ?? null,
      action: "CREATE_USER",
      entityType: "User",
      entityId: created.id,
      afterData: { username: created.username, fullName: created.fullName, role: created.role },
    });

    return NextResponse.json({ message: "Akun berhasil dibuat.", user: created });
  } catch (error) {
    console.error("Create user error:", error);
    return NextResponse.json({ error: "Gagal membuat akun pengguna." }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session || session.role !== "DEVELOPER") {
    return NextResponse.json({ error: "Hanya Developer (Alvi) yang dapat mengubah akun." }, { status: 403 });
  }

  try {
    const body = await req.json();
    const { userId, fullName, isActive, rptraId, newPassword } = body;

    if (!userId) {
      return NextResponse.json({ error: "ID pengguna wajib disertakan." }, { status: 400 });
    }

    const target = await prisma.user.findUnique({ where: { id: String(userId) }, include: { rptra: true } });
    if (!target) {
      return NextResponse.json({ error: "Pengguna tidak ditemukan." }, { status: 404 });
    }

    if (target.id === session.userId && isActive === false) {
      return NextResponse.json({ error: "Anda tidak dapat menonaktifkan akun Developer Anda sendiri." }, { status: 400 });
    }

    const updateData: Record<string, unknown> = {};
    if (typeof fullName === "string" && fullName.trim()) updateData.fullName = fullName.trim();
    if (typeof isActive === "boolean") updateData.isActive = isActive;
    if (target.role === "ADMIN_RPTRA" && typeof rptraId === "string" && rptraId) updateData.rptraId = rptraId;
    if (typeof newPassword === "string" && newPassword.length >= 8) {
      updateData.passwordHash = await bcrypt.hash(newPassword, 12);
      updateData.failedAttempts = 0;
      updateData.lockedUntil = null;
    }

    const updated = await prisma.user.update({
      where: { id: target.id },
      data: updateData,
      include: { rptra: true },
    });

    await recordAuditLog({
      userId: session.userId,
      actorName: session.fullName,
      actorRole: session.role,
      rptraId: updated.rptraId,
      rptraName: updated.rptra?.name ?? null,
      action: "UPDATE_USER",
      entityType: "User",
      entityId: updated.id,
      beforeData: { fullName: target.fullName, isActive: target.isActive, rptraId: target.rptraId },
      afterData: { fullName: updated.fullName, isActive: updated.isActive, rptraId: updated.rptraId },
    });

    return NextResponse.json({ message: "Data akun berhasil diperbarui." });
  } catch (error) {
    console.error("Update user error:", error);
    return NextResponse.json({ error: "Gagal memperbarui akun." }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session || session.role !== "DEVELOPER") {
    return NextResponse.json({ error: "Hanya Developer (Alvi) yang dapat menghapus akun." }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const userId = searchParams.get("userId");
  if (!userId) {
    return NextResponse.json({ error: "Parameter userId diperlukan." }, { status: 400 });
  }

  if (userId === session.userId) {
    return NextResponse.json({ error: "Akun Developer aktif tidak dapat dihapus." }, { status: 400 });
  }

  const target = await prisma.user.findUnique({ where: { id: userId }, include: { rptra: true } });
  if (!target) {
    return NextResponse.json({ error: "Pengguna tidak ditemukan." }, { status: 404 });
  }

  await prisma.user.delete({ where: { id: userId } });

  await recordAuditLog({
    userId: session.userId,
    actorName: session.fullName,
    actorRole: session.role,
    rptraId: target.rptraId,
    rptraName: target.rptra?.name ?? null,
    action: "DELETE_USER",
    entityType: "User",
    entityId: target.id,
    beforeData: { username: target.username, fullName: target.fullName, role: target.role },
  });

  return NextResponse.json({ message: `Akun ${target.username} berhasil dihapus.` });
}
