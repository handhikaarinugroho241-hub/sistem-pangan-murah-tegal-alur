"use client";

import React, { useEffect, useState, useCallback } from "react";
import { DashboardShell } from "@/components/DashboardShell";
import { StatusBadge } from "@/components/StatusBadge";
import { ReportsPanel } from "@/components/ReportsPanel";
import {
  LayoutDashboard,
  Building2,
  Users,
  MapPin,
  CreditCard,
  ShieldAlert,
  Settings,
  BarChart3,
  Plus,
  Trash2,
  CheckCircle2,
  XCircle,
  Lock,
  Unlock,
} from "lucide-react";

export default function DeveloperDashboardPage() {
  const [activeTab, setActiveTab] = useState("overview");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [me, setMe] = useState<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [rptras, setRptras] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [users, setUsers] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [subscriptions, setSubscriptions] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [config, setConfig] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{ type: "ok" | "err"; msg: string } | null>(null);

  // Form RW Mapping
  const [rwInput, setRwInput] = useState("");
  const [rwTargetRptra, setRwTargetRptra] = useState("");

  // Form Tambah Akun Pengelola
  const [newUser, setNewUser] = useState({
    username: "",
    fullName: "",
    email: "",
    password: "",
    role: "ADMIN_RPTRA",
    rptraId: "",
  });

  // Form Buat Tagihan Langganan 6 Bulan
  const [invForm, setInvForm] = useState({
    rptraId: "",
    periodLabel: "Periode 6 Bulan Berikutnya",
    startDate: new Date().toISOString().slice(0, 10),
    dueDate: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
    amount: 1500000,
  });

  // Filter Audit Log
  const [auditSearch, setAuditSearch] = useState("");
  const [auditRptraFilter, setAuditRptraFilter] = useState("ALL");

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [meR, rptraR, userR, subR, logR, cfgR] = await Promise.all([
        fetch("/api/me"),
        fetch("/api/rptra"),
        fetch("/api/users"),
        fetch("/api/subscriptions"),
        fetch("/api/audit-logs"),
        fetch("/api/system-config"),
      ]);
      const [meJ, rptraJ, userJ, subJ, logJ, cfgJ] = await Promise.all([
        meR.json(),
        rptraR.json(),
        userR.json(),
        subR.json(),
        logR.json(),
        cfgR.json(),
      ]);
      setMe(meJ.user);
      setRptras(rptraJ.rptras || []);
      setUsers(userJ.users || []);
      setSubscriptions(subJ.subscriptions || []);
      setAuditLogs(logJ.logs || []);
      setConfig(cfgJ.config || null);
      if (rptraJ.rptras?.[0]) {
        setRwTargetRptra((prev) => prev || rptraJ.rptras[0].id);
        setNewUser((prev) => ({ ...prev, rptraId: prev.rptraId || rptraJ.rptras[0].id }));
        setInvForm((prev) => ({ ...prev, rptraId: prev.rptraId || rptraJ.rptras[0].id }));
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleToggleRptraService = async (rptraId: string, currentState: boolean) => {
    const res = await fetch("/api/rptra", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "TOGGLE_SERVICE", rptraId, isServiceActive: !currentState }),
    });
    const json = await res.json();
    setBanner({ type: res.ok ? "ok" : "err", msg: json.message || json.error });
    if (res.ok) await loadAll();
  };

  const handleAssignRw = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/rptra", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "ASSIGN_RW", rwNumber: rwInput, rptraId: rwTargetRptra }),
    });
    const json = await res.json();
    setBanner({ type: res.ok ? "ok" : "err", msg: json.message || json.error });
    if (res.ok) {
      setRwInput("");
      await loadAll();
    }
  };

  const handleDeleteRw = async (rwNumber: string) => {
    if (!confirm(`Hapus RW ${rwNumber} dari pemetaan wilayah binaan?`)) return;
    const res = await fetch("/api/rptra", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "DELETE_RW", rwNumber }),
    });
    const json = await res.json();
    setBanner({ type: res.ok ? "ok" : "err", msg: json.message || json.error });
    if (res.ok) await loadAll();
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newUser),
    });
    const json = await res.json();
    setBanner({ type: res.ok ? "ok" : "err", msg: json.message || json.error });
    if (res.ok) {
      setNewUser({ ...newUser, username: "", fullName: "", email: "", password: "" });
      await loadAll();
    }
  };

  const handleToggleUserActive = async (userId: string, isActive: boolean) => {
    const res = await fetch("/api/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, isActive: !isActive }),
    });
    const json = await res.json();
    setBanner({ type: res.ok ? "ok" : "err", msg: json.message || json.error });
    if (res.ok) await loadAll();
  };

  const handleDeleteUser = async (userId: string, username: string) => {
    if (!confirm(`Hapus permanen akun "${username}"?`)) return;
    const res = await fetch(`/api/users?userId=${encodeURIComponent(userId)}`, { method: "DELETE" });
    const json = await res.json();
    setBanner({ type: res.ok ? "ok" : "err", msg: json.message || json.error });
    if (res.ok) await loadAll();
  };

  const handleCreateInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/subscriptions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "CREATE_INVOICE", ...invForm }),
    });
    const json = await res.json();
    setBanner({ type: res.ok ? "ok" : "err", msg: json.message || json.error });
    if (res.ok) await loadAll();
  };

  const handleVerifyInvoice = async (invoiceId: string, decision: "APPROVE" | "REJECT") => {
    const rejectionReason =
      decision === "REJECT" ? prompt("Masukkan alasan penolakan bukti pembayaran:") || "Bukti tidak valid." : undefined;
    const res = await fetch("/api/subscriptions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "VERIFY_PAYMENT", invoiceId, decision, rejectionReason }),
    });
    const json = await res.json();
    setBanner({ type: res.ok ? "ok" : "err", msg: json.message || json.error });
    if (res.ok) await loadAll();
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/system-config", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(config),
    });
    const json = await res.json();
    setBanner({ type: res.ok ? "ok" : "err", msg: json.message || json.error });
  };

  const filteredAuditLogs = auditLogs.filter((l) => {
    if (auditRptraFilter !== "ALL" && l.rptraId !== auditRptraFilter) return false;
    if (auditSearch.trim()) {
      const q = auditSearch.toLowerCase();
      return (
        l.actorName?.toLowerCase().includes(q) ||
        l.action?.toLowerCase().includes(q) ||
        l.entityType?.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const tabs = [
    { id: "overview", label: "Dashboard Sistem", icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: "rptra", label: "4 RPTRA & Wilayah RW", icon: <MapPin className="w-4 h-4" /> },
    { id: "users", label: "Manajemen Akun", icon: <Users className="w-4 h-4" />, badge: users.length },
    { id: "billing", label: "Langganan & Tagihan", icon: <CreditCard className="w-4 h-4" /> },
    { id: "laporan", label: "Laporan Keseluruhan", icon: <BarChart3 className="w-4 h-4" /> },
    { id: "audit", label: "Audit Log Sistem", icon: <ShieldAlert className="w-4 h-4" /> },
    { id: "settings", label: "Konfigurasi Sistem", icon: <Settings className="w-4 h-4" /> },
  ];

  return (
    <DashboardShell
      title="Super Admin & Developer Console"
      subtitle="Kontrol penuh sistem terpusat, hak akses, wilayah RW, langganan 6 bulan, dan audit log"
      roleBadge="Developer • Alvi"
      roleColor="slate"
      userName={me?.fullName || "Alvi"}
      tabs={tabs}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
    >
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
          Memuat konsol Super Admin...
        </div>
      ) : (
        <>
          {/* TAB 1: OVERVIEW */}
          {activeTab === "overview" && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                {rptras.map((r: any) => {
                  const latestSub = r.subscriptions?.[0];
                  return (
                    <div key={r.id} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-[11px] font-bold text-slate-400">{r.code}</span>
                          <h3 className="font-bold text-slate-900 text-sm">{r.name}</h3>
                        </div>
                        <StatusBadge status={r.isServiceActive ? "ACTIVE" : "SUSPENDED"} />
                      </div>
                      <p className="text-xs text-slate-600">
                        RW Binaan: <strong>{r.rwMappings.length} RW</strong> • Warga:{" "}
                        <strong>{r._count?.wargaProfiles ?? 0}</strong>
                      </p>
                      <p className="text-xs text-slate-500">
                        Langganan:{" "}
                        <strong>
                          {latestSub ? `${latestSub.status} (s.d. ${new Date(latestSub.endDate).toLocaleDateString("id-ID")})` : "Belum Aktif"}
                        </strong>
                      </p>
                      <button
                        onClick={() => handleToggleRptraService(r.id, r.isServiceActive)}
                        className={`w-full py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 border transition ${
                          r.isServiceActive
                            ? "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                            : "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                        }`}
                      >
                        {r.isServiceActive ? (
                          <>
                            <Lock className="w-3.5 h-3.5" /> Kunci Layanan RPTRA
                          </>
                        ) : (
                          <>
                            <Unlock className="w-3.5 h-3.5" /> Aktifkan Layanan RPTRA
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 2: 4 RPTRA & WILAYAH RW BINAAN */}
          {activeTab === "rptra" && (
            <div className="space-y-6">
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                <h3 className="font-bold text-slate-900 text-base mb-1">Atur Pembagian Wilayah RW Binaan</h3>
                <p className="text-xs text-slate-500 mb-4">
                  Warga yang mendaftar dengan nomor RW terkait akan diarahkan otomatis ke RPTRA yang ditetapkan di sini.
                </p>
                <form onSubmit={handleAssignRw} className="flex flex-col sm:flex-row gap-3">
                  <input
                    type="text"
                    required
                    maxLength={3}
                    value={rwInput}
                    onChange={(e) => setRwInput(e.target.value.replace(/\D/g, ""))}
                    placeholder="Nomor RW (misal: 017)"
                    className="rounded-xl border border-slate-300 px-3.5 py-2 text-sm sm:w-48"
                  />
                  <select
                    value={rwTargetRptra}
                    onChange={(e) => setRwTargetRptra(e.target.value)}
                    className="rounded-xl border border-slate-300 px-3.5 py-2 text-sm flex-1 bg-white"
                  >
                    {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                    {rptras.map((r: any) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="submit"
                    className="inline-flex items-center justify-center gap-1.5 px-5 py-2 rounded-xl bg-slate-900 text-white text-sm font-bold hover:bg-slate-800"
                  >
                    <Plus className="w-4 h-4" /> Tetapkan RW
                  </button>
                </form>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                {rptras.map((r: any) => (
                  <div key={r.id} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                    <div className="flex items-center gap-2 mb-3">
                      <Building2 className="w-5 h-5 text-emerald-700" />
                      <h4 className="font-bold text-slate-900">{r.name}</h4>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                      {r.rwMappings.map((rw: any) => (
                        <span
                          key={rw.id}
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 text-slate-800 text-xs font-bold border border-slate-200"
                        >
                          RW {rw.rwNumber}
                          <button
                            onClick={() => handleDeleteRw(rw.rwNumber)}
                            className="text-rose-600 hover:text-rose-800"
                            title="Hapus RW"
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 3: MANAJEMEN AKUN */}
          {activeTab === "users" && (
            <div className="space-y-6">
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                <h3 className="font-bold text-slate-900 text-base mb-4">Buat Akun Pengelola (Admin Utama / Admin RPTRA)</h3>
                <form onSubmit={handleCreateUser} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  <input
                    type="text"
                    required
                    placeholder="Username (tanpa spasi)"
                    value={newUser.username}
                    onChange={(e) => setNewUser({ ...newUser, username: e.target.value })}
                    className="rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Nama Lengkap"
                    value={newUser.fullName}
                    onChange={(e) => setNewUser({ ...newUser, fullName: e.target.value })}
                    className="rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                  />
                  <input
                    type="password"
                    required
                    minLength={8}
                    placeholder="Password (Min. 8 karakter)"
                    value={newUser.password}
                    onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                    className="rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                  />
                  <select
                    value={newUser.role}
                    onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
                    className="rounded-xl border border-slate-300 px-3.5 py-2 text-sm bg-white"
                  >
                    <option value="ADMIN_RPTRA">ADMIN_RPTRA (Pengelola Lokasi)</option>
                    <option value="ADMIN_UTAMA">ADMIN_UTAMA (Monitoring Pusat)</option>
                    <option value="DEVELOPER">DEVELOPER (Super Admin)</option>
                  </select>
                  {newUser.role === "ADMIN_RPTRA" && (
                    <select
                      value={newUser.rptraId}
                      onChange={(e) => setNewUser({ ...newUser, rptraId: e.target.value })}
                      className="rounded-xl border border-slate-300 px-3.5 py-2 text-sm bg-white"
                    >
                      {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                      {rptras.map((r: any) => (
                        <option key={r.id} value={r.id}>
                          {r.name}
                        </option>
                      ))}
                    </select>
                  )}
                  <button
                    type="submit"
                    className="rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm py-2 px-4"
                  >
                    + Tambah Akun
                  </button>
                </form>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs sm:text-sm text-left">
                    <thead className="bg-slate-50 text-slate-600 text-xs uppercase border-b border-slate-200">
                      <tr>
                        <th className="px-4 py-3">Nama & Username</th>
                        <th className="px-4 py-3">Role</th>
                        <th className="px-4 py-3">Penugasan RPTRA</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                      {users.map((u: any) => (
                        <tr key={u.id} className="hover:bg-slate-50">
                          <td className="px-4 py-3">
                            <p className="font-bold text-slate-900">{u.fullName}</p>
                            <p className="font-mono text-xs text-slate-500">@{u.username}</p>
                          </td>
                          <td className="px-4 py-3 font-semibold">{u.role}</td>
                          <td className="px-4 py-3 text-slate-600">
                            {u.rptra?.name || (u.wargaProfile ? `RW ${u.wargaProfile.rw}` : "Semua RPTRA")}
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge status={u.isActive ? "ACTIVE" : "SUSPENDED"} />
                          </td>
                          <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                            {u.id !== me?.id && (
                              <>
                                <button
                                  onClick={() => handleToggleUserActive(u.id, u.isActive)}
                                  className="px-2.5 py-1 rounded-lg border border-slate-300 text-xs font-semibold hover:bg-slate-100"
                                >
                                  {u.isActive ? "Nonaktifkan" : "Aktifkan"}
                                </button>
                                <button
                                  onClick={() => handleDeleteUser(u.id, u.username)}
                                  className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                                  title="Hapus Akun"
                                >
                                  <Trash2 className="w-4 h-4 inline" />
                                </button>
                              </>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: LANGGANAN 6 BULAN & VERIFIKASI PEMBAYARAN */}
          {activeTab === "billing" && (
            <div className="space-y-6">
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                <h3 className="font-bold text-slate-900 text-base mb-1">Buat Tagihan Langganan RPTRA (Periode 6 Bulan)</h3>
                <p className="text-xs text-slate-500 mb-4">
                  Setiap tagihan otomatis mengatur siklus langganan selama 6 bulan penuh untuk RPTRA yang dipilih.
                </p>
                <form onSubmit={handleCreateInvoice} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                  <select
                    value={invForm.rptraId}
                    onChange={(e) => setInvForm({ ...invForm, rptraId: e.target.value })}
                    className="rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                    {rptras.map((r: any) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    required
                    value={invForm.periodLabel}
                    onChange={(e) => setInvForm({ ...invForm, periodLabel: e.target.value })}
                    placeholder="Label Periode"
                    className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                  <input
                    type="date"
                    required
                    value={invForm.startDate}
                    onChange={(e) => setInvForm({ ...invForm, startDate: e.target.value })}
                    className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                  <input
                    type="number"
                    required
                    min={0}
                    value={invForm.amount}
                    onChange={(e) => setInvForm({ ...invForm, amount: Number(e.target.value) })}
                    placeholder="Nominal (Rp)"
                    className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm py-2 px-4"
                  >
                    Terbitkan Tagihan
                  </button>
                </form>
              </div>

              <div className="space-y-4">
                {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                {subscriptions.map((sub: any) => (
                  <div key={sub.id} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="font-bold text-slate-900">{sub.rptra?.name} — {sub.periodLabel}</h4>
                        <p className="text-xs text-slate-500">
                          Periode: {new Date(sub.startDate).toLocaleDateString("id-ID")} s.d.{" "}
                          {new Date(sub.endDate).toLocaleDateString("id-ID")}
                        </p>
                      </div>
                      <StatusBadge status={sub.status} />
                    </div>

                    {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                    {sub.invoices.map((inv: any) => (
                      <div
                        key={inv.id}
                        className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-xs">{inv.invoiceNumber}</span>
                            <StatusBadge status={inv.status} />
                          </div>
                          <p className="text-base font-extrabold text-slate-900">
                            Rp {Number(inv.amount).toLocaleString("id-ID")}
                          </p>
                          {inv.paymentNotes && <p className="text-xs text-slate-600">Catatan: {inv.paymentNotes}</p>}
                          {inv.paymentProofUrl && (
                            <a
                              href={inv.paymentProofUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-block text-xs font-bold text-indigo-700 underline"
                            >
                              Lihat Bukti Pembayaran Terlampir
                            </a>
                          )}
                        </div>

                        {inv.status === "WAITING_VERIFICATION" && (
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => handleVerifyInvoice(inv.id, "APPROVE")}
                              className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold"
                            >
                              <CheckCircle2 className="w-4 h-4" /> Verifikasi & Aktifkan
                            </button>
                            <button
                              onClick={() => handleVerifyInvoice(inv.id, "REJECT")}
                              className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
                            >
                              <XCircle className="w-4 h-4" /> Tolak
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 5: LAPORAN KESELURUHAN */}
          {activeTab === "laporan" && (
            <ReportsPanel rptraList={rptras.map((r) => ({ id: r.id, name: r.name }))} />
          )}

          {/* TAB 6: AUDIT LOG (IMMUTABLE) */}
          {activeTab === "audit" && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">Audit Log Sistem (Tidak Dapat Dimanipulasi)</h3>
                  <p className="text-xs text-slate-500">Mencatat seluruh perubahan data, kuota, tiket, distribusi, dan pembayaran.</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <select
                    value={auditRptraFilter}
                    onChange={(e) => setAuditRptraFilter(e.target.value)}
                    className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs bg-white"
                  >
                    <option value="ALL">Semua RPTRA</option>
                    {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                    {rptras.map((r: any) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    placeholder="Cari aktor / tindakan..."
                    value={auditSearch}
                    onChange={(e) => setAuditSearch(e.target.value)}
                    className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs"
                  />
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-600 uppercase border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3">Waktu</th>
                      <th className="px-4 py-3">Aktor & Role</th>
                      <th className="px-4 py-3">RPTRA</th>
                      <th className="px-4 py-3">Tindakan</th>
                      <th className="px-4 py-3">Detail Perubahan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                    {filteredAuditLogs.map((log: any) => (
                      <tr key={log.id} className="hover:bg-slate-50 align-top">
                        <td className="px-4 py-3 whitespace-nowrap text-slate-500">
                          {new Date(log.createdAt).toLocaleString("id-ID")}
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-bold text-slate-900">{log.actorName}</p>
                          <p className="text-[11px] text-slate-500">{log.actorRole}</p>
                        </td>
                        <td className="px-4 py-3">{log.rptraName || "Sistem Pusat"}</td>
                        <td className="px-4 py-3 font-mono font-bold text-slate-800">{log.action}</td>
                        <td className="px-4 py-3 max-w-xs">
                          <pre className="text-[10px] bg-slate-100 p-2 rounded overflow-x-auto max-h-24">
                            {JSON.stringify({ before: log.beforeData, after: log.afterData }, null, 2)}
                          </pre>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 7: KONFIGURASI SISTEM */}
          {activeTab === "settings" && config && (
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm max-w-2xl">
              <h3 className="font-bold text-slate-900 text-base mb-4">Pengaturan & Kebijakan Keamanan Aplikasi</h3>
              <form onSubmit={handleSaveConfig} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Aplikasi</label>
                  <input
                    type="text"
                    value={config.appName || ""}
                    onChange={(e) => setConfig({ ...config, appName: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Biaya Langganan 6 Bln (Rp)</label>
                    <input
                      type="number"
                      value={config.defaultSubFee || 1500000}
                      onChange={(e) => setConfig({ ...config, defaultSubFee: Number(e.target.value) })}
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Maks. Percobaan Login</label>
                    <input
                      type="number"
                      min={3}
                      max={10}
                      value={config.maxLoginAttempts || 5}
                      onChange={(e) => setConfig({ ...config, maxLoginAttempts: Number(e.target.value) })}
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Durasi Kunci Akun (Menit)</label>
                    <input
                      type="number"
                      min={1}
                      max={120}
                      value={config.lockoutMinutes || 15}
                      onChange={(e) => setConfig({ ...config, lockoutMinutes: Number(e.target.value) })}
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Pengumuman Sistem</label>
                  <textarea
                    rows={3}
                    value={config.announcementText || ""}
                    onChange={(e) => setConfig({ ...config, announcementText: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm"
                >
                  Simpan Konfigurasi
                </button>
              </form>
            </div>
          )}
        </>
      )}
    </DashboardShell>
  );
}
