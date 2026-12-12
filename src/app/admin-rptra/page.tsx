"use client";

import React, { useEffect, useState, useCallback } from "react";
import { DashboardShell } from "@/components/DashboardShell";
import { StatusBadge } from "@/components/StatusBadge";
import { ReportsPanel } from "@/components/ReportsPanel";
import {
  LayoutDashboard,
  CalendarPlus,
  QrCode,
  ClipboardList,
  CreditCard,
  BarChart3,
  Plus,
  Trash2,
  Search,
  CheckCircle2,
  AlertTriangle,
  Upload,
} from "lucide-react";

export default function AdminRptraDashboardPage() {
  const [activeTab, setActiveTab] = useState("ringkasan");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [me, setMe] = useState<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [events, setEvents] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [registrations, setRegistrations] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [subscriptions, setSubscriptions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{ type: "ok" | "err"; msg: string } | null>(null);

  // Filter Antrean
  const [searchQueue, setSearchQueue] = useState("");
  const [filterStatus, setFilterStatus] = useState("ALL");
  const [filterEventId, setFilterEventId] = useState("ALL");

  // Verifikasi Tiket QR
  const [ticketCodeInput, setTicketCodeInput] = useState("");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [verifiedTicket, setVerifiedTicket] = useState<any>(null);

  // Form Buat Kegiatan Baru (Tanpa harga komoditas)
  const [eventForm, setEventForm] = useState({
    title: "",
    description: "",
    eventDate: "",
    startTime: "08:00",
    endTime: "13:00",
    location: "",
    participantQuota: 100,
    commodities: [
      { name: "Beras Premium 5 Kg", unit: "Karung", totalQuota: 100 },
      { name: "Minyak Goreng 2 Liter", unit: "Pouch", totalQuota: 100 },
    ],
  });
  const [savingEvent, setSavingEvent] = useState(false);

  // Upload Bukti Bayar Langganan
  const [proofNotes, setProofNotes] = useState<Record<string, string>>({});
  const [proofDataUrl, setProofDataUrl] = useState<Record<string, string>>({});

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [meRes, evRes, regRes, subRes] = await Promise.all([
        fetch("/api/me"),
        fetch("/api/events"),
        fetch("/api/registrations"),
        fetch("/api/subscriptions"),
      ]);
      const [meJ, evJ, regJ, subJ] = await Promise.all([
        meRes.json(),
        evRes.json(),
        regRes.json(),
        subRes.json(),
      ]);
      setMe(meJ.user);
      setEvents(evJ.events || []);
      setRegistrations(regJ.registrations || []);
      setSubscriptions(subJ.subscriptions || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const latestSub = subscriptions[0];
  const isLocked =
    !me?.rptra?.isServiceActive ||
    !latestSub ||
    latestSub.status !== "ACTIVE" ||
    new Date(latestSub.endDate) < new Date();

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingEvent(true);
    setBanner(null);
    try {
      const res = await fetch("/api/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(eventForm),
      });
      const json = await res.json();
      if (!res.ok) {
        setBanner({ type: "err", msg: json.error || "Gagal membuat kegiatan." });
      } else {
        setBanner({ type: "ok", msg: json.message });
        setEventForm({
          title: "",
          description: "",
          eventDate: "",
          startTime: "08:00",
          endTime: "13:00",
          location: me?.rptra?.name || "",
          participantQuota: 100,
          commodities: [{ name: "Beras Premium 5 Kg", unit: "Karung", totalQuota: 100 }],
        });
        await loadAll();
      }
    } catch {
      setBanner({ type: "err", msg: "Kesalahan koneksi." });
    } finally {
      setSavingEvent(false);
    }
  };

  const handleToggleEventStatus = async (eventId: string, nextStatus: string) => {
    setBanner(null);
    const res = await fetch("/api/events", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ eventId, status: nextStatus }),
    });
    const json = await res.json();
    if (!res.ok) {
      setBanner({ type: "err", msg: json.error });
    } else {
      setBanner({ type: "ok", msg: json.message });
      await loadAll();
    }
  };

  const handleVerifyTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    setBanner(null);
    setVerifiedTicket(null);
    const res = await fetch("/api/distribution", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "VERIFY_TICKET", ticketQuery: ticketCodeInput }),
    });
    const json = await res.json();
    if (!res.ok) {
      setBanner({ type: "err", msg: json.error });
    } else {
      setVerifiedTicket(json.ticket);
    }
  };

  const handleUpdateQueueStatus = async (registrationId: string, action: string) => {
    if (action === "DIBATALKAN" && !confirm("Yakin membatalkan pendaftaran ini? Kuota akan dikembalikan.")) {
      return;
    }
    setBanner(null);
    const res = await fetch("/api/distribution", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, registrationId }),
    });
    const json = await res.json();
    if (!res.ok) {
      setBanner({ type: "err", msg: json.error });
    } else {
      setBanner({ type: "ok", msg: json.message });
      setVerifiedTicket(null);
      await loadAll();
    }
  };

  const handleFileProofChange = (invoiceId: string, file: File | undefined) => {
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setBanner({ type: "err", msg: "Ukuran file bukti pembayaran maksimal 2 MB." });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setProofDataUrl((prev) => ({ ...prev, [invoiceId]: String(reader.result) }));
    };
    reader.readAsDataURL(file);
  };

  const handleSubmitInvoiceProof = async (invoiceId: string) => {
    const url = proofDataUrl[invoiceId];
    if (!url) {
      setBanner({ type: "err", msg: "Pilih file gambar atau PDF bukti pembayaran terlebih dahulu." });
      return;
    }
    const res = await fetch("/api/subscriptions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "SUBMIT_PAYMENT_PROOF",
        invoiceId,
        paymentProofUrl: url,
        paymentNotes: proofNotes[invoiceId] || "",
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setBanner({ type: "err", msg: json.error });
    } else {
      setBanner({ type: "ok", msg: json.message });
      await loadAll();
    }
  };

  const filteredRegistrations = registrations.filter((r) => {
    if (filterStatus !== "ALL" && r.status !== filterStatus) return false;
    if (filterEventId !== "ALL" && r.eventId !== filterEventId) return false;
    if (searchQueue.trim()) {
      const q = searchQueue.toLowerCase();
      const matchName = r.warga?.fullName?.toLowerCase().includes(q);
      const matchTicket = r.ticket?.ticketNumber?.toLowerCase().includes(q);
      const matchQueue = String(r.queueNumber) === q.replace("#", "");
      return matchName || matchTicket || matchQueue;
    }
    return true;
  });

  const tabs = [
    { id: "ringkasan", label: "Dashboard RPTRA", icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: "kegiatan", label: "Kegiatan & Kuota", icon: <CalendarPlus className="w-4 h-4" />, badge: events.length },
    { id: "distribusi", label: "Antrean & Distribusi", icon: <QrCode className="w-4 h-4" />, badge: registrations.length },
    { id: "laporan", label: "Laporan RPTRA", icon: <BarChart3 className="w-4 h-4" /> },
    { id: "langganan", label: "Langganan 6 Bulan", icon: <CreditCard className="w-4 h-4" /> },
  ];

  const menungguCount = registrations.filter((r) => r.status === "MENUNGGU").length;
  const diprosesCount = registrations.filter((r) => r.status === "DIPROSES").length;
  const selesaiCount = registrations.filter((r) => r.status === "SELESAI").length;

  return (
    <DashboardShell
      title={`Dashboard ${me?.rptra?.name || "Admin RPTRA"}`}
      subtitle="Pengelolaan kegiatan, kuota komoditas, verifikasi tiket QR, dan distribusi warga"
      roleBadge="Admin RPTRA"
      roleColor="teal"
      userName={me?.fullName || "Admin RPTRA"}
      rptraName={me?.rptra?.name}
      tabs={tabs}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
    >
      {/* Peringatan Kunci Layanan jika Langganan Belum Aktif / Expired */}
      {!loading && isLocked && (
        <div className="mb-6 p-4 rounded-2xl bg-rose-50 border border-rose-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            <div className="text-xs sm:text-sm text-rose-900">
              <p className="font-bold">Operasional RPTRA Sedang Terkunci</p>
              <p className="mt-0.5">
                Masa langganan 6 bulan belum aktif, telah kedaluwarsa, atau layanan dinonaktifkan oleh Developer. Anda
                tetap dapat mengakses informasi tagihan & mengunggah bukti pembayaran.
              </p>
            </div>
          </div>
          <button
            onClick={() => setActiveTab("langganan")}
            className="px-4 py-2 rounded-xl bg-rose-700 text-white text-xs font-bold hover:bg-rose-800 shrink-0"
          >
            Lihat Tagihan
          </button>
        </div>
      )}

      {banner && (
        <div
          className={`mb-5 p-3.5 rounded-xl border text-xs sm:text-sm font-medium ${
            banner.type === "ok"
              ? "bg-emerald-50 border-emerald-200 text-emerald-900"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          {banner.msg}
        </div>
      )}

      {loading ? (
        <div className="bg-white p-10 rounded-2xl border border-slate-200 text-center text-sm text-slate-500">
          Memuat data operasional {me?.rptra?.name}...
        </div>
      ) : (
        <>
          {/* TAB 1: RINGKASAN */}
          {activeTab === "ringkasan" && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                  <p className="text-xs font-semibold text-slate-500">Total Pendaftar</p>
                  <p className="text-2xl font-bold text-slate-900 mt-1">{registrations.length}</p>
                </div>
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                  <p className="text-xs font-semibold text-slate-500">Antrean Menunggu</p>
                  <p className="text-2xl font-bold text-amber-600 mt-1">{menungguCount}</p>
                </div>
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                  <p className="text-xs font-semibold text-slate-500">Sedang Diproses</p>
                  <p className="text-2xl font-bold text-sky-600 mt-1">{diprosesCount}</p>
                </div>
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                  <p className="text-xs font-semibold text-slate-500">Distribusi Selesai</p>
                  <p className="text-2xl font-bold text-emerald-700 mt-1">{selesaiCount}</p>
                </div>
              </div>

              {/* Verifikasi Cepat Tiket QR */}
              <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 shadow-sm">
                <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                  <QrCode className="w-5 h-5 text-teal-700" />
                  Verifikasi Tiket & Kode QR Warga
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Masukkan nomor tiket (misal: TKT-ANG-...) atau kode verifikasi dari QR Code peserta.
                </p>

                <form onSubmit={handleVerifyTicket} className="mt-4 flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="text"
                    value={ticketCodeInput}
                    onChange={(e) => setTicketCodeInput(e.target.value)}
                    placeholder="Ketik / Scan Nomor Tiket atau Kode Verifikasi..."
                    className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono"
                  />
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-sm"
                  >
                    Verifikasi Tiket
                  </button>
                </form>

                {verifiedTicket && (
                  <div className="mt-4 p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="text-xs font-bold text-emerald-800">
                          TIKET VALID • ANTREAN #{verifiedTicket.registration.queueNumber}
                        </span>
                        <h4 className="font-bold text-slate-900 text-base">
                          {verifiedTicket.registration.warga.fullName} (RW {verifiedTicket.registration.warga.rw})
                        </h4>
                        <p className="text-xs text-slate-600">{verifiedTicket.registration.event.title}</p>
                      </div>
                      <StatusBadge status={verifiedTicket.registration.status} />
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                      {verifiedTicket.registration.commodities.map((c: any) => (
                        <span key={c.id} className="px-2.5 py-1 bg-white rounded-lg text-xs font-semibold border border-emerald-200">
                          {c.eventCommodity.name} ({c.quantity} {c.eventCommodity.unit})
                        </span>
                      ))}
                    </div>

                    <div className="flex flex-wrap gap-2 pt-2">
                      {verifiedTicket.registration.status === "MENUNGGU" && (
                        <button
                          onClick={() => handleUpdateQueueStatus(verifiedTicket.registration.id, "DIPROSES")}
                          className="px-4 py-2 rounded-lg bg-sky-700 text-white text-xs font-bold hover:bg-sky-800"
                        >
                          Panggil & Proses Antrean
                        </button>
                      )}
                      {(verifiedTicket.registration.status === "MENUNGGU" ||
                        verifiedTicket.registration.status === "DIPROSES") && (
                        <button
                          onClick={() => handleUpdateQueueStatus(verifiedTicket.registration.id, "SELESAI")}
                          className="px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-bold hover:bg-emerald-800"
                        >
                          Konfirmasi Penyerahan & Selesai
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: KEGIATAN & KUOTA */}
          {activeTab === "kegiatan" && (
            <div className="space-y-6">
              <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 shadow-sm">
                <h3 className="font-bold text-slate-900 text-base mb-1">Buat Jadwal Kegiatan Pangan Murah</h3>
                <p className="text-xs text-slate-500 mb-4">
                  Atur kuota peserta dan stok tiap komoditas. Sistem otomatis menutup pendaftaran saat kuota habis.
                </p>

                <form onSubmit={handleCreateEvent} className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Kegiatan *</label>
                      <input
                        type="text"
                        required
                        value={eventForm.title}
                        onChange={(e) => setEventForm({ ...eventForm, title: e.target.value })}
                        placeholder="Contoh: Pangan Murah Bersubsidi Tahap II"
                        className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Lokasi RPTRA *</label>
                      <input
                        type="text"
                        required
                        value={eventForm.location}
                        onChange={(e) => setEventForm({ ...eventForm, location: e.target.value })}
                        placeholder={`Aula ${me?.rptra?.name || "RPTRA"}`}
                        className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Tanggal *</label>
                      <input
                        type="date"
                        required
                        value={eventForm.eventDate}
                        onChange={(e) => setEventForm({ ...eventForm, eventDate: e.target.value })}
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Jam Mulai *</label>
                      <input
                        type="time"
                        required
                        value={eventForm.startTime}
                        onChange={(e) => setEventForm({ ...eventForm, startTime: e.target.value })}
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Jam Selesai *</label>
                      <input
                        type="time"
                        required
                        value={eventForm.endTime}
                        onChange={(e) => setEventForm({ ...eventForm, endTime: e.target.value })}
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Kuota Peserta (KK) *</label>
                      <input
                        type="number"
                        min={1}
                        required
                        value={eventForm.participantQuota}
                        onChange={(e) => setEventForm({ ...eventForm, participantQuota: Number(e.target.value) })}
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Keterangan / Syarat Pengambilan</label>
                    <textarea
                      rows={2}
                      value={eventForm.description}
                      onChange={(e) => setEventForm({ ...eventForm, description: e.target.value })}
                      placeholder="Contoh: Wajib membawa KTP, KK asli, dan menunjukkan QR Code tiket."
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                    />
                  </div>

                  {/* Komoditas tanpa harga */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-bold text-slate-700">Daftar Komoditas & Kuota Stok *</label>
                      <button
                        type="button"
                        onClick={() =>
                          setEventForm({
                            ...eventForm,
                            commodities: [...eventForm.commodities, { name: "", unit: "Paket", totalQuota: 50 }],
                          })
                        }
                        className="inline-flex items-center gap-1 text-xs font-bold text-teal-700 hover:underline"
                      >
                        <Plus className="w-3.5 h-3.5" /> Tambah Komoditas
                      </button>
                    </div>

                    {eventForm.commodities.map((com, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                        <input
                          type="text"
                          required
                          placeholder="Nama komoditas (misal: Beras 5 Kg)"
                          value={com.name}
                          onChange={(e) => {
                            const copy = [...eventForm.commodities];
                            copy[idx].name = e.target.value;
                            setEventForm({ ...eventForm, commodities: copy });
                          }}
                          className="col-span-6 rounded-lg border border-slate-300 px-3 py-2 text-xs"
                        />
                        <input
                          type="text"
                          required
                          placeholder="Satuan"
                          value={com.unit}
                          onChange={(e) => {
                            const copy = [...eventForm.commodities];
                            copy[idx].unit = e.target.value;
                            setEventForm({ ...eventForm, commodities: copy });
                          }}
                          className="col-span-3 rounded-lg border border-slate-300 px-3 py-2 text-xs"
                        />
                        <input
                          type="number"
                          min={1}
                          required
                          placeholder="Kuota"
                          value={com.totalQuota}
                          onChange={(e) => {
                            const copy = [...eventForm.commodities];
                            copy[idx].totalQuota = Number(e.target.value);
                            setEventForm({ ...eventForm, commodities: copy });
                          }}
                          className="col-span-2 rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
                        />
                        {eventForm.commodities.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setEventForm({
                                ...eventForm,
                                commodities: eventForm.commodities.filter((_, i) => i !== idx),
                              })
                            }
                            className="col-span-1 text-rose-600 hover:bg-rose-50 p-1.5 rounded-lg flex justify-center"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>

                  <button
                    type="submit"
                    disabled={savingEvent || isLocked}
                    className="px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white font-bold text-sm"
                  >
                    {savingEvent ? "Menyimpan..." : "Terbitkan Kegiatan & Buka Pendaftaran"}
                  </button>
                </form>
              </div>

              {/* Daftar Kegiatan RPTRA Ini */}
              <div className="space-y-4">
                {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                {events.map((ev: any) => (
                  <div key={ev.id} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="font-bold text-slate-900">{ev.title}</h4>
                          <StatusBadge status={ev.status} />
                        </div>
                        <p className="text-xs text-slate-500 mt-1">
                          {new Date(ev.eventDate).toLocaleDateString("id-ID", {
                            day: "numeric",
                            month: "long",
                            year: "numeric",
                          })}{" "}
                          • {ev.startTime}–{ev.endTime} • Peserta: {ev.registeredCount} / {ev.participantQuota}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {ev.status === "OPEN" ? (
                          <button
                            onClick={() => handleToggleEventStatus(ev.id, "CLOSED")}
                            className="px-3 py-1.5 rounded-lg border border-amber-300 bg-amber-50 text-amber-800 text-xs font-bold hover:bg-amber-100"
                          >
                            Tutup Pendaftaran
                          </button>
                        ) : (
                          <button
                            onClick={() => handleToggleEventStatus(ev.id, "OPEN")}
                            className="px-3 py-1.5 rounded-lg border border-emerald-300 bg-emerald-50 text-emerald-800 text-xs font-bold hover:bg-emerald-100"
                          >
                            Buka Pendaftaran
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                      {ev.commodities.map((c: any) => (
                        <div key={c.id} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                          <p className="font-semibold text-slate-800">{c.name}</p>
                          <p className="text-slate-600 mt-0.5">
                            Teralokasi: <strong>{c.allocatedCount}</strong> / Tersalurkan:{" "}
                            <strong className="text-emerald-700">{c.distributedCount}</strong> / Kuota: {c.totalQuota}{" "}
                            {c.unit}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 3: ANTREAN & DISTRIBUSI */}
          {activeTab === "distribusi" && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="p-4 sm:p-5 border-b border-slate-200 space-y-3">
                <div className="flex items-center gap-2 font-bold text-slate-900">
                  <ClipboardList className="w-5 h-5 text-teal-700" />
                  <span>Daftar Antrean & Pencatatan Distribusi ({me?.rptra?.name})</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQueue}
                      onChange={(e) => setSearchQueue(e.target.value)}
                      placeholder="Cari nama, nomor tiket, atau #antrean..."
                      className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm"
                    />
                  </div>
                  <select
                    value={filterEventId}
                    onChange={(e) => setFilterEventId(e.target.value)}
                    className="rounded-xl border border-slate-300 px-3 py-2 text-xs sm:text-sm bg-white"
                  >
                    <option value="ALL">Semua Kegiatan</option>
                    {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                    {events.map((ev: any) => (
                      <option key={ev.id} value={ev.id}>
                        {ev.title}
                      </option>
                    ))}
                  </select>
                  <select
                    value={filterStatus}
                    onChange={(e) => setFilterStatus(e.target.value)}
                    className="rounded-xl border border-slate-300 px-3 py-2 text-xs sm:text-sm bg-white"
                  >
                    <option value="ALL">Semua Status</option>
                    <option value="MENUNGGU">Menunggu</option>
                    <option value="DIPROSES">Diproses</option>
                    <option value="SELESAI">Selesai</option>
                    <option value="DIBATALKAN">Dibatalkan</option>
                  </select>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs sm:text-sm text-left">
                  <thead className="bg-slate-50 text-slate-600 text-xs uppercase border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3">Antrean</th>
                      <th className="px-4 py-3">No. Tiket</th>
                      <th className="px-4 py-3">Warga & RW</th>
                      <th className="px-4 py-3">Komoditas</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Aksi Distribusi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredRegistrations.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                          Tidak ada data antrean yang sesuai filter.
                        </td>
                      </tr>
                    ) : (
                      // eslint-disable-next-line @typescript-eslint/no-explicit-any
                      filteredRegistrations.map((reg: any) => (
                        <tr key={reg.id} className="hover:bg-slate-50">
                          <td className="px-4 py-3 font-extrabold text-slate-900">
                            #{String(reg.queueNumber).padStart(3, "0")}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs">{reg.ticket?.ticketNumber}</td>
                          <td className="px-4 py-3">
                            <p className="font-bold text-slate-900">{reg.warga?.fullName}</p>
                            <p className="text-xs text-slate-500">
                              RW {reg.warga?.rw} • NIK {reg.warga?.nikMasked}
                            </p>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap gap-1">
                              {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                              {reg.commodities.map((c: any) => (
                                <span key={c.id} className="px-2 py-0.5 rounded bg-slate-100 text-[11px] font-medium">
                                  {c.eventCommodity?.name}
                                </span>
                              ))}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge status={reg.status} />
                          </td>
                          <td className="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
                            {reg.status === "MENUNGGU" && (
                              <button
                                onClick={() => handleUpdateQueueStatus(reg.id, "DIPROSES")}
                                className="px-2.5 py-1 rounded-lg bg-sky-700 text-white text-xs font-semibold hover:bg-sky-800"
                              >
                                Proses
                              </button>
                            )}
                            {(reg.status === "MENUNGGU" || reg.status === "DIPROSES") && (
                              <>
                                <button
                                  onClick={() => handleUpdateQueueStatus(reg.id, "SELESAI")}
                                  className="px-2.5 py-1 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800"
                                >
                                  Selesai
                                </button>
                                <button
                                  onClick={() => handleUpdateQueueStatus(reg.id, "DIBATALKAN")}
                                  className="px-2.5 py-1 rounded-lg border border-rose-300 text-rose-700 text-xs font-semibold hover:bg-rose-50"
                                >
                                  Batalkan
                                </button>
                              </>
                            )}
                            {reg.status === "SELESAI" && (
                              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                                <CheckCircle2 className="w-3.5 h-3.5" /> Tersalurkan
                              </span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 4: LAPORAN RPTRA */}
          {activeTab === "laporan" && (
            <ReportsPanel
              lockedRptraId={me?.rptraId}
              rptraList={me?.rptra ? [{ id: me.rptra.id, name: me.rptra.name }] : []}
            />
          )}

          {/* TAB 5: LANGGANAN 6 BULAN & TAGIHAN */}
          {activeTab === "langganan" && (
            <div className="space-y-5">
              <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 shadow-sm">
                <h3 className="font-bold text-slate-900 text-base">Status Langganan 6 Bulan ({me?.rptra?.name})</h3>
                <p className="text-xs text-slate-500 mt-1">
                  Setiap RPTRA memiliki siklus langganan 6 bulan independen. Unggah bukti transfer pada tagihan yang
                  aktif untuk diverifikasi Developer.
                </p>

                <div className="mt-5 space-y-4">
                  {subscriptions.length === 0 ? (
                    <p className="text-sm text-slate-500">Belum ada data langganan untuk RPTRA ini.</p>
                  ) : (
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    subscriptions.map((sub: any) => (
                      <div key={sub.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <h4 className="font-bold text-slate-900 text-sm">{sub.periodLabel}</h4>
                            <p className="text-xs text-slate-600">
                              Berlaku: {new Date(sub.startDate).toLocaleDateString("id-ID")} s.d.{" "}
                              {new Date(sub.endDate).toLocaleDateString("id-ID")}
                            </p>
                          </div>
                          <StatusBadge status={sub.status} />
                        </div>

                        {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                        {sub.invoices.map((inv: any) => (
                          <div key={inv.id} className="bg-white p-4 rounded-xl border border-slate-200 space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <span className="font-mono font-bold text-xs text-slate-800">{inv.invoiceNumber}</span>
                                <p className="text-base font-extrabold text-slate-900">
                                  Rp {Number(inv.amount).toLocaleString("id-ID")}
                                </p>
                                <p className="text-xs text-slate-500">
                                  Jatuh tempo: {new Date(inv.dueDate).toLocaleDateString("id-ID")}
                                </p>
                              </div>
                              <StatusBadge status={inv.status} />
                            </div>

                            {inv.rejectionReason && (
                              <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
                                <strong>Alasan Penolakan:</strong> {inv.rejectionReason}
                              </div>
                            )}

                            {(inv.status === "UNPAID" || inv.status === "REJECTED") && (
                              <div className="pt-2 border-t border-slate-100 space-y-2.5">
                                <label className="block text-xs font-semibold text-slate-700">
                                  Unggah Bukti Pembayaran (JPG/PNG/PDF, Maks 2MB)
                                </label>
                                <input
                                  type="file"
                                  accept="image/*,application/pdf"
                                  onChange={(e) => handleFileProofChange(inv.id, e.target.files?.[0])}
                                  className="block w-full text-xs text-slate-600"
                                />
                                <input
                                  type="text"
                                  placeholder="Catatan pembayaran (misal: Transfer Bank DKI a.n. Pengelola RPTRA)"
                                  value={proofNotes[inv.id] || ""}
                                  onChange={(e) => setProofNotes({ ...proofNotes, [inv.id]: e.target.value })}
                                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                                />
                                <button
                                  onClick={() => handleSubmitInvoiceProof(inv.id)}
                                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold"
                                >
                                  <Upload className="w-3.5 h-3.5" />
                                  Kirim Bukti Pembayaran
                                </button>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </DashboardShell>
  );
}
