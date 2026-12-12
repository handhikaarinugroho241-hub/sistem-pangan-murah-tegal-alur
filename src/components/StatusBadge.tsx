"use client";

import React from "react";

const BADGE_STYLES: Record<string, string> = {
  OPEN: "bg-emerald-100 text-emerald-800 border-emerald-200",
  ACTIVE: "bg-emerald-100 text-emerald-800 border-emerald-200",
  PAID: "bg-emerald-100 text-emerald-800 border-emerald-200",
  SELESAI: "bg-emerald-100 text-emerald-800 border-emerald-200",

  MENUNGGU: "bg-amber-100 text-amber-800 border-amber-200",
  PENDING: "bg-amber-100 text-amber-800 border-amber-200",
  UNPAID: "bg-amber-100 text-amber-800 border-amber-200",
  WAITING_VERIFICATION: "bg-blue-100 text-blue-800 border-blue-200",
  DIPROSES: "bg-sky-100 text-sky-800 border-sky-200",

  CLOSED: "bg-slate-200 text-slate-800 border-slate-300",
  COMPLETED: "bg-indigo-100 text-indigo-800 border-indigo-200",
  DRAFT: "bg-slate-100 text-slate-700 border-slate-200",

  DIBATALKAN: "bg-rose-100 text-rose-800 border-rose-200",
  EXPIRED: "bg-rose-100 text-rose-800 border-rose-200",
  SUSPENDED: "bg-rose-100 text-rose-800 border-rose-200",
  REJECTED: "bg-rose-100 text-rose-800 border-rose-200",
};

const LABEL_MAP: Record<string, string> = {
  OPEN: "Pendaftaran Buka",
  CLOSED: "Pendaftaran Tutup",
  COMPLETED: "Selesai",
  DRAFT: "Draft",
  MENUNGGU: "Menunggu",
  DIPROSES: "Diproses",
  SELESAI: "Selesai Diambil",
  DIBATALKAN: "Dibatalkan",
  ACTIVE: "Aktif (6 Bulan)",
  PENDING: "Menunggu Aktivasi",
  EXPIRED: "Kedaluwarsa",
  SUSPENDED: "Dikunci",
  UNPAID: "Belum Dibayar",
  WAITING_VERIFICATION: "Menunggu Verifikasi",
  PAID: "Lunas & Terverifikasi",
  REJECTED: "Ditolak",
};

export function StatusBadge({ status }: { status: string }) {
  const style = BADGE_STYLES[status] || "bg-slate-100 text-slate-700 border-slate-200";
  const label = LABEL_MAP[status] || status;
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${style}`}>
      {label}
    </span>
  );
}
