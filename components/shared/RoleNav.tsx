"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { UserSession, logoutUser, normalizeRole } from "@/lib/auth/auth";
import { logoutServerAction } from "@/lib/actions/auth";
import { LogoutModal } from "@/components/ui/LogoutModal";
import { BrandIcon } from "@/components/shared/BrandLogo";
import { getOutboxItems, OUTBOX_UPDATED_EVENT } from "@/lib/storage/indexedDb";
import { IconLogOut } from "@/components/ui/Icons";
import { ROLE_NAV_CONFIG, ROLE_ROOT_PATHS } from "@/components/shared/nav-config";

interface RoleNavProps {
  session: UserSession;
}

export function RoleNav({ session }: RoleNavProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [pendingOutboxCount, setPendingOutboxCount] = useState(0);

  const role = normalizeRole(session.role);
  const navTheme = ROLE_NAV_CONFIG[role] ?? ROLE_NAV_CONFIG.admin;

  useEffect(() => {
    if (role !== "nakes") return;
    let active = true;

    const refreshOutboxCount = async () => {
      const items = await getOutboxItems();
      if (active) setPendingOutboxCount(items.length);
    };

    const timer = setTimeout(() => {
      void refreshOutboxCount();
    }, 0);

    const handleUpdate = () => {
      void refreshOutboxCount();
    };

    window.addEventListener(OUTBOX_UPDATED_EVENT, handleUpdate);
    window.addEventListener("online", handleUpdate);
    window.addEventListener("offline", handleUpdate);
    return () => {
      active = false;
      clearTimeout(timer);
      window.removeEventListener(OUTBOX_UPDATED_EVENT, handleUpdate);
      window.removeEventListener("online", handleUpdate);
      window.removeEventListener("offline", handleUpdate);
    };
  }, [role]);

  const handleConfirmLogout = async () => {
    setShowLogoutModal(false);
    setMobileMenuOpen(false);
    try {
      await logoutServerAction();
    } catch {
      // Abaikan jika network offline
    }
    logoutUser();
    router.replace("/login");
  };

  return (
    <>
      <LogoutModal
        isOpen={showLogoutModal}
        onClose={() => setShowLogoutModal(false)}
        onConfirm={handleConfirmLogout}
      />

      {/* Mobile Top Header */}
      <div className="lg:hidden bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between sticky top-0 z-30">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-2 text-slate-700 hover:bg-slate-100 rounded-lg text-sm cursor-pointer"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? (
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            ) : (
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            )}
          </button>
          <Link href={`/${role}`} className="flex items-center gap-2">
            <BrandIcon size={32} className="shrink-0" />
            <span className="font-black text-slate-900 tracking-tight text-sm">
              JAGA<span className="text-red-600">MEDIS</span>
            </span>
          </Link>
        </div>

        <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full border ${navTheme.badgeColor}`}>
          {role.toUpperCase()}
        </span>
      </div>

      {/* Sidebar for Desktop & Mobile Drawer */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-72 bg-white border-r border-slate-200 flex flex-col justify-between transform transition-transform duration-200 ease-in-out lg:translate-x-0 ${
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div>
          {/* Logo Brand */}
          <div className="p-6 border-b border-slate-100">
            <Link href={`/${role}`} className="flex items-center gap-3 group">
              <BrandIcon size={36} className="shrink-0" />
              <div className="leading-tight">
                <span className="font-black text-slate-900 tracking-tight text-sm group-hover:text-red-700 transition">
                  JAGA<span className="text-red-600">MEDIS</span>
                </span>
                <p className="text-[11px] text-slate-600 font-bold tracking-wider uppercase">
                  Hospital Information System
                </p>
              </div>
            </Link>

            {/* Profil Sesi Pengguna */}
            <div className="mt-4 p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800 truncate">{session.name}</span>
                <span className={`text-[11px] font-extrabold uppercase px-2 py-0.5 rounded-full border ${navTheme.badgeColor}`}>
                  {session.role.toUpperCase()}
                </span>
              </div>
              <p className="text-[10px] text-slate-500 mt-0.5 truncate">
                {session.nik ? `NIK: ${session.nik}` : session.username}
              </p>
              {session.posisiStaf && (
                <p className="text-[10px] text-amber-700 font-bold truncate mt-0.5">
                  {session.posisiStaf}
                </p>
              )}
              {session.specialization && (
                <p className="text-[10px] text-emerald-700 font-medium truncate mt-0.5">
                  {session.specialization}
                </p>
              )}
              {session.faskesName && (
                <p className="text-[10px] text-slate-600 truncate mt-0.5">{session.faskesName}</p>
              )}
            </div>
          </div>

          {/* Navigasi Links */}
          <nav aria-label="Navigasi utama" className="p-4 space-y-1">
            <p className="px-3 text-xs font-black uppercase text-slate-600 tracking-wider mb-2">
              Menu {navTheme.label}
            </p>
            {navTheme.links.map((item) => {
              const IconComp = item.icon;
              const isActive = ROLE_ROOT_PATHS.has(item.href)
                ? pathname === item.href
                : pathname?.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-r-xl border-l-4 text-xs font-bold transition-all ${
                    isActive
                      ? "bg-red-50/80 text-red-800 border-red-600"
                      : "border-transparent text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <IconComp className={isActive ? "text-red-600" : "text-slate-500"} size={16} />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.href === "/nakes/offline-sync" && pendingOutboxCount > 0 && (
                    <span
                      aria-label={`${pendingOutboxCount} berkas luring menunggu sinkronisasi`}
                      className="px-2 py-0.5 rounded-full text-[11px] font-black shrink-0 bg-amber-100 text-amber-900 border border-amber-300"
                    >
                      {pendingOutboxCount}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Footer Sidebar & Logout */}
        <div className="p-4 border-t border-slate-100 space-y-2">
          <button
            type="button"
            onClick={() => setShowLogoutModal(true)}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-3 bg-slate-100 hover:bg-red-50 hover:text-red-700 text-slate-700 text-xs font-bold rounded-xl border border-slate-200 transition cursor-pointer"
          >
            <IconLogOut className="text-slate-500" size={16} />
            <span>Keluar Sesi</span>
          </button>
          <p className="text-[11px] text-slate-600 text-center font-medium">
            JagaMedis v1.0 • 2026
          </p>
        </div>
      </aside>

      {/* Backdrop for mobile */}
      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 bg-slate-900/30 z-30 lg:hidden"
        />
      )}
    </>
  );
}

export default RoleNav;
