import { PrismaClient, Role, EventStatus, SubscriptionStatus, InvoiceStatus } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("Memulai seeding database Sistem Pangan Murah Kelurahan Tegal Alur...");

  // 1. Konfigurasi Sistem
  await prisma.systemConfig.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      appName: "Sistem Pengelolaan dan Distribusi Pangan Murah Kelurahan Tegal Alur",
      kelurahanName: "Kelurahan Tegal Alur",
      kecamatanName: "Kecamatan Kalideres, Jakarta Barat",
      subscriptionMonths: 6,
      defaultSubFee: 1500000,
      maxLoginAttempts: 5,
      lockoutMinutes: 15,
      announcementText:
        "Program Pangan Murah Bersubsidi Kelurahan Tegal Alur. Pastikan 1 KK hanya didaftarkan oleh 1 NIK sesuai domisili RW binaan RPTRA.",
    },
  });

  // 2. Empat RPTRA
  const rptraData = [
    {
      code: "ANGGREK",
      name: "RPTRA Alur Anggrek",
      address: "Jl. Menceng Raya No. 12, RW 001, Kelurahan Tegal Alur, Kalideres",
      phone: "021-5550101",
      isServiceActive: true,
      description: "Melayani distribusi pangan murah bersubsidi wilayah RW 001 s.d. RW 004 Tegal Alur.",
    },
    {
      code: "DAHLIA",
      name: "RPTRA Alur Dahlia",
      address: "Jl. Kamal Raya Gang Dahlia No. 8, RW 005, Kelurahan Tegal Alur, Kalideres",
      phone: "021-5550102",
      isServiceActive: true,
      description: "Melayani distribusi pangan murah bersubsidi wilayah RW 005 s.d. RW 008 Tegal Alur.",
    },
    {
      code: "FLAMBOYAN",
      name: "RPTRA Alur Flamboyan",
      address: "Jl. Lingkungan III No. 25, RW 009, Kelurahan Tegal Alur, Kalideres",
      phone: "021-5550103",
      isServiceActive: true,
      description: "Melayani distribusi pangan murah bersubsidi wilayah RW 009 s.d. RW 012 Tegal Alur.",
    },
    {
      code: "KEMUNING",
      name: "RPTRA Alur Kemuning",
      address: "Jl. Kayu Besar Dalam No. 40, RW 013, Kelurahan Tegal Alur, Kalideres",
      phone: "021-5550104",
      isServiceActive: true,
      description: "Melayani distribusi pangan murah bersubsidi wilayah RW 013 s.d. RW 016 Tegal Alur.",
    },
  ];

  const rptraMap: Record<string, string> = {};
  for (const r of rptraData) {
    const created = await prisma.rptra.upsert({
      where: { code: r.code },
      update: {
        name: r.name,
        address: r.address,
        phone: r.phone,
        description: r.description,
      },
      create: r,
    });
    rptraMap[r.code] = created.id;
  }

  // 3. Pembagian Wilayah RW 001 - RW 016 (4 RW per RPTRA)
  const rwAssignments: Array<{ rwNumber: string; code: string }> = [
    { rwNumber: "001", code: "ANGGREK" },
    { rwNumber: "002", code: "ANGGREK" },
    { rwNumber: "003", code: "ANGGREK" },
    { rwNumber: "004", code: "ANGGREK" },
    { rwNumber: "005", code: "DAHLIA" },
    { rwNumber: "006", code: "DAHLIA" },
    { rwNumber: "007", code: "DAHLIA" },
    { rwNumber: "008", code: "DAHLIA" },
    { rwNumber: "009", code: "FLAMBOYAN" },
    { rwNumber: "010", code: "FLAMBOYAN" },
    { rwNumber: "011", code: "FLAMBOYAN" },
    { rwNumber: "012", code: "FLAMBOYAN" },
    { rwNumber: "013", code: "KEMUNING" },
    { rwNumber: "014", code: "KEMUNING" },
    { rwNumber: "015", code: "KEMUNING" },
    { rwNumber: "016", code: "KEMUNING" },
  ];

  for (const item of rwAssignments) {
    await prisma.rwMapping.upsert({
      where: { rwNumber: item.rwNumber },
      update: { rptraId: rptraMap[item.code] },
      create: {
        rwNumber: item.rwNumber,
        kelurahan: "Tegal Alur",
        rptraId: rptraMap[item.code],
      },
    });
  }

  // 4. Akun Pengguna Default
  const hashAdmin = await bcrypt.hash("Admin123!", 12);
  const hashWarga = await bcrypt.hash("Warga123!", 12);

  // Developer / Super Admin (ALVI)
  const devUser = await prisma.user.upsert({
    where: { username: "alvi" },
    update: {},
    create: {
      username: "alvi",
      email: "alvi@tegalalur.id",
      fullName: "Alvi (Developer / Super Admin)",
      passwordHash: hashAdmin,
      role: Role.DEVELOPER,
      isActive: true,
    },
  });

  // Admin Utama (DHIKA)
  await prisma.user.upsert({
    where: { username: "dhika" },
    update: {},
    create: {
      username: "dhika",
      email: "dhika@tegalalur.id",
      fullName: "Dhika (Admin Utama Kelurahan)",
      passwordHash: hashAdmin,
      role: Role.ADMIN_UTAMA,
      isActive: true,
    },
  });

  // 4 Admin RPTRA
  const adminRptras = [
    { username: "admin.anggrek", email: "anggrek@tegalalur.id", fullName: "Admin RPTRA Alur Anggrek", code: "ANGGREK" },
    { username: "admin.dahlia", email: "dahlia@tegalalur.id", fullName: "Admin RPTRA Alur Dahlia", code: "DAHLIA" },
    { username: "admin.flamboyan", email: "flamboyan@tegalalur.id", fullName: "Admin RPTRA Alur Flamboyan", code: "FLAMBOYAN" },
    { username: "admin.kemuning", email: "kemuning@tegalalur.id", fullName: "Admin RPTRA Alur Kemuning", code: "KEMUNING" },
  ];

  for (const adm of adminRptras) {
    await prisma.user.upsert({
      where: { username: adm.username },
      update: { rptraId: rptraMap[adm.code] },
      create: {
        username: adm.username,
        email: adm.email,
        fullName: adm.fullName,
        passwordHash: hashAdmin,
        role: Role.ADMIN_RPTRA,
        rptraId: rptraMap[adm.code],
        isActive: true,
      },
    });
  }

  // 5. Langganan 6 Bulan & Tagihan Awal untuk ke-4 RPTRA
  const now = new Date();
  const sixMonthsLater = new Date(now);
  sixMonthsLater.setMonth(sixMonthsLater.getMonth() + 6);

  for (const r of rptraData) {
    const rId = rptraMap[r.code];
    const existingSub = await prisma.subscription.findFirst({ where: { rptraId: rId } });
    if (!existingSub) {
      const sub = await prisma.subscription.create({
        data: {
          rptraId: rId,
          periodLabel: "Periode Berjalan (6 Bulan)",
          startDate: now,
          endDate: sixMonthsLater,
          status: SubscriptionStatus.ACTIVE,
        },
      });

      await prisma.invoice.create({
        data: {
          invoiceNumber: `INV-${r.code}-${now.getFullYear()}-001`,
          rptraId: rId,
          subscriptionId: sub.id,
          amount: 1500000,
          dueDate: now,
          status: InvoiceStatus.PAID,
          paymentNotes: "Aktivasi awal sistem pangan murah 6 bulan.",
          verifiedById: devUser.id,
          verifiedAt: now,
        },
      });
    }
  }

  // 6. Contoh Warga Terdaftar (1 KK = 1 NIK)
  const sampleWarga = [
    {
      username: "siti.aminah",
      fullName: "Siti Aminah",
      nik: "3173065204880001",
      noKk: "3173061005120001",
      phone: "081288001101",
      address: "Jl. Menceng Raya RT 003/RW 001",
      rt: "003",
      rw: "001",
      code: "ANGGREK",
    },
    {
      username: "budi.santoso",
      fullName: "Budi Santoso",
      nik: "3173061508820002",
      noKk: "3173061005120002",
      phone: "081288001102",
      address: "Jl. Kamal Raya Gang Dahlia RT 004/RW 005",
      rt: "004",
      rw: "005",
      code: "DAHLIA",
    },
    {
      username: "ratna.sari",
      fullName: "Ratna Sari",
      nik: "3173066109900003",
      noKk: "3173061005120003",
      phone: "081288001103",
      address: "Jl. Lingkungan III RT 002/RW 010",
      rt: "002",
      rw: "010",
      code: "FLAMBOYAN",
    },
    {
      username: "ahmad.fauzi",
      fullName: "Ahmad Fauzi",
      nik: "3173060403850004",
      noKk: "3173061005120004",
      phone: "081288001104",
      address: "Jl. Kayu Besar Dalam RT 006/RW 014",
      rt: "006",
      rw: "014",
      code: "KEMUNING",
    },
  ];

  for (const w of sampleWarga) {
    const u = await prisma.user.upsert({
      where: { username: w.username },
      update: {},
      create: {
        username: w.username,
        fullName: w.fullName,
        passwordHash: hashWarga,
        role: Role.WARGA,
        rptraId: rptraMap[w.code],
        isActive: true,
      },
    });

    await prisma.wargaProfile.upsert({
      where: { userId: u.id },
      update: {},
      create: {
        userId: u.id,
        nik: w.nik,
        noKk: w.noKk,
        fullName: w.fullName,
        phone: w.phone,
        address: w.address,
        rt: w.rt,
        rw: w.rw,
        kelurahan: "Tegal Alur",
        rptraId: rptraMap[w.code],
        isVerified: true,
      },
    });
  }

  // 7. Contoh Kegiatan Distribusi Pangan Murah Aktif di Masing-masing RPTRA (Tanpa fitur harga)
  const nextWeek = new Date(now);
  nextWeek.setDate(nextWeek.getDate() + 4);

  for (const r of rptraData) {
    const rId = rptraMap[r.code];
    const existingEvent = await prisma.event.findFirst({ where: { rptraId: rId } });
    if (!existingEvent) {
      await prisma.event.create({
        data: {
          rptraId: rId,
          title: `Distribusi Pangan Murah Bersubsidi - ${r.name}`,
          description:
            "Penyaluran paket pangan bersubsidi bagi warga pemegang KTP/KK domisili RW binaan. Wajib membawa tiket QR Code dan KTP/KK asli.",
          eventDate: nextWeek,
          startTime: "08:00",
          endTime: "13:00",
          location: `Aula Utama ${r.name}`,
          participantQuota: 100,
          registeredCount: 0,
          status: EventStatus.OPEN,
          commodities: {
            create: [
              { name: "Beras Premium 5 Kg", unit: "Karung", totalQuota: 100 },
              { name: "Minyak Goreng 2 Liter", unit: "Pouch", totalQuota: 100 },
              { name: "Telur Ayam Negeri 1 Tray", unit: "Tray", totalQuota: 80 },
              { name: "Daging Ayam Beku 1 Ekor", unit: "Ekor", totalQuota: 60 },
              { name: "Susu UHT 1 Karton", unit: "Karton", totalQuota: 50 },
            ],
          },
        },
      });
    }
  }

  await prisma.auditLog.create({
    data: {
      userId: devUser.id,
      actorName: devUser.fullName,
      actorRole: "DEVELOPER",
      action: "SYSTEM_SEED",
      entityType: "System",
      afterData: { message: "Inisialisasi 4 RPTRA, RW 001-016, akun pengelola, dan kegiatan awal." },
    },
  });

  console.log("Seeding selesai dengan sukses!");
}

main()
  .catch((e) => {
    console.error("Error saat seeding:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
