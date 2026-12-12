"use client";

import React, { useEffect, useState, useCallback } from "react";
import { DashboardShell } from "@/components/DashboardShell";
import { StatusBadge } from "@/components/StatusBadge";
import {
  Calendar,
  Ticket,
  UserCheck,
  MapPin,
  Clock,
  CheckCircle2,
  AlertCircle,
  QrCode,
  Printer,
  Package,
} from "lucide-react";

export default function WargaDashboardPage() {
  const [activeTab, setActiveTab] = useState("kegiatan");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [me, setMe] = useState<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [events, setEvents] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [registrations, setRegistrations] = useState<any[]>([]);
  const [selectedCommodities, setSelectedCommodities] = useState<Record<string, string[]>>({});
  const [submittingEventId, setSubmittingEventId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [meRes, evRes, regRes] = await Promise.all([
        fetch("/api/me"),
        fetch("/api/events"),
        fetch("/api/registrations"),
      ]);
      const meJson = await meRes.json();
      const evJson = await evRes.json();
      const regJson = await regRes.json();
      setMe(meJson.user);
      setEvents(evJson.events || []);
      setRegistrations(regJson.registrations || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const toggleCommodity = (eventId: string, commodityId: string) => {
    setSelectedCommodities((prev) => {
      const current = prev[eventId] || [];
      const exists = current.includes(commodityId);
      return {
        ...prev,
        [eventId]: exists ? current.filter((id) => id !== commodityId) : [...current, commodityId],
      };
    });
  };

  const handleRegisterEvent = async (eventId: string) => {
    const chosen = selectedCommodities[eventId] || [];
    if (chosen.length === 0) {
      setFeedback({ type: "error", text: "Silakan centang minimal 1 komoditas pangan terlebih dahulu." });
      return;
    }

    setSubmittingEventId(eventId);
    setFeedback(null);
    try {
      const res = await fetch("/api/registrations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ eventId, commodityIds: chosen }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ type: "error", text: json.error || "Pendaftaran gagal." });
      } else {
        setFeedback({ type: "success", text: json.message });
        await loadData();
        setActiveTab("tiket");
      }
    } catch {
      setFeedback({ type: "error", text: "Gagal menghubungi server." });
    } finally {
      setSubmittingEventId(null);
    }
  };

  const profile = me?.wargaProfile;
  const rptra = me?.rptra;

  const tabs = [
    { id: "kegiatan", label: "Jadwal & Daftar", icon: <Calendar className="w-4 h-4" />, badge: events.length },
    { id: "tiket", label: "Tiket & Antrean", icon: <Ticket className="w-4 h-4" />, badge: registrations.length },
    { id: "identitas", label: "Identitas Warga", icon: <UserCheck className="w-4 h-4" /> },
  ];

  return (
    <DashboardShell
      title="Portal Warga Pangan Murah"
      subtitle="Pendaftaran mudah & tiket digital sesuai RW domisili Kelurahan Tegal Alur"
      roleBadge="Warga Tegal Alur"
      roleColor="emerald"
      userName={me?.fullName || "Warga"}
      rptraName={rptra?.name}
      tabs={tabs}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
    >
      {/* Kartu Wilayah Binaan */}
      {profile && rptra && (
        <div className="mb-6 bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0">
              <MapPin className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-semibold text-emerald-700">Wilayah Binaan Otomatis (RT {profile.rt} / RW {profile.rw})</p>
              <h2 className="text-base font-bold text-slate-900">{rptra.name}</h2>
              <p className="text-xs text-slate-500 mt-0.5">{rptra.address}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <StatusBadge status={rptra.isServiceActive ? "ACTIVE" : "SUSPENDED"} />
          </div>
        </div>
      )}

      {feedback && (
        <div
          className={`mb-6 p-4 rounded-xl border text-xs sm:text-sm flex items-start gap-2.5 ${
            feedback.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-900"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
          )}
          <span className="font-medium">{feedback.text}</span>
        </div>
      )}

      {loading ? (
        <div className="bg-white p-10 rounded-2xl border border-slate-200 text-center text-sm text-slate-500">
          Memuat informasi layanan RPTRA...
        </div>
      ) : (
        <>
          {/* TAB 1: KEGIATAN & PENDAFTARAN */}
          {activeTab === "kegiatan" && (
            <div className="space-y-5">
              {events.length === 0 ? (
                <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center">
                  <p className="font-bold text-slate-800">Belum Ada Jadwal Kegiatan Aktif</p>
                  <p className="text-xs text-slate-500 mt-1">
                    Saat ini belum ada kegiatan distribusi pangan murah terbuka di {rptra?.name}.
                  </p>
                </div>
              ) : (
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                events.map((ev: any) => {
                  const alreadyRegistered = registrations.find(
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    (r: any) => r.eventId === ev.id && r.status !== "DIBATALKAN"
                  );
                  const remainingQuota = Math.max(0, ev.participantQuota - ev.registeredCount);
                  const chosen = selectedCommodities[ev.id] || [];

                  return (
                    <div key={ev.id} className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                      <div className="p-5 sm:p-6 border-b border-slate-100">
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                          <StatusBadge status={ev.status} />
                          <span className="text-xs font-bold text-slate-700 bg-slate-100 px-3 py-1 rounded-full">
                            Sisa Kuota: {remainingQuota} / {ev.participantQuota} KK
                          </span>
                        </div>
                        <h3 className="text-lg font-bold text-slate-900">{ev.title}</h3>
                        {ev.description && <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{ev.description}</p>}

                        <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs text-slate-700 bg-slate-50 p-3 rounded-xl">
                          <div className="flex items-center gap-2">
                            <Calendar className="w-4 h-4 text-emerald-700 shrink-0" />
                            <span>
                              {new Date(ev.eventDate).toLocaleDateString("id-ID", {
                                weekday: "long",
                                day: "numeric",
                                month: "long",
                                year: "numeric",
                              })}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Clock className="w-4 h-4 text-emerald-700 shrink-0" />
                            <span>
                              Pukul {ev.startTime} – {ev.endTime} WIB
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <MapPin className="w-4 h-4 text-emerald-700 shrink-0" />
                            <span>{ev.location}</span>
                          </div>
                        </div>
                      </div>

                      <div className="p-5 sm:p-6">
                        <p className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3 flex items-center gap-1.5">
                          <Package className="w-4 h-4 text-emerald-700" />
                          Pilih Layanan Komoditas Pangan yang Dibutuhkan
                        </p>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                          {ev.commodities.map((c: any) => {
                            const sisa = Math.max(0, c.totalQuota - c.allocatedCount);
                            const isChecked = chosen.includes(c.id);
                            const disabled = Boolean(alreadyRegistered) || ev.status !== "OPEN" || sisa <= 0;

                            return (
                              <label
                                key={c.id}
                                className={`flex items-center justify-between p-3 rounded-xl border text-xs cursor-pointer transition ${
                                  isChecked
                                    ? "bg-emerald-50 border-emerald-600 text-emerald-950"
                                    : "bg-white border-slate-200 hover:bg-slate-50"
                                } ${disabled ? "opacity-60 cursor-not-allowed" : ""}`}
                              >
                                <div className="flex items-center gap-2.5">
                                  <input
                                    type="checkbox"
                                    disabled={disabled}
                                    checked={isChecked}
                                    onChange={() => toggleCommodity(ev.id, c.id)}
                                    className="w-4 h-4 accent-emerald-700 rounded"
                                  />
                                  <span className="font-semibold text-slate-900">{c.name}</span>
                                </div>
                                <span className="font-semibold text-slate-600">
                                  Sisa: {sisa} {c.unit}
                                </span>
                              </label>
                            );
                          })}
                        </div>

                        <div className="mt-5">
                          {alreadyRegistered ? (
                            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-3">
                              <div className="text-xs text-emerald-900">
                                <p className="font-bold">Anda Sudah Terdaftar (Antrean #{alreadyRegistered.queueNumber})</p>
                                <p>No. Tiket: {alreadyRegistered.ticket?.ticketNumber}</p>
                              </div>
                              <button
                                onClick={() => setActiveTab("tiket")}
                                className="px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-bold hover:bg-emerald-800"
                              >
                                Lihat Tiket QR
                              </button>
                            </div>
                          ) : ev.status === "OPEN" && remainingQuota > 0 ? (
                            <button
                              onClick={() => handleRegisterEvent(ev.id)}
                              disabled={submittingEventId === ev.id}
                              className="w-full sm:w-auto px-6 py-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white font-bold text-sm shadow-sm transition"
                            >
                              {submittingEventId === ev.id
                                ? "Menerbitkan Tiket & Nomor Antrean..."
                                : "Daftar & Ambil Tiket Antrean"}
                            </button>
                          ) : (
                            <div className="p-3 rounded-xl bg-slate-100 text-slate-600 text-xs font-semibold text-center">
                              Pendaftaran untuk kegiatan ini telah ditutup atau kuota penuh.
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* TAB 2: TIKET & NOMOR ANTREAN */}
          {activeTab === "tiket" && (
            <div className="space-y-5">
              {registrations.length === 0 ? (
                <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center">
                  <QrCode className="w-10 h-10 text-slate-400 mx-auto mb-2" />
                  <p className="font-bold text-slate-800">Belum Ada Tiket Diterbitkan</p>
                  <p className="text-xs text-slate-500 mt-1">
                    Silakan pilih kegiatan pada tab Jadwal & Daftar untuk memperoleh tiket antrean.
                  </p>
                </div>
              ) : (
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                registrations.map((reg: any) => (
                  <div key={reg.id} className="bg-white rounded-2xl border-2 border-emerald-700/20 shadow-sm overflow-hidden">
                    <div className="bg-emerald-800 text-white px-5 py-4 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-[11px] uppercase tracking-widest opacity-80 font-semibold">
                          Tiket Resmi Distribusi Pangan Murah
                        </p>
                        <h3 className="font-bold text-base">{reg.rptra?.name}</h3>
                      </div>
                      <div className="text-right">
                        <span className="text-[11px] uppercase opacity-80 block">Nomor Antrean</span>
                        <span className="text-2xl font-extrabold">#{String(reg.queueNumber).padStart(3, "0")}</span>
                      </div>
                    </div>

                    <div className="p-5 sm:p-6 grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
                      <div className="md:col-span-2 space-y-3 text-xs sm:text-sm">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono font-bold text-emerald-800 bg-emerald-50 px-3 py-1 rounded-lg border border-emerald-200">
                            {reg.ticket?.ticketNumber}
                          </span>
                          <StatusBadge status={reg.status} />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
                          <div>
                            <p className="text-xs text-slate-500">Nama Peserta</p>
                            <p className="font-bold text-slate-900">{reg.warga?.fullName}</p>
                          </div>
                          <div>
                            <p className="text-xs text-slate-500">NIK / No. KK</p>
                            <p className="font-mono font-semibold text-slate-800">
                              {reg.warga?.nikMasked} / {reg.warga?.kkMasked}
                            </p>
                          </div>
                          <div>
                            <p className="text-xs text-slate-500">Kegiatan</p>
                            <p className="font-semibold text-slate-900">{reg.event?.title}</p>
                          </div>
                          <div>
                            <p className="text-xs text-slate-500">Jadwal & Lokasi</p>
                            <p className="font-semibold text-slate-900">
                              {new Date(reg.event?.eventDate).toLocaleDateString("id-ID", {
                                day: "numeric",
                                month: "short",
                                year: "numeric",
                              })}{" "}
                              ({reg.event?.startTime}–{reg.event?.endTime})
                            </p>
                          </div>
                        </div>

                        <div className="pt-2 border-t border-slate-100">
                          <p className="text-xs text-slate-500 mb-1.5">Komoditas Dipesan:</p>
                          <div className="flex flex-wrap gap-1.5">
                            {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                            {reg.commodities.map((c: any) => (
                              <span
                                key={c.id}
                                className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 text-xs font-semibold"
                              >
                                {c.eventCommodity?.name} ({c.quantity} {c.eventCommodity?.unit})
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-col items-center justify-center p-4 bg-slate-50 rounded-2xl border border-slate-200">
                        {reg.qrDataUrl && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={reg.qrDataUrl} alt="QR Tiket" className="w-40 h-40 rounded-lg bg-white p-1.5 shadow-sm" />
                        )}
                        <p className="mt-2 text-[11px] font-mono text-slate-600">
                          Kode: <strong>{reg.ticket?.verificationCode}</strong>
                        </p>
                        <button
                          onClick={() => window.print()}
                          className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100 no-print"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          Cetak / Simpan Tiket
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* TAB 3: IDENTITAS WARGA */}
          {activeTab === "identitas" && profile && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 max-w-2xl">
              <h3 className="text-base font-bold text-slate-900 mb-1">Data Identitas Terdaftar</h3>
              <p className="text-xs text-slate-500 mb-5">
                Terproteksi aturan 1 KK = 1 NIK dan terhubung ke {rptra?.name}.
              </p>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div className="p-3 rounded-xl bg-slate-50">
                  <dt className="text-xs text-slate-500">Nama Lengkap</dt>
                  <dd className="font-bold text-slate-900 mt-0.5">{profile.fullName}</dd>
                </div>
                <div className="p-3 rounded-xl bg-slate-50">
                  <dt className="text-xs text-slate-500">Nomor HP / WhatsApp</dt>
                  <dd className="font-semibold text-slate-900 mt-0.5">{profile.phone}</dd>
                </div>
                <div className="p-3 rounded-xl bg-slate-50">
                  <dt className="text-xs text-slate-500">NIK (16 Digit)</dt>
                  <dd className="font-mono font-bold text-slate-900 mt-0.5">{profile.nik}</dd>
                </div>
                <div className="p-3 rounded-xl bg-slate-50">
                  <dt className="text-xs text-slate-500">Nomor Kartu Keluarga (1 KK = 1 NIK)</dt>
                  <dd className="font-mono font-bold text-emerald-800 mt-0.5">{profile.noKk}</dd>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 sm:col-span-2">
                  <dt className="text-xs text-slate-500">Alamat Domisili</dt>
                  <dd className="font-semibold text-slate-900 mt-0.5">
                    {profile.address} — RT {profile.rt} / RW {profile.rw}, Kelurahan {profile.kelurahan}
                  </dd>
                </div>
              </dl>
            </div>
          )}
        </>
      )}
    </DashboardShell>
  );
}
