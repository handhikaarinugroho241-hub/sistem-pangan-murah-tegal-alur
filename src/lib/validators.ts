import { z } from "zod";

export function normalizeRw(rw: string): string {
  const digits = rw.replace(/\D/g, "");
  if (!digits) return "";
  return digits.padStart(3, "0").slice(-3);
}

export function normalizeRt(rt: string): string {
  const digits = rt.replace(/\D/g, "");
  if (!digits) return "";
  return digits.padStart(3, "0").slice(-3);
}

export const nikSchema = z
  .string()
  .trim()
  .regex(/^\d{16}$/, "NIK harus terdiri dari tepat 16 digit angka.");

export const kkSchema = z
  .string()
  .trim()
  .regex(/^\d{16}$/, "Nomor KK harus terdiri dari tepat 16 digit angka.");

export const registerWargaSchema = z.object({
  username: z
    .string()
    .trim()
    .min(4, "Username minimal 4 karakter.")
    .max(30, "Username maksimal 30 karakter.")
    .regex(/^[a-zA-Z0-9._-]+$/, "Username hanya boleh berisi huruf, angka, titik, underscore, atau strip."),
  password: z
    .string()
    .min(8, "Password minimal 8 karakter.")
    .max(72, "Password maksimal 72 karakter."),
  fullName: z.string().trim().min(3, "Nama lengkap minimal 3 karakter.").max(100),
  nik: nikSchema,
  noKk: kkSchema,
  phone: z
    .string()
    .trim()
    .regex(/^(\+62|62|0)8[1-9][0-9]{6,11}$/, "Nomor HP Indonesia tidak valid (contoh: 081234567890)."),
  address: z.string().trim().min(5, "Alamat lengkap wajib diisi.").max(250),
  rt: z.string().trim().min(1, "RT wajib diisi.").max(5),
  rw: z.string().trim().min(1, "RW wajib diisi.").max(5),
});

export const loginSchema = z.object({
  username: z.string().trim().min(1, "Username wajib diisi."),
  password: z.string().min(1, "Password wajib diisi."),
});

export const createEventSchema = z.object({
  rptraId: z.string().optional(),
  title: z.string().trim().min(5, "Judul kegiatan minimal 5 karakter.").max(150),
  description: z.string().trim().max(1000).optional(),
  eventDate: z.string().min(1, "Tanggal kegiatan wajib diisi."),
  startTime: z.string().regex(/^\d{2}:\d{2}$/, "Format jam mulai HH:MM"),
  endTime: z.string().regex(/^\d{2}:\d{2}$/, "Format jam selesai HH:MM"),
  location: z.string().trim().min(3, "Lokasi kegiatan wajib diisi.").max(150),
  participantQuota: z.coerce.number().int().min(1, "Kuota peserta minimal 1.").max(5000),
  commodities: z
    .array(
      z.object({
        name: z.string().trim().min(2, "Nama komoditas wajib diisi.").max(100),
        unit: z.string().trim().min(1, "Satuan wajib diisi.").max(30),
        totalQuota: z.coerce.number().int().min(1, "Kuota komoditas minimal 1.").max(10000),
      })
    )
    .min(1, "Minimal harus ada 1 komoditas pangan."),
});

export function maskSensitiveNumber(num: string): string {
  if (!num || num.length < 8) return "****";
  return `${num.slice(0, 6)}******${num.slice(-4)}`;
}
