import React from "react";
import Link from "next/link";
import { ShieldCheck, MapPin, Ticket, Users, ArrowRight, CheckCircle2, Lock } from "lucide-react";

const RPTRAS = [
  {
    name: "RPTRA Alur Anggrek",
    rw: "RW 001 – RW 004",
    address: "Jl. Menceng Raya No. 12, Tegal Alur",
  },
  {
    name: "RPTRA Alur Dahlia",
    rw: "RW 005 – RW 008",
    address: "Jl. Kamal Raya Gang Dahlia No. 8, Tegal Alur",
  },
  {
    name: "RPTRA Alur Flamboyan",
    rw: "RW 009 – RW 012",
    address: "Jl. Lingkungan III No. 25, Tegal Alur",
  },
  {
    name: "RPTRA Alur Kemuning",
    rw: "RW 013 – RW 016",
    address: "Jl. Kayu Besar Dalam No. 40, Tegal Alur",
  },
];

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-700 text-white flex items-center justify-center font-bold shadow-sm">
              TA
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">Kelurahan Tegal Alur</p>
              <h1 className="text-sm sm:text-base font-bold text-slate-900 leading-tight">
                Sistem Pengelolaan & Distribusi Pangan Murah
              </h1>
            </div>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              href="/login"
              className="px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-100 border border-slate-300 transition"
            >
              Masuk
            </Link>
            <Link
              href="/register"
              className="px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold bg-emerald-700 hover:bg-emerald-800 text-white shadow-sm transition"
            >
              Daftar Warga
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="bg-gradient-to-br from-emerald-900 via-emerald-800 to-teal-900 text-white py-14 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-white/10 border border-white/20 text-emerald-100">
              <ShieldCheck className="w-4 h-4" />
              Sistem Terpusat 4 RPTRA • Ketentuan Wajib 1 KK = 1 NIK
            </span>
            <h2 className="mt-5 text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-tight">
              Distribusi Pangan Murah Kelurahan Tegal Alur yang Tertib, Adil, dan Transparan
            </h2>
            <p className="mt-4 text-sm sm:text-base text-emerald-100 leading-relaxed">
              Pendaftaran digital terintegrasi untuk empat RPTRA wilayah Kelurahan Tegal Alur. Warga otomatis diarahkan ke
              RPTRA sesuai RW domisili dan memperoleh tiket QR Code beserta nomor antrean secara langsung.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/register"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white text-emerald-900 font-bold text-sm hover:bg-emerald-50 shadow-md transition"
              >
                Registrasi Akun Warga
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-emerald-700/70 hover:bg-emerald-700 text-white font-semibold text-sm border border-emerald-400/30 transition"
              >
                Login Warga / Pengelola
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 4 RPTRA Grid */}
      <section className="py-12 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
        <div className="mb-8">
          <h3 className="text-xl sm:text-2xl font-bold text-slate-900">Empat RPTRA Terintegrasi</h3>
          <p className="text-sm text-slate-600 mt-1">
            Pembagian wilayah RW binaan otomatis memastikan warga dilayani di lokasi RPTRA terdekat sesuai domisili.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {RPTRAS.map((r) => (
            <div key={r.name} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between">
              <div>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                  <MapPin className="w-3.5 h-3.5" />
                  {r.rw}
                </span>
                <h4 className="mt-3 text-base font-bold text-slate-900">{r.name}</h4>
                <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">{r.address}</p>
              </div>
              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="w-4 h-4" />
                <span>Terhubung Sistem Pusat</span>
              </div>
            </div>
          ))}
        </div>

        {/* Fitur Utama */}
        <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center mb-4">
              <Lock className="w-5 h-5" />
            </div>
            <h4 className="font-bold text-slate-900">Validasi Ketat 1 KK = 1 NIK</h4>
            <p className="text-xs text-slate-600 mt-2 leading-relaxed">
              Setiap Nomor Kartu Keluarga hanya dapat digunakan oleh satu NIK di seluruh database Kelurahan Tegal Alur
              untuk pemerataan penerima manfaat.
            </p>
          </div>

          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
            <div className="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-800 flex items-center justify-center mb-4">
              <Ticket className="w-5 h-5" />
            </div>
            <h4 className="font-bold text-slate-900">Tiket QR Code & Nomor Antrean</h4>
            <p className="text-xs text-slate-600 mt-2 leading-relaxed">
              Pendaftaran yang lolos validasi kuota langsung menerbitkan tiket digital unik beserta nomor antrean untuk
              verifikasi petugas di lokasi RPTRA.
            </p>
          </div>

          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
            <div className="w-10 h-10 rounded-xl bg-teal-100 text-teal-800 flex items-center justify-center mb-4">
              <Users className="w-5 h-5" />
            </div>
            <h4 className="font-bold text-slate-900">Monitoring Pusat & Audit Log</h4>
            <p className="text-xs text-slate-600 mt-2 leading-relaxed">
              Setiap perubahan kuota, antrean, distribusi komoditas, dan langganan tercatat secara otomatis pada log
              audit terpusat.
            </p>
          </div>
        </div>
      </section>

      <footer className="mt-auto bg-white border-t border-slate-200 py-6 text-center text-xs text-slate-500">
        © {new Date().getFullYear()} Sistem Pengelolaan dan Distribusi Pangan Murah Kelurahan Tegal Alur • Kecamatan Kalideres, Jakarta Barat
      </footer>
    </div>
  );
}
