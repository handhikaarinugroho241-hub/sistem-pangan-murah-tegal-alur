import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { loginSchema } from "@/lib/validators";
import { signSessionToken, setSessionCookie } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message || "Input login tidak valid." },
        { status: 400 }
      );
    }

    const { username, password } = parsed.data;
    const ip = req.headers.get("x-forwarded-for") || "unknown";

    const config = await prisma.systemConfig.findUnique({ where: { id: "default" } });
    const maxAttempts = config?.maxLoginAttempts ?? 5;
    const lockoutMinutes = config?.lockoutMinutes ?? 15;

    const user = await prisma.user.findUnique({
      where: { username: username.toLowerCase() },
      include: { rptra: true },
    });

    if (!user) {
      return NextResponse.json({ error: "Username atau password salah." }, { status: 401 });
    }

    if (!user.isActive) {
      return NextResponse.json(
        { error: "Akun Anda dinonaktifkan. Hubungi Developer / Super Admin." },
        { status: 403 }
      );
    }

    // Cek pembatasan percobaan login (Brute-force protection)
    if (user.lockedUntil && new Date(user.lockedUntil) > new Date()) {
      const sisaMenit = Math.ceil((new Date(user.lockedUntil).getTime() - Date.now()) / 60000);
      return NextResponse.json(
        { error: `Terlalu banyak percobaan gagal. Akun dikunci sementara selama ${sisaMenit} menit.` },
        { status: 429 }
      );
    }

    const validPassword = await bcrypt.compare(password, user.passwordHash);
    if (!validPassword) {
      const nextAttempts = user.failedAttempts + 1;
      const shouldLock = nextAttempts >= maxAttempts;
      await prisma.user.update({
        where: { id: user.id },
        data: {
          failedAttempts: shouldLock ? 0 : nextAttempts,
          lockedUntil: shouldLock ? new Date(Date.now() + lockoutMinutes * 60 * 1000) : null,
        },
      });

      await recordAuditLog({
        userId: user.id,
        actorName: user.fullName,
        actorRole: user.role,
        rptraId: user.rptraId,
        rptraName: user.rptra?.name ?? null,
        action: "LOGIN_FAILED",
        entityType: "User",
        entityId: user.id,
        afterData: { attempts: nextAttempts, locked: shouldLock },
        ipAddress: ip,
      });

      return NextResponse.json(
        {
          error: shouldLock
            ? `Password salah ${maxAttempts} kali. Akun dikunci selama ${lockoutMinutes} menit.`
            : "Username atau password salah.",
        },
        { status: 401 }
      );
    }

    // Reset counter & update lastLoginAt
    await prisma.user.update({
      where: { id: user.id },
      data: {
        failedAttempts: 0,
        lockedUntil: null,
        lastLoginAt: new Date(),
      },
    });

    const token = await signSessionToken({
      userId: user.id,
      username: user.username,
      fullName: user.fullName,
      role: user.role,
      rptraId: user.rptraId,
      rptraName: user.rptra?.name ?? null,
    });

    setSessionCookie(token);

    await recordAuditLog({
      userId: user.id,
      actorName: user.fullName,
      actorRole: user.role,
      rptraId: user.rptraId,
      rptraName: user.rptra?.name ?? null,
      action: "LOGIN",
      entityType: "User",
      entityId: user.id,
      ipAddress: ip,
    });

    const redirectMap: Record<string, string> = {
      DEVELOPER: "/developer",
      ADMIN_UTAMA: "/admin-utama",
      ADMIN_RPTRA: "/admin-rptra",
      WARGA: "/warga",
    };

    return NextResponse.json({
      message: "Login berhasil.",
      redirectTo: redirectMap[user.role] || "/warga",
      user: {
        id: user.id,
        username: user.username,
        fullName: user.fullName,
        role: user.role,
        rptraName: user.rptra?.name ?? null,
      },
    });
  } catch (error) {
    console.error("Login error:", error);
    return NextResponse.json({ error: "Terjadi kesalahan server saat login." }, { status: 500 });
  }
}
