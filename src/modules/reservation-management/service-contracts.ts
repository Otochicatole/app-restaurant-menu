import { z } from "zod";
import type { StockStatus, StockWarningView } from "@/modules/inventory-management/contracts";

export const servicePaymentMethodSchema = z.enum(["CASH", "CARD", "TRANSFER_QR", "SPLIT"]);
export type ServicePaymentMethod = z.infer<typeof servicePaymentMethodSchema>;

export const cashExpensePaymentMethodSchema = z.enum(["CASH", "CARD", "TRANSFER_QR"]);
export type CashExpensePaymentMethod = z.infer<typeof cashExpensePaymentMethodSchema>;

export const cashExpenseCategorySchema = z.enum([
  "SUPPLIER_PAYMENT",
  "LAST_MINUTE",
  "DELIVERY",
  "MAINTENANCE",
  "ADVANCE",
  "OTHER",
]);
export type CashExpenseCategory = z.infer<typeof cashExpenseCategorySchema>;

export const cashExpenseCategoryLabels: Record<CashExpenseCategory, string> = {
  SUPPLIER_PAYMENT: "Pago a proveedor",
  LAST_MINUTE: "Gasto de último momento",
  DELIVERY: "Flete / Envío",
  MAINTENANCE: "Mantenimiento / Limpieza",
  ADVANCE: "Adelanto / Viáticos",
  OTHER: "Otro motivo",
};

export const kitchenStatusSchema = z.enum(["PENDING", "IN_PREP", "READY", "SERVED", "CANCELLED"]);
export type KitchenStatus = z.infer<typeof kitchenStatusSchema>;

export const kitchenStatusLabels: Record<KitchenStatus, string> = {
  PENDING: "Por preparar",
  IN_PREP: "Preparando",
  READY: "Listo para retirar",
  SERVED: "Entregado",
  CANCELLED: "Anulado",
};

export const kitchenStationSchema = z.enum(["KITCHEN", "BAR"]);
export type KitchenStation = z.infer<typeof kitchenStationSchema>;

export const staffRoleSchema = z.enum(["WAITER", "KITCHEN", "BAR", "CASHIER", "HOST", "MANAGER", "OTHER"]);
export type StaffRole = z.infer<typeof staffRoleSchema>;

export const staffRoleLabels: Record<StaffRole, string> = {
  WAITER: "Camarero/a",
  KITCHEN: "Cocina",
  BAR: "Barra",
  CASHIER: "Caja",
  HOST: "Recepción",
  MANAGER: "Encargado/a",
  OTHER: "General",
};

const id = z.string().min(1).max(128);
const revision = z.number().int().nonnegative();
const name = z.string().trim().min(1).max(120);
const unitPriceCents = z.number().int().min(1).max(2_147_483_647);
const nonNegativeCents = z.number().int().min(0).max(2_147_483_647);
const date = z.iso.date();

const orderItemSourceMessage = "Elegí un producto o ingresá nombre y precio.";
const serviceOrderItemFields = {
  quantity: z.number().int().min(1).max(99),
  productId: id.optional(),
  name: name.optional(),
  unitPriceCents: unitPriceCents.optional(),
  notes: z.string().trim().max(200).optional(),
  station: kitchenStationSchema.optional(),
};
const hasValidOrderItemSource = (item: { productId?: string; name?: string; unitPriceCents?: number }) =>
  item.productId !== undefined
    ? item.name === undefined && item.unitPriceCents === undefined
    : item.name !== undefined && item.unitPriceCents !== undefined;

export const serviceOrderItemSchema = z.object(serviceOrderItemFields).refine(hasValidOrderItemSource, orderItemSourceMessage);
export type ServiceOrderItemInput = z.infer<typeof serviceOrderItemSchema>;

export const serviceSplitModeSchema = z.enum(["FULL", "BY_ITEMS", "BY_PEOPLE", "CUSTOM_AMOUNT"]);
export type ServiceSplitMode = z.infer<typeof serviceSplitModeSchema>;

export const servicePaymentItemSchema = z.object({
  lineId: id,
  quantity: z.number().int().min(1).max(99),
});
export type ServicePaymentItemInput = z.infer<typeof servicePaymentItemSchema>;

export const serviceAuditSeveritySchema = z.enum(["INFO", "WARNING"]);
export type ServiceAuditSeverity = z.infer<typeof serviceAuditSeveritySchema>;

export const serviceAuditActionSchema = z.enum([
  "ACCOUNT_OPENED",
  "WAITER_ASSIGNED",
  "WAITER_CHANGED",
  "ORDER_CONFIRMED",
  "LINE_ADDED",
  "MANUAL_ITEM_CREATED",
  "DRAFT_ITEM_REMOVED",
  "ITEM_DELIVERED",
  "ALL_ITEMS_DELIVERED",
  "DELIVERY_REVERTED",
  "ITEM_CANCELLED",
  "CANCELLATION_REVERTED",
  "ROUND_MARCHED",
  "KITCHEN_STATUS_CHANGED",
  "DISCOUNT_APPLIED",
  "PARTIAL_PAYMENT_RECORDED",
  "ACCOUNT_CHECKED_OUT",
  "ACCOUNT_CLOSED_EMPTY",
]);
export type ServiceAuditAction = z.infer<typeof serviceAuditActionSchema>;

export const serviceDraftRemovalReasonSchema = z.enum(["REMOVED", "DECREMENTED", "CLEARED"]);
export type ServiceDraftRemovalReason = z.infer<typeof serviceDraftRemovalReasonSchema>;

export const serviceDraftRemovalSchema = z.object({
  productId: id.optional(),
  name,
  unitPriceCents,
  quantity: z.number().int().min(1).max(99),
  reason: serviceDraftRemovalReasonSchema,
});
export type ServiceDraftRemovalInput = z.infer<typeof serviceDraftRemovalSchema>;

export const serviceCommandSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("open"), allocationId: id, tableId: id, expectedAllocationVersion: revision, waiterId: id, partySize: z.number().int().min(1).max(100).optional() }),
  z.object({
    action: z.literal("open-table"),
    roomId: id,
    tableId: id,
    partySize: z.number().int().min(1).max(100),
    waiterId: id,
    customerName: z.string().trim().max(100).optional(),
    notes: z.string().trim().max(500).optional(),
    durationMinutes: z.number().int().min(15).max(720).optional(),
  }),
  z.object({ action: z.literal("assign-waiter"), accountId: id, expectedVersion: revision, waiterId: id }),
  z.object({ action: z.literal("close-empty"), allocationId: id, tableId: id, expectedAllocationVersion: revision }),
  z.object({
    action: z.literal("add-line"),
    accountId: id,
    expectedVersion: revision,
    ...serviceOrderItemFields,
  }).refine(hasValidOrderItemSource, orderItemSourceMessage),
  z.object({
    action: z.literal("confirm-order"),
    accountId: id,
    expectedVersion: revision,
    items: z.array(serviceOrderItemSchema).min(1).max(50),
    draftRemovals: z.array(serviceDraftRemovalSchema).max(50).optional(),
  }),
  z.object({
    action: z.literal("update-line"),
    accountId: id,
    expectedVersion: revision,
    lineId: id,
    deliveredQuantity: z.number().int().min(0).max(99),
    cancelledQuantity: z.number().int().min(0).max(99),
  }),
  z.object({
    action: z.literal("deliver-all"),
    accountId: id,
    expectedVersion: revision,
    round: z.number().int().min(1).max(999).optional(),
  }),
  z.object({
    action: z.literal("march-round"),
    accountId: id,
    expectedVersion: revision,
    round: z.number().int().min(1).max(999).optional(),
  }),
  z.object({
    action: z.literal("update-kitchen-status"),
    lineId: id,
    status: kitchenStatusSchema,
  }),
  z.object({
    action: z.literal("update-kitchen-status-batch"),
    lineIds: z.array(id).min(1).max(100),
    status: kitchenStatusSchema,
  }),
  z.object({
    action: z.literal("pay-partial"),
    accountId: id,
    expectedVersion: revision,
    splitMode: serviceSplitModeSchema,
    payerLabel: z.string().trim().max(80).optional(),
    paymentMethod: servicePaymentMethodSchema,
    items: z.array(servicePaymentItemSchema).min(1).max(100).optional(),
    amountCents: unitPriceCents.optional(),
    tipCents: nonNegativeCents.optional(),
    discountCents: nonNegativeCents.optional(),
    discountReason: z.string().trim().max(100).optional(),
    cashCents: nonNegativeCents.optional(),
    cardCents: nonNegativeCents.optional(),
    transferCents: nonNegativeCents.optional(),
    draftRemovals: z.array(serviceDraftRemovalSchema).max(50).optional(),
  }),
  z.object({
    action: z.literal("checkout"),
    accountId: id,
    expectedVersion: revision,
    paymentMethod: servicePaymentMethodSchema.optional(),
    tipCents: nonNegativeCents.optional(),
    discountCents: nonNegativeCents.optional(),
    discountReason: z.string().trim().max(100).optional(),
    cashCents: nonNegativeCents.optional(),
    cardCents: nonNegativeCents.optional(),
    transferCents: nonNegativeCents.optional(),
    draftRemovals: z.array(serviceDraftRemovalSchema).max(50).optional(),
  }),
  z.object({
    action: z.literal("save-product"),
    id: id.optional(),
    name,
    unitPriceCents,
    station: kitchenStationSchema.optional(),
    recipeId: id.nullable().optional(),
    inventoryItemId: id.nullable().optional(),
  }).refine((cmd) => !(cmd.recipeId && cmd.inventoryItemId), "Elegí una receta o un insumo de inventario, no ambos."),
  z.object({ action: z.literal("archive-product"), id }),
  z.object({
    action: z.literal("approve-catalog-proposal"),
    proposalId: id,
    name,
    unitPriceCents,
    station: kitchenStationSchema,
  }),
  z.object({
    action: z.literal("reject-catalog-proposal"),
    proposalId: id,
    reason: z.string().trim().max(300).optional(),
  }),
  z.object({
    action: z.literal("save-staff"),
    id: id.optional(),
    name: z.string().trim().min(1).max(100),
    role: staffRoleSchema,
    phone: z.string().trim().max(40).default(""),
    notes: z.string().trim().max(200).default(""),
    active: z.boolean().default(true),
  }),
  z.object({ action: z.literal("set-staff-active"), id, active: z.boolean() }),
  z.object({ action: z.literal("close-day"), date }),
  z.object({ action: z.literal("reopen-day"), date, reason: z.string().trim().min(1).max(500) }),
  z.object({
    action: z.literal("record-cash-expense"),
    date,
    category: cashExpenseCategorySchema,
    paymentMethod: cashExpensePaymentMethodSchema.default("CASH"),
    amountCents: unitPriceCents,
    notes: z.string().trim().min(1, "Ingresá una observación o detalle del gasto.").max(400),
    supplierName: z.string().trim().max(120).default(""),
  }),
  z.object({ action: z.literal("delete-cash-expense"), id }),
]);

export const serviceCashRangeSchema = z.object({ from: date, to: date })
  .refine(({ from, to }) => from <= to, "El inicio del período debe ser anterior o igual al fin.");

export type ServiceCommand = z.infer<typeof serviceCommandSchema>;
export type ServiceProductView = {
  id: string;
  name: string;
  unitPriceCents: number;
  station: KitchenStation;
  active: boolean;
  recipeId?: string | null;
  inventoryItemId?: string | null;
  sourceKind?: "MANUAL" | "RECIPE" | "INVENTORY_ITEM";
  sourceCode?: string | null;
  sourceName?: string | null;
  unitCostCents?: number | null;
  stockStatus?: StockStatus | null;
  availableUnits?: number | null;
};

export type StaffMemberView = {
  id: string;
  name: string;
  role: StaffRole;
  phone: string;
  notes: string;
  active: boolean;
  createdAt: string;
};

export type ServiceOrderLineView = {
  id: string;
  name: string;
  unitPriceCents: number;
  quantity: number;
  deliveredQuantity: number;
  cancelledQuantity: number;
  paidQuantity: number;
  notes: string;
  kitchenStatus: KitchenStatus;
  round: number;
  station: KitchenStation;
  createdAt: string;
};

export type ServiceAccountPaymentItemView = {
  lineId: string;
  name: string;
  quantity: number;
  unitPriceCents: number;
};

export type ServiceAccountPaymentView = {
  id: string;
  sequence: number;
  receiptNumber: string;
  splitMode: ServiceSplitMode;
  payerLabel: string;
  businessDate: string;
  paymentMethod: ServicePaymentMethod;
  subtotalCents: number;
  discountCents: number;
  discountReason: string | null;
  tipCents: number;
  totalCents: number;
  cashCents: number;
  cardCents: number;
  transferCents: number;
  items: ServiceAccountPaymentItemView[];
  paidBy: string;
  paidAt: string;
};

export type ServiceAccountView = {
  id: string;
  allocationId: string;
  reservationId: string;
  roomId: string;
  roomName: string;
  reservationCode: string;
  reservationSource?: string;
  customerName: string;
  partySize: number;
  assignedWaiterId: string | null;
  assignedWaiterName: string | null;
  version: number;
  openedAt: string;
  closedAt: string | null;
  businessDate: string | null;
  paymentMethod: ServicePaymentMethod | null;
  totalCents: number | null;
  receiptNumber: string | null;
  tipCents: number;
  discountCents: number;
  discountReason: string | null;
  cashCents: number;
  cardCents: number;
  transferCents: number;
  tableIds: string[];
  tableLabels: string[];
  lines: ServiceOrderLineView[];
  orderedCents: number;
  deliveredCents: number;
  paidSubtotalCents: number;
  remainingCents: number;
  pendingQuantity: number;
  readyQuantity: number;
  payments: ServiceAccountPaymentView[];
  auditLogs: ServiceAccountAuditLogView[];
  hasAuditAlerts: boolean;
  auditAlertCount: number;
  cancellationCount: number;
  stockWarnings?: StockWarningView[];
};

export type ServiceAccountAuditLogView = {
  id: string;
  sequence: number;
  action: ServiceAuditAction;
  severity: ServiceAuditSeverity;
  summary: string;
  details: Record<string, string | number | boolean | null> | null;
  amountDeltaCents: number | null;
  waiterName: string | null;
  actorId: string;
  actorLabel: string;
  createdAt: string;
};

export type ServiceCashTotals = {
  cashCents: number;
  cardCents: number;
  transferCents: number;
  tipCents: number;
  discountCents: number;
  receiptCount: number;
  totalCents: number;
  expensesCents?: number;
  cashExpensesCents?: number;
  cardExpensesCents?: number;
  transferExpensesCents?: number;
  netTotalCents?: number;
  netCashCents?: number;
};

export type ServiceCashExpenseView = {
  id: string;
  restaurantId: string;
  businessDate: string;
  category: CashExpenseCategory;
  paymentMethod: CashExpensePaymentMethod;
  amountCents: number;
  notes: string;
  supplierName: string;
  actorId: string;
  createdAt: string;
};

export type ServiceCashEventView = {
  id: string;
  restaurantId: string;
  businessDate: string;
  revision: number;
  kind: "CLOSE" | "REOPEN";
  actorId: string;
  reason: string | null;
  createdAt: string;
  cashCents: number;
  cardCents: number;
  transferCents: number;
  receiptCount: number;
};

export type ServiceUnservedGroup = {
  allocationId: string;
  expectedAllocationVersion: number;
  tableId: string;
  tableLabels: string[];
  reservationCode: string;
  customerName: string;
  roomName: string;
};

export type ServiceSnapshot = {
  accounts: ServiceAccountView[];
  products: ServiceProductView[];
  waiters: StaffMemberView[];
  cashClosed: boolean;
  unserved: ServiceUnservedGroup[];
};

export type KitchenTicketLine = {
  id: string;
  name: string;
  quantity: number;
  deliveredQuantity: number;
  cancelledQuantity: number;
  notes: string;
  kitchenStatus: KitchenStatus;
  station: KitchenStation;
  createdAt: string;
};

export type KitchenTicketView = {
  id: string; // accountId + "-" + round
  accountId: string;
  round: number;
  roomName: string;
  tableLabels: string[];
  customerName: string;
  reservationCode: string;
  waiterName?: string | null;
  openedAt: string;
  createdAt: string;
  allReady: boolean;
  kitchenReady?: boolean;
  barReady?: boolean;
  hasKitchenItems?: boolean;
  hasBarItems?: boolean;
  lines: KitchenTicketLine[];
};

export type KitchenSnapshot = {
  restaurantName: string;
  timeZone: string;
  tickets: KitchenTicketView[];
};

export type ServiceCashReport = {
  today: string;
  from: string;
  to: string;
  receipts: ServiceAccountView[];
  expenses?: ServiceCashExpenseView[];
  totals: ServiceCashTotals;
  days: ServiceCashEventView[];
};

export type SalesReportKpis = {
  grossSalesCents: number;
  discountCents: number;
  tipCents: number;
  totalCollectedCents: number;
  expensesCents: number;
  netResultCents: number;
  receiptCount: number;
  totalGuests: number;
  averageTicketCents: number;
  averagePerGuestCents: number;
  averageStayMinutes: number | null;
  staySampleCount: number;
  cancelledLinesCount: number;
  cancelledAmountCents: number;
};

export type SalesReportDailyPoint = {
  date: string;
  totalCents: number;
  expensesCents: number;
  netCents: number;
  receiptCount: number;
  guests: number;
};

export type SalesReportHourlyPoint = {
  hour: number;
  label: string;
  totalCents: number;
  receiptCount: number;
};

export type SalesReportPaymentBreakdown = {
  cashCents: number;
  cardCents: number;
  transferCents: number;
  cashCount: number;
  cardCount: number;
  transferCount: number;
  splitCount: number;
};

export type SalesReportStationBreakdown = {
  kitchenUnits: number;
  kitchenCents: number;
  barUnits: number;
  barCents: number;
};

export type SalesReportProductRow = {
  name: string;
  station: KitchenStation;
  quantitySold: number;
  revenueCents: number;
  sharePercent: number;
};

export type SalesReportWaiterRow = {
  waiterName: string;
  receiptCount: number;
  totalCents: number;
  tipCents: number;
  averageTicketCents: number;
  averageStayMinutes: number | null;
};

export type SalesReportRoomRow = {
  roomName: string;
  receiptCount: number;
  totalCents: number;
  guests: number;
  averageStayMinutes: number | null;
};

export type SalesReportView = {
  today: string;
  from: string;
  to: string;
  timeZone: string;
  restaurantName: string;
  kpis: SalesReportKpis;
  paymentBreakdown: SalesReportPaymentBreakdown;
  stationBreakdown: SalesReportStationBreakdown;
  dailySeries: SalesReportDailyPoint[];
  hourlyDistribution: SalesReportHourlyPoint[];
  topProducts: SalesReportProductRow[];
  byWaiter: SalesReportWaiterRow[];
  byRoom: SalesReportRoomRow[];
};

export function isWalkInReservation(account: { reservationSource?: string | null; reservationCode: string }): boolean {
  return account.reservationSource === "WALK_IN" || account.reservationCode.startsWith("SALA-");
}

export function formatVisibleReceiptNumber(receiptNumber: string | null | undefined): string | null {
  if (!receiptNumber) return null;
  const trimmed = receiptNumber.trim();
  if (!trimmed || trimmed.startsWith("C-")) return null;
  return trimmed;
}

export function computeStayMinutes(openedAt: string, closedAt: string | null | undefined): number | null {
  if (!closedAt) return null;
  const start = Date.parse(openedAt);
  const end = Date.parse(closedAt);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return null;
  return Math.round((end - start) / 60_000);
}

export function formatDurationMinutes(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  if (safe < 1) return "<1m";
  if (safe < 60) return `${safe}m`;
  const hours = Math.floor(safe / 60);
  const minutes = safe % 60;
  return minutes === 0 ? `${hours}h` : `${hours}h ${String(minutes).padStart(2, "0")}m`;
}

export function formatStayDuration(openedAt: string, closedAt: string | null | undefined): string | null {
  const minutes = computeStayMinutes(openedAt, closedAt);
  return minutes === null ? null : formatDurationMinutes(minutes);
}

export type ServiceCommandResult =
  | ServiceAccountView
  | ServiceProductView
  | ServiceCashEventView
  | ServiceCashExpenseView
  | StaffMemberView
  | { updated: boolean };
