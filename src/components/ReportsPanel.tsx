"use client";

import React, { useEffect, useState, useCallback } from "react";
import { BarChart3, Filter, RefreshCw, Printer, Users, Ticket, CheckCircle2, Clock } from "lucide-react";
import { StatusBadge } from "./StatusBadge";

interface RptraOption {
  id: string;
  name: string;
}

interface ReportsPanelProps {
  lockedRptraId?: string | null;
  rptraList: RptraOption[];
}

export function ReportsPanel({ lockedRptraId, rptraList }: ReportsPanelProps) {
  const [selectedRptra, setSelectedRptra] = useState<string>(lockedRptraId || "ALL");
  const [selectedEvent, setSelectedEvent] = useState<string>("ALL");
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(true);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [data, setData] = useState<any>(null);

  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (lockedRptraId) {
        params.set("rptraId", lockedRptraId);
      } else if (selectedRptra !== "ALL") {
        params.set("rptraId", selectedRptra);
      }
      if (selectedEvent !== "ALL") params.set("eventId", selectedEvent);
      if (startDate) params.set("startDate", startDate);
      if (endDate) params.set("endDate", endDate);

      const res = await fetch(`/api/reports?${params.toString()}`);
      const json = await res.json();
      setData(json);
    } catch (e) {
      console.error("Gagal memuat laporan:", e);
    } finally {
      setLoading(false);
    }
  }, [lockedRptraId, selectedRptra, selectedEvent, startDate, endDate]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const summary = data?.summary || {
    totalWarga: 0,
    totalRegistrations: 0,
    totalTickets: 0,
    hadirCount: 0,
    belumHadirCount: 0,
    diprosesCount: 0,
    dibatalkanCount: 0,
    totalDistribusi: 0,
  };

  return (
    <div className="space-y-6">
      {/* Filter Bar */}
      <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-sm no-print">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2 text-slate-800 font-bold text-sm">
            <Filter className="w-4 h-4 text-emerald-700" />
            <span>Filter Laporan Distribusi & Pendaftaran</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={loadReports}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Muat Ulang
            </button>
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white"
            >
              <Printer className="w-3.5 h-3.5" />
              Cetak Laporan
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {!lockedRptraId && (
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Wilayah RPTRA</label>
              <select
                value={selectedRptra}
                onChange={(e) => {
                  setSelectedRptra(e.target.value);
                  setSelectedEvent("ALL");
                }}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="ALL">Semua RPTRA (4 Lokasi)</option>
                {rptraList.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Kegiatan</label>
            <select
              value={selectedEvent}
              onChange={(e) => setSelectedEvent(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="ALL">Semua Kegiatan</option>
              {(data?.eventsHistory || []).map((ev: { id: string; title: string }) => (
                <option key={ev.id} value={ev.id}>
                  {ev.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Dari Tanggal</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Sampai Tanggal</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>
      </div>

      {loading ? (
        <div className="bg-white p-10 rounded-xl border border-slate-200 text-center text-sm text-slate-500">
          Menyusun data laporan...
        </div>
      ) : (
        <>
          {/* Ringkasan Metrik Utama */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
              <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
                <span>Warga Terdaftar</span>
                <Users className="w-4 h-4 text-emerald-700" />
              </div>
              <p className="text-2xl font-bold text-slate-900 mt-2">{summary.totalWarga}</p>
              <p className="text-xs text-slate-500 mt-1">Valid 1 KK = 1 NIK</p>
            </div>

            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
              <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
                <span>Tiket Diterbitkan</span>
                <Ticket className="w-4 h-4 text-indigo-700" />
              </div>
              <p className="text-2xl font-bold text-slate-900 mt-2">{summary.totalTickets}</p>
              <p className="text-xs text-slate-500 mt-1">Dari {summary.totalRegistrations} pendaftaran</p>
            </div>

            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
              <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
                <span>Hadir & Tersalurkan</span>
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              </div>
              <p className="text-2xl font-bold text-emerald-700 mt-2">{summary.hadirCount}</p>
              <p className="text-xs text-slate-500 mt-1">Distribusi selesai</p>
            </div>

            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
              <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
                <span>Belum Hadir / Antre</span>
                <Clock className="w-4 h-4 text-amber-600" />
              </div>
              <p className="text-2xl font-bold text-amber-700 mt-2">
                {summary.belumHadirCount + summary.diprosesCount}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                {summary.belumHadirCount} menunggu, {summary.diprosesCount} diproses
              </p>
            </div>
          </div>

          {/* Grafik Visual Realisasi Komoditas */}
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
            <div className="flex items-center gap-2 mb-4">
              <BarChart3 className="w-5 h-5 text-emerald-700" />
              <h3 className="font-bold text-slate-900 text-base">Rekapitulasi Komoditas Pangan Tersalurkan</h3>
            </div>
            {(data?.commoditiesSummary || []).length === 0 ? (
              <p className="text-sm text-slate-500">Belum ada data komoditas pada periode yang dipilih.</p>
            ) : (
              <div className="space-y-4">
                {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                {data.commoditiesSummary.map((item: any, idx: number) => {
                  const pct = item.quota > 0 ? Math.min(100, Math.round((item.distributed / item.quota) * 100)) : 0;
                  return (
                    <div key={idx} className="space-y-1.5">
                      <div className="flex flex-wrap justify-between text-xs sm:text-sm">
                        <span className="font-semibold text-slate-800">{item.name}</span>
                        <span className="text-slate-600">
                          Tersalurkan: <strong className="text-emerald-700">{item.distributed}</strong> / Dipesan:{" "}
                          <strong>{item.allocated}</strong> / Total Kuota: <strong>{item.quota}</strong> {item.unit} ({pct}%)
                        </span>
                      </div>
                      <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-emerald-600 rounded-full transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Rekap Per RPTRA */}
          {!lockedRptraId && (
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="p-4 sm:p-5 border-b border-slate-200">
                <h3 className="font-bold text-slate-900 text-base">Perbandingan Kinerja Empat RPTRA Tegal Alur</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 text-slate-600 text-xs uppercase border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3">Nama RPTRA</th>
                      <th className="px-4 py-3 text-right">Warga</th>
                      <th className="px-4 py-3 text-right">Pendaftar</th>
                      <th className="px-4 py-3 text-right">Menunggu</th>
                      <th className="px-4 py-3 text-right">Diproses</th>
                      <th className="px-4 py-3 text-right">Selesai</th>
                      <th className="px-4 py-3 text-right">Komoditas Keluar</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                    {(data?.perRptraSummary || []).map((row: any) => (
                      <tr key={row.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3 font-semibold text-slate-900">{row.name}</td>
                        <td className="px-4 py-3 text-right">{row.totalWarga}</td>
                        <td className="px-4 py-3 text-right">{row.totalRegistrations}</td>
                        <td className="px-4 py-3 text-right text-amber-700 font-medium">{row.menunggu}</td>
                        <td className="px-4 py-3 text-right text-sky-700 font-medium">{row.diproses}</td>
                        <td className="px-4 py-3 text-right text-emerald-700 font-bold">{row.selesai}</td>
                        <td className="px-4 py-3 text-right font-semibold">{row.totalKomoditasTersalurkan} unit</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Riwayat Kegiatan */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-slate-200">
              <h3 className="font-bold text-slate-900 text-base">Riwayat & Jadwal Kegiatan Pangan Murah</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-slate-600 text-xs uppercase border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3">Kegiatan</th>
                    <th className="px-4 py-3">RPTRA</th>
                    <th className="px-4 py-3">Tanggal</th>
                    <th className="px-4 py-3 text-right">Peserta / Kuota</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                  {(data?.eventsHistory || []).map((ev: any) => (
                    <tr key={ev.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-semibold text-slate-900">{ev.title}</td>
                      <td className="px-4 py-3 text-slate-600">{ev.rptra?.name}</td>
                      <td className="px-4 py-3 text-slate-600">
                        {new Date(ev.eventDate).toLocaleDateString("id-ID", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })}
                      </td>
                      <td className="px-4 py-3 text-right font-medium">
                        {ev.registeredCount} / {ev.participantQuota}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={ev.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
