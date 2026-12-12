import { prisma } from "./prisma";

export interface RptraOperationalStatus {
  isOperational: boolean;
  reason: string | null;
  subscriptionStatus: string;
  endDate: Date | null;
}

export async function checkRptraOperationalStatus(rptraId: string): Promise<RptraOperationalStatus> {
  const rptra = await prisma.rptra.findUnique({
    where: { id: rptraId },
    include: {
      subscriptions: {
        orderBy: { endDate: "desc" },
        take: 1,
      },
    },
  });

  if (!rptra) {
    return {
      isOperational: false,
      reason: "Data RPTRA tidak ditemukan.",
      subscriptionStatus: "UNKNOWN",
      endDate: null,
    };
  }

  if (!rptra.isServiceActive) {
    return {
      isOperational: false,
      reason: `Layanan operasional ${rptra.name} sedang dinonaktifkan oleh Developer / Super Admin.`,
      subscriptionStatus: "SUSPENDED",
      endDate: rptra.subscriptions[0]?.endDate ?? null,
    };
  }

  const latestSub = rptra.subscriptions[0];
  if (!latestSub) {
    return {
      isOperational: false,
      reason: `${rptra.name} belum memiliki paket langganan 6 bulan yang aktif.`,
      subscriptionStatus: "PENDING",
      endDate: null,
    };
  }

  const now = new Date();
  if (latestSub.status !== "ACTIVE" || new Date(latestSub.endDate) < now) {
    // Sinkronkan status jika sudah melewati endDate
    if (latestSub.status === "ACTIVE" && new Date(latestSub.endDate) < now) {
      await prisma.subscription.update({
        where: { id: latestSub.id },
        data: { status: "EXPIRED" },
      });
    }
    return {
      isOperational: false,
      reason: `Masa langganan 6 bulan ${rptra.name} belum aktif atau telah kedaluwarsa. Silakan selesaikan pembayaran tagihan langganan.`,
      subscriptionStatus: latestSub.status === "ACTIVE" ? "EXPIRED" : latestSub.status,
      endDate: latestSub.endDate,
    };
  }

  return {
    isOperational: true,
    reason: null,
    subscriptionStatus: "ACTIVE",
    endDate: latestSub.endDate,
  };
}
