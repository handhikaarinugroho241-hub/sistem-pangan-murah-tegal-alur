"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, AlertCircle, CheckCircle2, Info, MapPin } from "lucide-react";

interface RptraItem {
  id: string;
  name: string;
  rwMappings: Array<{ rwNumber: string }>;
}

export default function RegisterWargaPage() {
  const router = useRouter();
  const [rptras, setRptras] = useState<RptraItem[]>([]);
  const [form, setForm] = useState({
    fullName: "",
    nik: "",
    noKk: "",
    phone: "",
    address: "",
    rt: "",
    rw: "",
    username: "",
    password: "",
    confirmPassword: "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/rptra")
      .then((r) => r.json())
      .then((d) => setRptras(d.rptras || []))
      .catch(() => {});
  }, []);

  // Preview RPTRA tujuan berdasarkan input RW
  const normalizedRw = form.rw.replace(/\D/g, "").padStart(3, "0").slice(-3);
  const matchedRptra =
    form.rw.replace(/\D/g, "").length > 0
      ? rptras.find((r) => r.rwMappings.some((m) => m.rwNumber === normalizedRw))
      : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (form.password !== form.confirmPassword) {
      setError("Konfirmasi password tidak cocok.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: form.fullName,
          nik: form.nik,
          noKk: form.noKk,
          phone: form.phone,
          address: form.address,
          rt: form.rt,
          rw: form.rw,
          username: form.username,
          password: form.password,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Registrasi gagal.");
        setLoading(false);
        return;
      }
      router.push(data.redirectTo || "/warga");
      router.refresh();
    } catch {
      setError("Gagal terhubung ke server.");
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-xl mx-auto">
        <Link href="/" className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-emerald-700 mb-5">
          <ArrowLeft className="w-4 h-4" />
          Kembali ke Beranda
        </Link>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8">
          <h1 className="text-xl font-bold text-slate-900">Registrasi Akun Warga Tegal Alur</h1>
          <p className="text-xs text-slate-500 mt-1">
            Lengkapi data identitas sesuai KTP & Kartu Keluarga Kelurahan Tegal Alur.
          </p>

          <div className="mt-4 p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-2.5 text-xs text-amber-900">
            <Info className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
            <div>
              <p className="font-bold">Ketentuan Wajib: 1 KK = 1 NIK</p>
              <p className="mt-0.5">
                Satu Nomor Kartu Keluarga (KK) hanya boleh didaftarkan untuk satu NIK. RPTRA tujuan ditentukan otomatis
                berdasarkan RW tempat tinggal Anda.
              </p>
            </div>
          </div>

          {error && (
            <div className="mt-4 p-3 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-2.5 text-xs text-rose-800">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Lengkap (Sesuai KTP) *</label>
              <input
                type="text"
                required
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                placeholder="Contoh: Siti Aminah"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">NIK (16 Digit) *</label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={16}
                  required
                  value={form.nik}
                  onChange={(e) => setForm({ ...form, nik: e.target.value.replace(/\D/g, "") })}
                  placeholder="317306xxxxxxxxxx"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Nomor KK (16 Digit) *</label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={16}
                  required
                  value={form.noKk}
                  onChange={(e) => setForm({ ...form, noKk: e.target.value.replace(/\D/g, "") })}
                  placeholder="317306xxxxxxxxxx"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Nomor HP / WA *</label>
                <input
                  type="tel"
                  required
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="0812xxxxxxxx"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">RT *</label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={3}
                  required
                  value={form.rt}
                  onChange={(e) => setForm({ ...form, rt: e.target.value.replace(/\D/g, "") })}
                  placeholder="001"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">RW (Tegal Alur) *</label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={3}
                  required
                  value={form.rw}
                  onChange={(e) => setForm({ ...form, rw: e.target.value.replace(/\D/g, "") })}
                  placeholder="001 - 016"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>
            </div>

            {/* Indikator Wilayah RW Binaan Otomatis */}
            {form.rw.length > 0 && (
              <div
                className={`p-3 rounded-xl border text-xs flex items-center gap-2.5 ${
                  matchedRptra
                    ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                    : "bg-rose-50 border-rose-200 text-rose-800"
                }`}
              >
                {matchedRptra ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                    <span>
                      Wilayah <strong>RW {normalizedRw}</strong> diarahkan otomatis ke{" "}
                      <strong>{matchedRptra.name}</strong>.
                    </span>
                  </>
                ) : (
                  <>
                    <MapPin className="w-4 h-4 text-rose-600 shrink-0" />
                    <span>
                      Wilayah RW {normalizedRw} tidak ditemukan pada daftar RW binaan RPTRA Tegal Alur.
                    </span>
                  </>
                )}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Alamat Lengkap Domisili *</label>
              <textarea
                rows={2}
                required
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                placeholder="Nama jalan, nomor rumah, Kelurahan Tegal Alur"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
              />
            </div>

            <div className="pt-2 border-t border-slate-100">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Username Akun *</label>
              <input
                type="text"
                required
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
                placeholder="Contoh: siti.aminah"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Password (Min. 8 karakter) *</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Ulangi Password *</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={form.confirmPassword}
                  onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white font-bold text-sm shadow-sm transition"
            >
              {loading ? "Memvalidasi Data & Mendaftar..." : "Daftar & Buat Akun Warga"}
            </button>
          </form>

          <p className="mt-5 text-center text-xs text-slate-600">
            Sudah memiliki akun?{" "}
            <Link href="/login" className="font-bold text-emerald-700 hover:underline">
              Masuk di sini
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
