import { adminButtonClass } from "@/ui/admin/AdminPrimitives";

export const floorPrimaryButtonClass = `${adminButtonClass} bg-[var(--floor-action,#0f172a)] text-white shadow-xs hover:bg-[var(--floor-action-hover,#1e293b)] active:scale-[0.99] focus:ring-[var(--floor-focus,#0284c7)]/25`;
export const floorSecondaryButtonClass = `${adminButtonClass} border border-[var(--floor-border,#e2e8f0)] bg-white text-[var(--floor-ink,#0f172a)] hover:border-[var(--floor-border-hover,#cbd5e1)] hover:bg-[var(--floor-hover,#f1f5f9)] active:scale-[0.99] focus:ring-[var(--floor-focus,#0284c7)]/25`;
export const floorWindowBodyClass = "min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-3 text-[var(--floor-ink,#0f172a)]";
export const floorWindowFooterClass = "shrink-0 border-t border-[var(--floor-border,#e2e8f0)] bg-white px-4 py-3";
