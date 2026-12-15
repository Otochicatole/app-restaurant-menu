import { formatDurationMinutes, type ServiceAccountView } from "@/modules/reservation-management/contracts";

export type FloorTableVisualState =
  | "available"
  | "reserved"
  | "open_empty"
  | "ordered_waiting"
  | "in_prep"
  | "ready"
  | "served"
  | "partial_payment"
  | "occupied"
  | "selected"
  | "unavailable";

export type FloorTableOccupiedState =
  | "open_empty"
  | "ordered_waiting"
  | "in_prep"
  | "ready"
  | "served"
  | "partial_payment";

export type TableStateVisual = {
  label: string;
  shortLabel: string;
  fill: string;
  stroke: string;
  ink: string;
  badgeClass: string;
  chipClass: string;
  dotClass: string;
  rowClass: string;
};

export const tableStateVisuals: Record<
  "available" | "reserved" | "occupied" | FloorTableOccupiedState,
  TableStateVisual
> = {
  available: {
    label: "Libre",
    shortLabel: "Libre",
    fill: "#f9fcfd",
    stroke: "#8da6b3",
    ink: "#173642",
    badgeClass: "border-[#cad9df] bg-[#f4fafb] text-[#155e75]",
    chipClass: "bg-[#eef4f6] text-[#155e75]",
    dotClass: "bg-[#8da6b3]",
    rowClass: "border-[var(--floor-border,#cad9df)] bg-white hover:border-[var(--floor-border-hover,#9fb8c3)] hover:bg-[var(--floor-hover,#e6f2f6)]",
  },
  reserved: {
    label: "Reservada",
    shortLabel: "Res.",
    fill: "#f6e4d8",
    stroke: "#b87654",
    ink: "#6b341c",
    badgeClass: "border-[#e7cab8] bg-[#f8ebe2] text-[#8c4b2e]",
    chipClass: "bg-[#f8ebe2] text-[#8c4b2e]",
    dotClass: "bg-[#b87654]",
    rowClass: "border-[#e7cab8] bg-[#fdf9f6] hover:border-[#cfa48b] hover:bg-[#f8ebe2]/80",
  },
  open_empty: {
    label: "Abierta",
    shortLabel: "Abierta",
    fill: "#e0f2fe",
    stroke: "#0284c7",
    ink: "#0c4a6e",
    badgeClass: "border-sky-300 bg-sky-100 text-sky-900",
    chipClass: "bg-sky-100 text-sky-900",
    dotClass: "bg-sky-500",
    rowClass: "border-sky-200 bg-sky-50/50 hover:border-sky-300 hover:bg-sky-100/60",
  },
  ordered_waiting: {
    label: "En espera",
    shortLabel: "Espera",
    fill: "#fef3c7",
    stroke: "#d97706",
    ink: "#78350f",
    badgeClass: "border-amber-300 bg-amber-100 text-amber-950",
    chipClass: "bg-amber-100 text-amber-950",
    dotClass: "bg-amber-500",
    rowClass: "border-amber-300 bg-amber-50/60 hover:border-amber-400 hover:bg-amber-100/70",
  },
  in_prep: {
    label: "Preparando",
    shortLabel: "Prep.",
    fill: "#fff7ed",
    stroke: "#ea580c",
    ink: "#9a3412",
    badgeClass: "border-orange-300 bg-orange-100 text-orange-950",
    chipClass: "bg-orange-100 text-orange-900",
    dotClass: "bg-orange-500 animate-pulse",
    rowClass: "border-orange-300 bg-orange-50/70 hover:border-orange-400 hover:bg-orange-100/70",
  },
  ready: {
    label: "Lista",
    shortLabel: "Lista",
    fill: "#bbf7d0",
    stroke: "#16a34a",
    ink: "#14532d",
    badgeClass: "border-emerald-400 bg-emerald-100 text-emerald-950",
    chipClass: "bg-emerald-100 text-emerald-900",
    dotClass: "bg-emerald-600 animate-pulse",
    rowClass: "border-emerald-400 bg-emerald-50/75 hover:border-emerald-500 hover:bg-emerald-100/75",
  },
  served: {
    label: "Servida",
    shortLabel: "Servida",
    fill: "#cbdcf5",
    stroke: "#2b4c8c",
    ink: "#172e5c",
    badgeClass: "border-[#9bb7e0] bg-[#dbe7f8] text-[#172e5c]",
    chipClass: "bg-[#dbe7f8] text-[#172e5c]",
    dotClass: "bg-[#2b4c8c]",
    rowClass: "border-[#b6cbe9] bg-[#edf3fc]/70 hover:border-[#8faed9] hover:bg-[#dbe7f8]/70",
  },
  partial_payment: {
    label: "Pago parcial",
    shortLabel: "Parcial",
    fill: "#ede9fe",
    stroke: "#7c3aed",
    ink: "#4c1d95",
    badgeClass: "border-violet-300 bg-violet-100 text-violet-950",
    chipClass: "bg-violet-100 text-violet-900",
    dotClass: "bg-violet-600",
    rowClass: "border-violet-300 bg-violet-50/60 hover:border-violet-400 hover:bg-violet-100/70",
  },
  occupied: {
    label: "Ocupada",
    shortLabel: "Ocup.",
    fill: "#dbeff5",
    stroke: "#0e7490",
    ink: "#173642",
    badgeClass: "border-[#9ec9d8] bg-[#dbeff5] text-[#0e4d63]",
    chipClass: "bg-[#dbeff5] text-[#0e4d63]",
    dotClass: "bg-[#0e7490]",
    rowClass: "border-[#9ec9d8] bg-[#eef7fa] hover:border-[#6bb1c7] hover:bg-[#dbeff5]",
  },
};

export function resolveTableVisualState(account: ServiceAccountView): FloorTableOccupiedState {
  if (account.readyQuantity > 0) return "ready";
  if (account.payments.length > 0) return "partial_payment";
  if (
    account.lines.some(
      (line) =>
        line.kitchenStatus === "IN_PREP" &&
        line.quantity - line.deliveredQuantity - line.cancelledQuantity > 0,
    )
  ) {
    return "in_prep";
  }
  if (account.pendingQuantity > 0) return "ordered_waiting";
  if (account.lines.some((line) => line.deliveredQuantity > 0)) return "served";
  return "open_empty";
}

export function isOccupiedTableState(state?: FloorTableVisualState | null): boolean {
  return (
    state === "occupied" ||
    state === "open_empty" ||
    state === "ordered_waiting" ||
    state === "in_prep" ||
    state === "ready" ||
    state === "served" ||
    state === "partial_payment"
  );
}

export function formatElapsedTime(openedAt: string, nowMs: number): string {
  const startMs = Date.parse(openedAt);
  if (!Number.isFinite(startMs) || !Number.isFinite(nowMs)) return "";
  const elapsedMinutes = Math.max(0, Math.floor((nowMs - startMs) / 60_000));
  return formatDurationMinutes(elapsedMinutes);
}

export const tableLegendItems = [
  { key: "available", ...tableStateVisuals.available },
  { key: "reserved", ...tableStateVisuals.reserved },
  { key: "open_empty", ...tableStateVisuals.open_empty },
  { key: "ordered_waiting", ...tableStateVisuals.ordered_waiting },
  { key: "in_prep", ...tableStateVisuals.in_prep },
  { key: "ready", ...tableStateVisuals.ready },
  { key: "served", ...tableStateVisuals.served },
  { key: "partial_payment", ...tableStateVisuals.partial_payment },
] as const;
