"use client";

import React, { useEffect, useState, useCallback } from "react";
import { DashboardShell } from "@/components/DashboardShell";
import { StatusBadge } from "@/components/StatusBadge";
import { ReportsPanel } from "@/components/ReportsPanel";
import {
  LayoutDashboard,
  Building2,
  Calendar,
  ClipboardList,
  BarChart3,
  History,
  Search,
} from "lucide-react";

export default function AdminUtamaDashboardPage() {
  const [activeTab, setActiveTab] = useState("monitoring");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [me, setMe] = useState<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [rptras, setRptras] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [events, setEvents] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [registrations, setRegistrations] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [logs, setLogs] = useState<any[]>([]);
  const [selectedRptraFilter, setSelectedRptraFilter] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);

  const loadMonitoringData = useCallback(async () => {
    setLoading(true);
    try {
      const [meRes, rptraRes, evRes, regRes, logRes] = await Promise.all([
        fetch("/api/me"),
        fetch("/api/rptra"),
        fetch("/api/events"),
        fetch("/api/registrations"),
        fetch("/api/audit-logs"),
      ]);
      const [meJ, rptraJ, evJ, regJ, logJ] = await Promise.all([
        meRes.json(),
        rptraRes.json(),
        evRes.json(),
        regRes.json(),
        logRes.json(),
      ]);
      setMe(meJ.user);
      setRptras(rptraJ.rptras || []);
      setEvents(evJ.events || []);
      setRegistrations(regJ.registrations || []);
      setLogs(logJ.logs || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMonitoringData();
  }, [loadMonitoringData]);

  const filteredEvents = events.filter(
    (e) => selectedRptraFilter === "ALL" || e.rptraId === selectedRptraFilter
  );

  const filteredRegistrations = registrations.filter((r) => {
    if (selectedRptraFilter !== "ALL" && r.rptraId !== selectedRptraFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        r.warga?.fullName?.toLowerCase().includes(q) ||
        r.ticket?.ticketNumber?.toLowerCase().includes(q) ||
        r.rptra?.name?.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const tabs = [
    { id: "monitoring", label: "Monitoring 4 RPTRA", icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: "kegiatan", label: "Kegiatan & Kuota", icon: <Calendar className="w-4 h-4" />, badge: events.length },
    { id: "pendaftaran", label: "Tiket & Antrean", icon: <ClipboardList className="w-4 h-4" />, badge: registrations.length },
    { id: "laporan", label: "Laporan Terpusat", icon: <BarChart3 className="w-4 h-4" /> },
    { id: "aktivitas", label: "Aktivitas Operasional", icon: <History className="w-4 h-4" /> },
  ];

  return (
    <DashboardShell
      title="Dashboard Monitoring Pusat (Admin Utama)"
      subtitle="Pemantauan terpusat empat RPTRA Kelurahan Tegal Alur secara real-time"
      roleBadge="Admin Utama • Dhika"
      roleColor="indigo"
      userName={me?.fullName || "Dhika"}
      tabs={tabs}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
    >
      {/* Filter RPTRA Global */}
      <div className="mb-6 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-800">
          <Building2 className="w-4 h-4 text-indigo-700" />
          <span>Filter Pantauan RPTRA:</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            onClick={() => setSelectedRptraFilter("ALL")}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
              selectedRptraFilter === "ALL"
                ? "bg-indigo-700 text-white"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            Semua (4 RPTRA)
          </button>
          {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
          {rptras.map((r: any) => (
            <button
              key={r.id}
              onClick={() => setSelectedRptraFilter(r.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                selectedRptraFilter === r.id
                  ? "bg-indigo-700 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              {r.name.replace("RPTRA ", "")}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="bg-white p-10 rounded-2xl border border-slate-200 text-center text-sm text-slate-500">
          Memuat data monitoring terpusat...
        </div>
      ) : (
        <>
          {/* TAB 1: MONITORING 4 RPTRA */}
          {activeTab === "monitoring" && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                {rptras
                  .filter((r) => selectedRptraFilter === "ALL" || r.id === selectedRptraFilter)
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  .map((r: any) => {
                    const rRegs = registrations.filter((x) => x.rptraId === r.id);
                    const selesai = rRegs.filter((x) => x.status === "SELESAI").length;
                    const menunggu = rRegs.filter((x) => x.status === "MENUNGGU").length;
                    const diproses = rRegs.filter((x) => x.status === "DIPROSES").length;

                    return (
                      <div key={r.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="font-bold text-slate-900 text-base">{r.name}</h3>
                            <p className="text-xs text-slate-500 mt-0.5">{r.address}</p>
                          </div>
                          <StatusBadge status={r.isServiceActive ? "ACTIVE" : "SUSPENDED"} />
                        </div>

                        <div className="flex flex-wrap gap-1">
                          {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                          {r.rwMappings.map((rw: any) => (
                            <span
                              key={rw.id}
                              className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-800 text-[11px] font-semibold"
                            >
                              RW {rw.rwNumber}
                            </span>
                          ))}
                        </div>

                        <div className="grid grid-cols-4 gap-2 pt-2 border-t border-slate-100 text-center">
                          <div className="p-2 rounded-lg bg-slate-50">
                            <p className="text-[11px] text-slate-500">Warga</p>
                            <p className="text-base font-bold text-slate-900">{r._count?.wargaProfiles ?? 0}</p>
                          </div>
                          <div className="p-2 rounded-lg bg-amber-50">
                            <p className="text-[11px] text-amber-800">Menunggu</p>
                            <p className="text-base font-bold text-amber-700">{menunggu}</p>
                          </div>
                          <div className="p-2 rounded-lg bg-sky-50">
                            <p className="text-[11px] text-sky-800">Diproses</p>
                            <p className="text-base font-bold text-sky-700">{diproses}</p>
                          </div>
                          <div className="p-2 rounded-lg bg-emerald-50">
                            <p className="text-[11px] text-emerald-800">Selesai</p>
                            <p className="text-base font-bold text-emerald-700">{selesai}</p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          )}

          {/* TAB 2: KEGIATAN & KUOTA */}
          {activeTab === "kegiatan" && (
            <div className="space-y-4">
              {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
              {filteredEvents.map((ev: any) => (
                <div key={ev.id} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-xs font-bold text-indigo-700">{ev.rptra?.name}</span>
                      <h4 className="font-bold text-slate-900 text-base">{ev.title}</h4>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {new Date(ev.eventDate).toLocaleDateString("id-ID", {
                          day: "numeric",
                          month: "long",
                          year: "numeric",
                        })}{" "}
                        • {ev.startTime}–{ev.endTime} • Terdaftar: {ev.registeredCount} / {ev.participantQuota} KK
                      </p>
                    </div>
                    <StatusBadge status={ev.status} />
                  </div>

                  <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                    {ev.commodities.map((c: any) => (
                      <div key={c.id} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                        <p className="font-semibold text-slate-800">{c.name}</p>
                        <p className="text-slate-600 mt-0.5">
                          Teralokasi: <strong>{c.allocatedCount}</strong> • Tersalurkan:{" "}
                          <strong className="text-emerald-700">{c.distributedCount}</strong> / {c.totalQuota} {c.unit}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* TAB 3: TIKET & ANTREAN */}
          {activeTab === "pendaftaran" && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h3 className="font-bold text-slate-900 text-sm">Data Pendaftaran, Tiket & Antrean Lintas RPTRA</h3>
                <div className="relative w-full sm:w-72">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari nama warga / nomor tiket..."
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs"
                  />
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs sm:text-sm text-left">
                  <thead className="bg-slate-50 text-slate-600 text-xs uppercase border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3">RPTRA</th>
                      <th className="px-4 py-3">Antrean</th>
                      <th className="px-4 py-3">No. Tiket</th>
                      <th className="px-4 py-3">Warga (RW)</th>
                      <th className="px-4 py-3">Komoditas</th>
                      <th className="px-4 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                    {filteredRegistrations.map((r: any) => (
                      <tr key={r.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3 font-semibold text-indigo-800">{r.rptra?.name}</td>
                        <td className="px-4 py-3 font-bold">#{String(r.queueNumber).padStart(3, "0")}</td>
                        <td className="px-4 py-3 font-mono text-xs">{r.ticket?.ticketNumber}</td>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-slate-900">{r.warga?.fullName}</p>
                          <p className="text-xs text-slate-500">RW {r.warga?.rw}</p>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                          {r.commodities.map((c: any) => c.eventCommodity?.name).join(", ")}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={r.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 4: LAPORAN TERPUSAT */}
          {activeTab === "laporan" && (
            <ReportsPanel
              rptraList={rptras.map((r) => ({ id: r.id, name: r.name }))}
            />
          )}

          {/* TAB 5: AKTIVITAS OPERASIONAL (READ-ONLY) */}
          {activeTab === "aktivitas" && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="p-4 border-b border-slate-200">
                <h3 className="font-bold text-slate-900 text-sm">Log Aktivitas Operasional Terkini (Mode Pantau)</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-600 uppercase border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3">Waktu</th>
                      <th className="px-4 py-3">Pengguna</th>
                      <th className="px-4 py-3">Role</th>
                      <th className="px-4 py-3">RPTRA</th>
                      <th className="px-4 py-3">Tindakan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                    {logs.map((l: any) => (
                      <tr key={l.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3 whitespace-nowrap text-slate-500">
                          {new Date(l.createdAt).toLocaleString("id-ID")}
                        </td>
                        <td className="px-4 py-3 font-semibold text-slate-900">{l.actorName}</td>
                        <td className="px-4 py-3">{l.actorRole}</td>
                        <td className="px-4 py-3">{l.rptraName || "Pusat / Sistem"}</td>
                        <td className="px-4 py-3 font-mono font-semibold text-indigo-800">{l.action}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </DashboardShell>
  );
}
