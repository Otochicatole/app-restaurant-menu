"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import type { RestaurantFeatureFlags } from "@/modules/restaurant-management/contracts";
import { LogoutButton } from "@/modules/identity-access/ui";
import { BarChart3, Boxes, CalendarDays, ChefHat, Globe, Layers3, LayoutGrid, Map, Menu, Package, Settings, UserRound, Users, Wallet } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { AdminNavigationGuardProvider, useAdminNavigationGuard } from "./AdminNavigationGuard";

type AdminShellProps = {
  children: React.ReactNode;
  brandTitle: string;
  brandSubtitle: string;
  showMenuPickerLink: boolean;
  landingEnabled?: boolean;
  features?: RestaurantFeatureFlags;
  restaurantId: string;
  organizationName: string;
};

export function AdminShell(props: AdminShellProps) {
  return <AdminNavigationGuardProvider><AdminShellContent {...props} /></AdminNavigationGuardProvider>;
}

function AdminShellContent({
  children,
  brandTitle,
  brandSubtitle,
  showMenuPickerLink,
  landingEnabled = false,
  features,
  restaurantId,
  organizationName,
}: AdminShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { requestNavigation } = useAdminNavigationGuard();
  const [mobileOpen, setMobileOpen] = useState(false);
  const basePath = `/admin/restaurants/${restaurantId}`;
  const isMenusPage = pathname === "/admin/restaurants";
  const isMenuEditorPage = pathname === basePath;
  const isLandingPage = pathname === `${basePath}/landing`;
  const isFloorEditorPage = pathname === `${basePath}/rooms`;
  const isKitchenPage = pathname === `${basePath}/kitchen`;

  const resolvedFeatures = features ?? {
    menu: true,
    landing: landingEnabled,
    reservations: landingEnabled,
    floorManagement: true,
    inventory: true,
  };
  const navigation = [
    ...(resolvedFeatures.menu
      ? [{ label: "Editor", href: basePath, exact: true, icon: Layers3 }]
      : []),
    ...(resolvedFeatures.floorManagement
      ? [{ label: "Salones", href: `${basePath}/rooms`, exact: true, icon: Map }]
      : []),
    ...(resolvedFeatures.landing
      ? [{ label: "Landing", href: `${basePath}/landing`, exact: true, icon: Globe }]
      : []),
    ...(resolvedFeatures.reservations
      ? [{ label: "Reservas", href: `${basePath}/reservations`, icon: CalendarDays }]
      : []),
    ...(resolvedFeatures.floorManagement
      ? [
          { label: "Cocina y barra", href: `${basePath}/kitchen`, exact: true, icon: ChefHat },
          { label: "Caja", href: `${basePath}/cash`, exact: true, icon: Wallet },
          { label: "Reportes", href: `${basePath}/reports`, exact: true, icon: BarChart3 },
          { label: "Catálogo", href: `${basePath}/products`, icon: Package },
        ]
      : []),
    ...(resolvedFeatures.inventory
      ? [{ label: "Inventario", href: `${basePath}/inventory`, icon: Boxes }]
      : []),
    ...(resolvedFeatures.floorManagement
      ? [{ label: "Personal", href: `${basePath}/staff`, icon: Users }]
      : []),
    { label: "Configuración", href: `${basePath}/settings`, icon: Settings },
    { label: "Mi cuenta", href: "/admin/account", icon: UserRound },
  ];

  const isActive = (item: (typeof navigation)[number]) =>
    item.exact ? pathname === item.href : pathname.startsWith(item.href);

  const navigate = (event: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (href === pathname) { setMobileOpen(false); return; }
    requestNavigation(() => { setMobileOpen(false); router.push(href); });
  };

  if (isMenusPage) {
    return <>{children}</>;
  }

  return (
    <div
      data-admin-panel
      style={{ "--admin-nav-width": "4rem" } as React.CSSProperties}
      className="min-h-screen bg-stone-50 text-stone-900"
    >
      {/* Sidebar Fija Siempre Contraída (w-16 / 64px) */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-16 select-none flex-col items-center border-r border-stone-200 bg-white text-stone-900 transition-transform duration-200 ease-out ${
          isFloorEditorPage || mobileOpen ? "translate-x-0" : "-translate-x-full"
        } md:translate-x-0`}
      >
        {/* Logo de la aplicación */}
        <div className="group relative flex h-12 w-full shrink-0 items-center justify-center border-b border-stone-200">
          <Link
            href={basePath}
            onClick={(event) => navigate(event, basePath)}
            className="flex h-10 w-10 items-center justify-center rounded-xl p-2 transition-all hover:scale-105 hover:bg-black/10 hover:border-zinc-300 active:scale-95"
            aria-label={brandTitle}
          >
            <Image src="/icon.svg" alt="Logo" width={22} height={22} priority />
          </Link>
          <div className="pointer-events-none absolute left-full ml-3.5 z-50 hidden flex-col rounded-lg bg-zinc-900 px-3 py-1.5 text-xs text-white shadow-xl whitespace-nowrap group-hover:flex">
            <span className="font-semibold text-zinc-100">{brandTitle}</span>
            <span className="text-[11px] text-zinc-400">{brandSubtitle}</span>
          </div>
        </div>

        {/* Enlaces de navegación */}
        <nav aria-label="Navegación principal" className="flex min-h-0 flex-1 flex-col items-center gap-2.5 py-4 w-full">
          {showMenuPickerLink && (
            <div className="group relative flex w-full items-center justify-center">
              <Link
                href="/admin/restaurants"
                onClick={(event) => navigate(event, "/admin/restaurants")}
                aria-label="Cambiar restaurante"
                aria-current={isMenusPage ? "page" : undefined}
                className={`relative flex h-10 w-10 items-center justify-center rounded-xl transition-all duration-150 ${
                  isMenusPage
                    ? "bg-stone-900 text-white"
                    : "text-stone-500 hover:bg-stone-100 hover:text-stone-950 active:scale-95"
                }`}
              >
                <LayoutGrid size={18} strokeWidth={isMenusPage ? 2.3 : 2} />
                {isMenusPage && (
                  <span className="absolute -left-3 top-1/2 -translate-y-1/2 h-5 w-1 rounded-r-full bg-stone-900" />
                )}
              </Link>
              <div className="pointer-events-none absolute left-full ml-3.5 z-50 hidden items-center rounded-lg bg-zinc-900 px-2.5 py-1 text-xs font-medium text-white shadow-xl whitespace-nowrap group-hover:flex">
                <span>Cambiar restaurante</span>
              </div>
            </div>
          )}

          {navigation.map((item) => {
            const active = isActive(item);
            const Icon = item.icon as LucideIcon;
            return (
              <div key={item.href} className="group relative flex w-full items-center justify-center">
                <Link
                  href={item.href}
                  onClick={(event) => navigate(event, item.href)}
                  aria-label={item.label}
                  aria-current={active ? "page" : undefined}
                  className={`relative flex h-10 w-10 items-center justify-center rounded-xl transition-all duration-150 ${
                    active
                      ? "bg-stone-900 text-white"
                      : "text-stone-500 hover:bg-stone-100 hover:text-stone-950 active:scale-95"
                  }`}
                >
                  <Icon size={18} strokeWidth={active ? 2.3 : 2} />
                  {active && (
                    <span className="absolute -left-3 top-1/2 -translate-y-1/2 h-5 w-1 rounded-r-full bg-stone-900" />
                  )}
                </Link>
                <div className="pointer-events-none absolute left-full ml-3.5 z-50 hidden items-center rounded-lg bg-zinc-900 px-2.5 py-1 text-xs font-medium text-white shadow-xl whitespace-nowrap group-hover:flex">
                  <span>{item.label}</span>
                </div>
              </div>
            );
          })}
        </nav>

        {/* Footer con Cerrar Sesión */}
        <div className="mt-auto flex w-full shrink-0 flex-col items-center border-t border-zinc-100 py-3">
          <div className="group relative flex w-full items-center justify-center">
            <LogoutButton compact onBeforeLogout={(proceed) => requestNavigation(() => { void proceed(); })} />
            <div className="pointer-events-none absolute left-full ml-3.5 z-50 hidden items-center rounded-lg bg-zinc-900 px-2.5 py-1 text-xs font-medium text-white shadow-xl whitespace-nowrap group-hover:flex">
              <span>Cerrar sesión</span>
            </div>
          </div>
        </div>
      </aside>

      {/* Overlay para móviles */}
      {mobileOpen && !isFloorEditorPage && (
        <button
          type="button"
          aria-label="Cerrar navegación"
          className="fixed inset-0 z-30 bg-zinc-950/40 backdrop-blur-xs md:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}
      {!isFloorEditorPage && (isKitchenPage || isMenuEditorPage || isLandingPage) && <button
        type="button"
        className="fixed right-3 top-2.5 z-30 rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-sm font-medium text-stone-700 transition hover:bg-stone-50 md:hidden"
        onClick={() => setMobileOpen(true)}
        aria-label="Abrir menú"
      >
        <Menu size={18} />
      </button>}

      {/* Contenido principal: vista completa para editor de carta, landing, salas o cocina */}
      {isFloorEditorPage ? (
        children
      ) : isKitchenPage || isMenuEditorPage || isLandingPage ? (
        <div className="min-h-screen bg-[#f8faf7] md:pl-16">{children}</div>
      ) : (
        <div className="md:pl-16">
          <header className="flex h-12 items-center justify-between gap-3 border-b border-stone-200 bg-white px-4 text-sm sm:px-8">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="truncate text-stone-500">{organizationName}</span>
              <span aria-hidden className="text-stone-300">/</span>
              <strong className="truncate font-semibold text-stone-900">{brandTitle}</strong>
            </div>
            <button
              type="button"
              className="rounded-lg border border-stone-200 bg-white p-1.5 text-stone-700 transition hover:bg-stone-50 md:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Abrir menú"
            >
              <Menu size={18} />
            </button>
          </header>
          <main className="mx-auto max-w-7xl px-4 py-6 sm:px-8 sm:py-8">{children}</main>
        </div>
      )}
    </div>
  );
}
