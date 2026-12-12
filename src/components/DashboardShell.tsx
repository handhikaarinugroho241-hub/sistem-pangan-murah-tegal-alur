"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Menu, X, LogOut, ShieldCheck, Building2 } from "lucide-react";

export interface NavTab {
  id: string;
  label: string;
  icon: React.ReactNode;
  badge?: string | number;
}

interface DashboardShellProps {
  title: string;
  subtitle: string;
  roleBadge: string;
  roleColor?: "emerald" | "indigo" | "teal" | "slate";
  userName: string;
  rptraName?: string | null;
  tabs: NavTab[];
  activeTab: string;
  onSelectTab: (id: string) => void;
  children: React.ReactNode;
}

export function DashboardShell({
  title,
  subtitle,
  roleBadge,
  roleColor = "emerald",
  userName,
  rptraName,
  tabs,
  activeTab,
  onSelectTab,
  children,
}: DashboardShellProps) {
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } catch {
      setLoggingOut(false);
    }
  };

  const accentMap = {
    emerald: "bg-emerald-700 text-white",
    indigo: "bg-indigo-700 text-white",
    teal: "bg-teal-700 text-white",
    slate: "bg-slate-800 text-white",
  };

  const activeNavMap = {
    emerald: "bg-emerald-50 text-emerald-800 border-emerald-600 font-semibold",
    indigo: "bg-indigo-50 text-indigo-800 border-indigo-600 font-semibold",
    teal: "bg-teal-50 text-teal-800 border-teal-600 font-semibold",
    slate: "bg-slate-100 text-slate-900 border-slate-800 font-semibold",
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50">
      {/* Mobile Header */}
      <header className="lg:hidden sticky top-0 z-30 bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between no-print">
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setMobileOpen(true)}
            className="p-2 rounded-lg text-slate-600 hover:bg-slate-100"
            aria-label="Buka Menu"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">Pangan Murah Tegal Alur</p>
            <h1 className="text-sm font-bold text-slate-900 line-clamp-1">{title}</h1>
          </div>
        </div>
        <button
          onClick={handleLogout}
          disabled={loggingOut}
          className="text-xs font-medium text-rose-600 hover:bg-rose-50 px-2.5 py-1.5 rounded-lg border border-rose-200"
        >
          Keluar
        </button>
      </header>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-900/50" onClick={() => setMobileOpen(false)} />
          <aside className="relative w-72 max-w-[85vw] bg-white h-full flex flex-col shadow-xl z-50">
            <div className={`p-4 ${accentMap[roleColor]} flex items-center justify-between`}>
              <div>
                <span className="text-[10px] uppercase tracking-widest opacity-80 font-semibold">{roleBadge}</span>
                <p className="font-bold text-sm leading-tight mt-0.5">Kelurahan Tegal Alur</p>
              </div>
              <button onClick={() => setMobileOpen(false)} className="p-1.5 rounded-lg bg-white/10">
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto p-3 space-y-1">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => {
                    onSelectTab(tab.id);
                    setMobileOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm border-l-4 transition ${
                    activeTab === tab.id
                      ? activeNavMap[roleColor]
                      : "border-transparent text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    {tab.icon}
                    <span>{tab.label}</span>
                  </span>
                  {tab.badge !== undefined && (
                    <span className="px-2 py-0.5 text-xs rounded-full bg-slate-200 text-slate-800 font-semibold">
                      {tab.badge}
                    </span>
                  )}
                </button>
              ))}
            </nav>
            <div className="p-4 border-t border-slate-200">
              <p className="text-xs font-semibold text-slate-800 truncate">{userName}</p>
              {rptraName && <p className="text-xs text-slate-500 truncate">{rptraName}</p>}
              <button
                onClick={handleLogout}
                disabled={loggingOut}
                className="mt-3 w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-lg border border-rose-200"
              >
                <LogOut className="w-4 h-4" />
                {loggingOut ? "Memproses..." : "Keluar Aplikasi"}
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-72 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-slate-200 no-print">
        <div className={`p-5 ${accentMap[roleColor]}`}>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider opacity-90">
            <ShieldCheck className="w-4 h-4" />
            <span>{roleBadge}</span>
          </div>
          <h2 className="mt-1.5 text-base font-bold leading-snug">
            Sistem Pangan Murah
            <span className="block text-xs font-normal opacity-90 mt-0.5">Kelurahan Tegal Alur</span>
          </h2>
        </div>

        {rptraName && (
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center gap-2">
            <Building2 className="w-4 h-4 text-emerald-700 shrink-0" />
            <span className="text-xs font-semibold text-slate-800 truncate">{rptraName}</span>
          </div>
        )}

        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => onSelectTab(tab.id)}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg text-sm border-l-4 transition ${
                activeTab === tab.id
                  ? activeNavMap[roleColor]
                  : "border-transparent text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              }`}
            >
              <span className="flex items-center gap-3">
                {tab.icon}
                <span>{tab.label}</span>
              </span>
              {tab.badge !== undefined && (
                <span className="px-2 py-0.5 text-xs rounded-full bg-slate-100 text-slate-700 font-semibold border border-slate-200">
                  {tab.badge}
                </span>
              )}
            </button>
          ))}
        </nav>

        <div className="p-4 border-t border-slate-200 bg-slate-50/60">
          <div className="mb-3">
            <p className="text-xs text-slate-500">Masuk sebagai</p>
            <p className="text-sm font-bold text-slate-900 truncate">{userName}</p>
          </div>
          <button
            onClick={handleLogout}
            disabled={loggingOut}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-rose-700 bg-white hover:bg-rose-50 rounded-lg border border-rose-200 transition"
          >
            <LogOut className="w-4 h-4" />
            {loggingOut ? "Keluar..." : "Logout"}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 lg:pl-72 flex flex-col min-w-0">
        <div className="hidden lg:flex items-center justify-between bg-white border-b border-slate-200 px-8 py-4 no-print">
          <div>
            <h1 className="text-xl font-bold text-slate-900">{title}</h1>
            <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
          </div>
          <div className="text-right">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              Sistem Terpusat 4 RPTRA
            </span>
          </div>
        </div>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
