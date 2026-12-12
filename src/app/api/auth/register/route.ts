import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { registerWargaSchema, normalizeRw, normalizeRt, maskSensitiveNumber } from "@/lib/validators";
import { signSessionToken, setSessionCookie } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = registerWargaSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message || "Data registrasi tidak valid." },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const normalizedRw = normalizeRw(data.rw);
    const normalizedRt = normalizeRt(data.rt);

    if (!normalizedRw) {
      return NextResponse.json({ error: "Nomor RW tidak valid." }, { status: 400 });
    }

    // 1. Validasi Wilayah RW Binaan RPTRA Kelurahan Tegal Alur
    const rwMapping = await prisma.rwMapping.findUnique({
      where: { rwNumber: normalizedRw },
      include: { rptra: true },
    });

    if (!rwMapping) {
      return NextResponse.json(
        {
          error: `Wilayah RW ${normalizedRw} tidak terdaftar dalam pembagian wilayah binaan RPTRA Kelurahan Tegal Alur. Pastikan Anda memasukkan nomor RW domisili Tegal Alur yang benar.`,
        },
        { status: 400 }
      );
    }

    // 2. Cek Duplikasi Username
    const existingUsername = await prisma.user.findUnique({
      where: { username: data.username.toLowerCase() },
    });
    if (existingUsername) {
      return NextResponse.json({ error: "Username sudah digunakan. Silakan pilih username lain." }, { status: 409 });
    }

    // 3. ATURAN WAJIB: 1 KK = 1 NIK (Cek NIK dan Nomor KK di database)
    const existingNik = await prisma.wargaProfile.findUnique({
      where: { nik: data.nik },
    });
    if (existingNik) {
      return NextResponse.json(
        { error: "NIK tersebut sudah terdaftar dalam sistem. Pendaftaran ganda tidak diizinkan." },
        { status: 409 }
      );
    }

    const existingKk = await prisma.wargaProfile.findUnique({
      where: { noKk: data.noKk },
    });
    if (existingKk) {
      return NextResponse.json(
        {
          error:
            "ATURAN 1 KK = 1 NIK: Nomor Kartu Keluarga (KK) ini sudah digunakan oleh NIK lain dalam sistem. Satu Nomor KK hanya diperbolehkan untuk satu NIK.",
        },
        { status: 409 }
      );
    }

    const passwordHash = await bcrypt.hash(data.password, 12);

    // 4. Transaksi Database Pembuatan Akun + Profil Warga
    const createdUser = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          username: data.username.toLowerCase(),
          fullName: data.fullName,
          passwordHash,
          role: "WARGA",
          rptraId: rwMapping.rptraId,
          isActive: true,
        },
      });

      await tx.wargaProfile.create({
        data: {
          userId: user.id,
          nik: data.nik,
          noKk: data.noKk,
          fullName: data.fullName,
          phone: data.phone,
          address: data.address,
          rt: normalizedRt || "001",
          rw: normalizedRw,
          kelurahan: "Tegal Alur",
          rptraId: rwMapping.rptraId,
          isVerified: true,
        },
      });

      await recordAuditLog(
        {
          userId: user.id,
          actorName: user.fullName,
          actorRole: "WARGA",
          rptraId: rwMapping.rptraId,
          rptraName: rwMapping.rptra.name,
          action: "REGISTER_WARGA",
          entityType: "WargaProfile",
          entityId: user.id,
          afterData: {
            username: user.username,
            nikMasked: maskSensitiveNumber(data.nik),
            kkMasked: maskSensitiveNumber(data.noKk),
            rw: normalizedRw,
            assignedRptra: rwMapping.rptra.name,
          },
          ipAddress: req.headers.get("x-forwarded-for") || "unknown",
        },
        tx
      );

      return user;
    });

    const token = await signSessionToken({
      userId: createdUser.id,
      username: createdUser.username,
      fullName: createdUser.fullName,
      role: "WARGA",
      rptraId: rwMapping.rptraId,
      rptraName: rwMapping.rptra.name,
    });

    setSessionCookie(token);

    return NextResponse.json({
      message: `Registrasi berhasil! Wilayah RW ${normalizedRw} Anda diarahkan otomatis ke ${rwMapping.rptra.name}.`,
      redirectTo: "/warga",
    });
  } catch (error: unknown) {
    console.error("Register error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat memproses registrasi. Pastikan NIK dan Nomor KK belum pernah digunakan." },
      { status: 500 }
    );
  }
}
