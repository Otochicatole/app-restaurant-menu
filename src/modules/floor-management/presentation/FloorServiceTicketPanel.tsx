"use client";

import { Check, CheckCheck, Clock3, Printer, Utensils } from "lucide-react";
import {
  kitchenStatusLabels,
  type KitchenStatus,
  type ServiceAccountPaymentView,
  type ServiceAccountView,
  type ServiceOrderLineView,
} from "@/modules/reservation-management/contracts";
import {
  amount,
  paymentLabels,
  quantityLabel,
  splitModeLabels,
} from "./floor-service-format";
import { floorPrimaryButtonClass, floorSecondaryButtonClass } from "./floor-ui";

const tableActionButtonClass = "inline-flex h-7 shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-md border border-[var(--floor-border,#cad9df)] bg-white px-2 text-[11px] font-medium text-[var(--floor-ink,#173642)] transition-colors hover:border-[var(--floor-border-hover,#9fb8c3)] hover:bg-[var(--floor-hover,#e6f2f6)] focus-visible:outline-2 focus-visible:outline-[var(--floor-focus,#0e7490)] disabled:cursor-not-allowed disabled:opacity-45";

type PedidoGroup = {
  round: number;
  lines: ServiceOrderLineView[];
  pendingUnits: number;
  activeUnits: number;
  subtotalCents: number;
  hasPendingKitchen: boolean;
  hasReady: boolean;
  hasInPrep: boolean;
};

function groupLinesByPedido(lines: readonly ServiceOrderLineView[]): PedidoGroup[] {
  const byRound = new Map<number, ServiceOrderLineView[]>();
  for (const line of lines) {
    const round = line.round ?? 1;
    const bucket = byRound.get(round);
    if (bucket) bucket.push(line);
    else byRound.set(round, [line]);
  }
  return Array.from(byRound.entries())
    .sort(([a], [b]) => b - a)
    .map(([round, groupLines]) => {
      let pendingUnits = 0;
      let activeUnits = 0;
      let subtotalCents = 0;
      let hasPendingKitchen = false;
      let hasReady = false;
      let hasInPrep = false;
      for (const line of groupLines) {
        const linePending = Math.max(0, line.quantity - line.deliveredQuantity - line.cancelledQuantity);
        const lineActive = Math.max(0, line.quantity - line.cancelledQuantity);
        pendingUnits += linePending;
        activeUnits += lineActive;
        subtotalCents += line.unitPriceCents * lineActive;
        if (linePending > 0) {
          if (line.kitchenStatus === "PENDING") hasPendingKitchen = true;
          else if (line.kitchenStatus === "READY") hasReady = true;
          else if (line.kitchenStatus === "IN_PREP") hasInPrep = true;
        }
      }
      return { round, lines: groupLines, pendingUnits, activeUnits, subtotalCents, hasPendingKitchen, hasReady, hasInPrep };
    });
}

function pedidoStatusBadge(group: PedidoGroup) {
  if (group.pendingUnits === 0 && group.activeUnits === 0) {
    return { label: "Anulado", className: "bg-zinc-100 text-zinc-600" };
  }
  if (group.pendingUnits === 0) {
    return { label: "Entregado", className: "border border-emerald-200 bg-emerald-50 text-emerald-800" };
  }
  if (group.hasReady) {
    return { label: kitchenStatusLabels.READY, className: "bg-emerald-100 text-emerald-900 font-semibold" };
  }
  if (group.hasInPrep) {
    return { label: kitchenStatusLabels.IN_PREP, className: "bg-amber-100 text-amber-900" };
  }
  return { label: "Enviado a cocina", className: "bg-slate-100 text-slate-700" };
}

const lineStatusBadgeClass: Record<KitchenStatus, string> = {
  PENDING: "bg-zinc-100 text-zinc-700",
  IN_PREP: "bg-amber-100 text-amber-900",
  READY: "bg-emerald-100 text-emerald-900 font-semibold",
  SERVED: "bg-emerald-50 text-emerald-800",
  CANCELLED: "bg-red-50 text-red-700",
};

export type FloorServiceTicketPanelProps = {
  account: ServiceAccountView;
  draftItemsCount: number;
  historical: boolean;
  locked: boolean;
  cashClosed: boolean;
  canCheckout: boolean;
  canPartialPay: boolean;
  lastPartialPayment: ServiceAccountPaymentView | null;
  onUpdateLine: (line: ServiceOrderLineView, field: "deliveredQuantity" | "cancelledQuantity", delta: number) => void;
  onMarchRound: (round?: number) => void;
  onDeliverRound: (round: number) => void;
  onDeliverAll: () => void;
  onPrintPartial: (payment: ServiceAccountPaymentView) => void;
  onOpenCheckout: (tab: "FULL" | "BY_ITEMS" | "BY_PEOPLE") => void;
};

export function FloorServiceTicketPanel({
  account,
  draftItemsCount,
  historical,
  locked,
  cashClosed,
  canCheckout,
  canPartialPay,
  lastPartialPayment,
  onUpdateLine,
  onMarchRound,
  onDeliverRound,
  onDeliverAll,
  onPrintPartial,
  onOpenCheckout,
}: FloorServiceTicketPanelProps) {
  const pedidoGroups = groupLinesByPedido(account.lines);
  const pendingGroupsCount = pedidoGroups.filter((group) => group.pendingUnits > 0).length;
  const hasAnyPendingKitchen = pedidoGroups.some((group) => group.hasPendingKitchen);

  return (
    <section
      aria-label="Comanda confirmada y cobro"
      className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-[var(--floor-border,#cad9df)] bg-white"
    >
      <dl
        aria-live="polite"
        className={`grid shrink-0 gap-3 border-b border-[var(--floor-border,#cad9df)] bg-[var(--floor-hover,#e6f2f6)]/70 px-4 py-3 text-xs ${
          account.payments.length > 0 ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-2"
        }`}
      >
        <div>
          <dt className="text-[var(--floor-muted,#4b6470)]">Consumo registrado</dt>
          <dd className="mt-0.5 text-base font-bold text-[var(--floor-ink,#173642)] tabular-nums">
            {amount(account.orderedCents)}
          </dd>
        </div>
        <div>
          <dt className="text-[var(--floor-muted,#4b6470)]">Total entregado</dt>
          <dd className="mt-0.5 text-base font-bold text-[var(--floor-ink,#173642)] tabular-nums">
            {amount(account.deliveredCents)}
          </dd>
        </div>
        {account.payments.length > 0 && (
          <>
            <div>
              <dt className="text-[var(--floor-muted,#4b6470)]">Ya cobrado</dt>
              <dd className="mt-0.5 text-base font-bold text-emerald-800 tabular-nums">
                {amount(account.paidSubtotalCents)}
              </dd>
            </div>
            <div>
              <dt className="text-[var(--floor-muted,#4b6470)]">Saldo pendiente</dt>
              <dd className="mt-0.5 text-base font-bold text-amber-900 tabular-nums">
                {amount(account.remainingCents)}
              </dd>
            </div>
          </>
        )}
      </dl>

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-4">
        {lastPartialPayment && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-xs text-emerald-950"
          >
            <span>
              Pago parcial <strong>{lastPartialPayment.receiptNumber}</strong> ({lastPartialPayment.payerLabel}) registrado por{" "}
              <strong>{amount(lastPartialPayment.totalCents)}</strong>.
            </span>
            <button type="button" onClick={() => onPrintPartial(lastPartialPayment)} className={tableActionButtonClass}>
              <Printer size={12} aria-hidden="true" />Imprimir recibo parcial
            </button>
          </div>
        )}

        {cashClosed && !historical && (
          <p className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs font-medium text-amber-950">
            La caja del día está cerrada. Un administrador debe reabrirla para cerrar esta cuenta.
          </p>
        )}

        <section aria-label="Pedidos" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h4 className="text-sm font-bold text-[var(--floor-ink,#173642)]">Pedidos confirmados</h4>
              <span className="inline-flex items-center gap-1 rounded-md bg-[var(--floor-canvas,#eef4f6)] px-2 py-0.5 text-xs font-medium text-[var(--floor-muted,#4b6470)]">
                <Clock3 size={12} aria-hidden="true" />
                {account.pendingQuantity === 0 && account.lines.length > 0
                  ? "Todo entregado"
                  : quantityLabel(account.pendingQuantity, "pendiente")}
              </span>
            </div>
            {account.pendingQuantity > 0 && !historical && (
              <div className="flex flex-wrap gap-2">
                {pendingGroupsCount > 1 && hasAnyPendingKitchen && (
                  <button
                    type="button"
                    className={`${floorSecondaryButtonClass} min-h-9 px-3 text-xs font-medium`}
                    disabled={locked}
                    onClick={() => onMarchRound()}
                    title="Los pedidos ya están enviados. Usalo para avisar a cocina y barra que empiecen ahora."
                  >
                    <Utensils size={13} aria-hidden="true" />Empezar pendientes
                  </button>
                )}
                {pendingGroupsCount > 1 && (
                  <button
                    type="button"
                    className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-3 text-xs font-semibold text-white transition-colors hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-45"
                    disabled={locked}
                    onClick={onDeliverAll}
                    title="Entregar todos los pedidos pendientes"
                  >
                    <CheckCheck size={13} aria-hidden="true" />Entregar todo
                  </button>
                )}
              </div>
            )}
          </div>

          {!pedidoGroups.length ? (
            <p className="rounded-xl border border-dashed border-[var(--floor-border,#cad9df)] p-4 text-xs text-[var(--floor-muted,#4b6470)]">
              Todavía no hay pedidos confirmados en esta mesa.
            </p>
          ) : (
            <div className="space-y-2.5">
              {pedidoGroups.map((group) => {
                const statusBadge = pedidoStatusBadge(group);
                const hasPending = group.pendingUnits > 0;
                return (
                  <article
                    key={group.round}
                    aria-label={`Pedido ${group.round}`}
                    className={`overflow-hidden rounded-xl border bg-white ${
                      hasPending
                        ? "border-[var(--floor-action,#155e75)]/35 shadow-2xs"
                        : "border-[var(--floor-border,#cad9df)]"
                    }`}
                  >
                    <header
                      className={`flex flex-wrap items-center justify-between gap-2 border-b border-[var(--floor-border,#cad9df)] px-3 py-2.5 ${
                        hasPending ? "bg-[#f4f9fb]" : "bg-[#fafcfd]"
                      }`}
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <h5 className="text-xs font-bold text-[var(--floor-ink,#173642)] tabular-nums">
                          Pedido #{group.round}
                        </h5>
                        <span className={`inline-block rounded px-1.5 py-0.5 text-[11px] whitespace-nowrap ${statusBadge.className}`}>
                          {statusBadge.label}
                        </span>
                        <span className="text-[11px] text-[var(--floor-muted,#4b6470)] tabular-nums">
                          {group.lines.length} {group.lines.length === 1 ? "ítem" : "ítems"} · {amount(group.subtotalCents)}
                        </span>
                      </div>

                      {!historical && hasPending && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          {group.hasPendingKitchen && (
                            <button
                              type="button"
                              className={tableActionButtonClass}
                              disabled={locked}
                              aria-label={`Avisar inicio del Pedido ${group.round}`}
                              title="El pedido ya está en cocina/barra. Tocá acá para avisarles que lo empiecen ahora."
                              onClick={() => onMarchRound(group.round)}
                            >
                              <Utensils size={11} aria-hidden="true" />Avisar: empezar
                            </button>
                          )}
                          <button
                            type="button"
                            className="inline-flex h-7 shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-md bg-emerald-700 px-2.5 text-[11px] font-semibold text-white transition-colors hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-[var(--floor-focus,#0e7490)] disabled:cursor-not-allowed disabled:opacity-45"
                            disabled={locked}
                            aria-label={`Entregar Pedido ${group.round}`}
                            onClick={() => onDeliverRound(group.round)}
                          >
                            <CheckCheck size={13} aria-hidden="true" />Entregar pedido
                          </button>
                        </div>
                      )}
                    </header>

                    <ul className="divide-y divide-[var(--floor-border,#cad9df)]/55 px-3">
                      {group.lines.map((line) => {
                        const pending = Math.max(0, line.quantity - line.deliveredQuantity - line.cancelledQuantity);
                        const fullyCancelled = line.cancelledQuantity >= line.quantity;
                        const canAdjust = !historical && (pending > 0 || line.deliveredQuantity > 0 || line.cancelledQuantity > 0);
                        const isLineReady = !historical && line.kitchenStatus === "READY" && pending > 0;
                        const effectiveStatus: KitchenStatus = fullyCancelled
                          ? "CANCELLED"
                          : pending === 0
                            ? "SERVED"
                            : (line.kitchenStatus ?? "PENDING");
                        return (
                          <li
                            key={line.id}
                            className={`flex items-start justify-between gap-3 py-2 text-xs ${
                              isLineReady ? "-mx-2 rounded-lg bg-emerald-50/70 px-2" : ""
                            }`}
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-semibold text-[var(--floor-ink,#173642)] tabular-nums">
                                  {line.quantity}×
                                </span>
                                <span className={fullyCancelled ? "text-zinc-400 line-through" : "font-medium text-[var(--floor-ink,#173642)]"}>
                                  {line.name}
                                </span>
                                <span className="rounded bg-[var(--floor-canvas,#eef4f6)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--floor-muted,#4b6470)]">
                                  {line.station === "BAR" ? "Barra" : "Cocina"}
                                </span>
                                <span className={`rounded px-1.5 py-0.5 text-[10px] ${lineStatusBadgeClass[effectiveStatus]}`}>
                                  {kitchenStatusLabels[effectiveStatus]}
                                </span>
                              </div>
                              {line.notes && (
                                <p className="mt-0.5 text-[11px] italic text-[var(--floor-muted,#4b6470)]">
                                  Nota: {line.notes}
                                </p>
                              )}
                              {((pending > 0 && line.deliveredQuantity > 0) || line.paidQuantity > 0 || line.cancelledQuantity > 0) && (
                                <p className="mt-0.5 text-[11px] text-[var(--floor-muted,#4b6470)] tabular-nums">
                                  {pending > 0 && line.deliveredQuantity > 0 ? `${pending} pend. · ${line.deliveredQuantity} ent.` : ""}
                                  {line.paidQuantity > 0 ? `${pending > 0 && line.deliveredQuantity > 0 ? " · " : ""}${line.paidQuantity} cob.` : ""}
                                  {line.cancelledQuantity > 0 ? `${(pending > 0 && line.deliveredQuantity > 0) || line.paidQuantity > 0 ? " · " : ""}${line.cancelledQuantity} anul.` : ""}
                                </p>
                              )}
                            </div>

                            <div className="flex shrink-0 flex-col items-end gap-1">
                              <div className="flex items-center gap-1.5">
                                {isLineReady && (
                                  <button
                                    type="button"
                                    disabled={locked}
                                    aria-label={`Entregar ${line.name}`}
                                    title="Marcar entregado en mesa"
                                    onClick={() => onUpdateLine(line, "deliveredQuantity", pending)}
                                    className="inline-flex h-6 shrink-0 items-center gap-1 rounded-md bg-emerald-700 px-2 text-[11px] font-semibold text-white transition-colors hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-45"
                                  >
                                    <CheckCheck size={11} aria-hidden="true" />
                                    Entregar
                                  </button>
                                )}
                                <span className="font-semibold text-[var(--floor-ink,#173642)] tabular-nums">
                                  {amount(line.unitPriceCents * (line.quantity - line.cancelledQuantity))}
                                </span>
                              </div>
                              {canAdjust && (
                                <details className="text-right">
                                  <summary
                                    aria-label={`Ajustar ${line.name}`}
                                    className="inline-flex cursor-pointer list-none items-center rounded px-1 py-0.5 text-[11px] font-medium text-[var(--floor-muted,#4b6470)] hover:bg-[var(--floor-hover,#e6f2f6)] hover:text-[var(--floor-ink,#173642)]"
                                  >
                                    Ajustar
                                  </summary>
                                  <div className="mt-1 flex flex-wrap justify-end gap-1">
                                    {pending > 0 && (
                                      <>
                                        <button
                                          type="button"
                                          className={tableActionButtonClass}
                                          disabled={locked}
                                          aria-label={`Entregar uno de ${line.name}`}
                                          onClick={() => onUpdateLine(line, "deliveredQuantity", 1)}
                                        >
                                          <Check size={11} aria-hidden="true" />Entregar 1
                                        </button>
                                        <button
                                          type="button"
                                          className={tableActionButtonClass}
                                          disabled={locked}
                                          aria-label={`Anular uno de ${line.name}`}
                                          onClick={() => onUpdateLine(line, "cancelledQuantity", 1)}
                                        >
                                          Anular 1
                                        </button>
                                      </>
                                    )}
                                    {line.deliveredQuantity > 0 && (
                                      <button
                                        type="button"
                                        className={tableActionButtonClass}
                                        disabled={locked || line.deliveredQuantity <= line.paidQuantity}
                                        onClick={() => onUpdateLine(line, "deliveredQuantity", -1)}
                                      >
                                        Deshacer entrega
                                      </button>
                                    )}
                                    {line.cancelledQuantity > 0 && (
                                      <button
                                        type="button"
                                        className={tableActionButtonClass}
                                        disabled={locked}
                                        onClick={() => onUpdateLine(line, "cancelledQuantity", -1)}
                                      >
                                        Deshacer anulación
                                      </button>
                                    )}
                                  </div>
                                </details>
                              )}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {account.payments.length > 0 && (
          <section aria-label="Pagos parciales registrados" className="space-y-2 rounded-xl border border-[var(--floor-border,#cad9df)] bg-[var(--floor-canvas,#eef4f6)]/55 p-3">
            <h4 className="text-xs font-bold text-[var(--floor-ink,#173642)]">
              Pagos registrados ({account.payments.length})
            </h4>
            <ul className="divide-y divide-[var(--floor-border,#cad9df)] text-xs">
              {account.payments.map((entry) => (
                <li key={entry.id} className="flex flex-wrap items-center justify-between gap-2 py-2 first:pt-1 last:pb-0">
                  <div className="min-w-0 space-y-0.5">
                    <p className="font-semibold text-[var(--floor-ink,#173642)]">
                      {entry.receiptNumber} · {entry.payerLabel} ({splitModeLabels[entry.splitMode]})
                    </p>
                    <p className="text-[11px] text-[var(--floor-muted,#4b6470)]">
                      {paymentLabels[entry.paymentMethod]}
                      {entry.items.length > 0 && ` · ${entry.items.map((item) => `${item.quantity}× ${item.name}`).join(", ")}`}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="font-semibold tabular-nums">{amount(entry.totalCents)}</span>
                    <button type="button" onClick={() => onPrintPartial(entry)} className={tableActionButtonClass}>
                      <Printer size={12} aria-hidden="true" />Imprimir parcial
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      {!historical && (
        <footer className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[var(--floor-border,#cad9df)] bg-white px-4 py-3">
          <p className="text-xs text-[var(--floor-muted,#4b6470)]">
            {draftItemsCount > 0
              ? "Confirmá o vaciá el listado antes de cerrar."
              : account.pendingQuantity > 0
                ? (account.remainingCents > 0
                    ? "Podés cobrar parcial lo entregado o entregar los pedidos pendientes para cerrar."
                    : "Entregá o anulá los pedidos pendientes antes de cerrar.")
                : "Al cerrar, se liberan las mesas de esta cuenta."}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {account.remainingCents > 0 && (
              <button
                type="button"
                className={floorSecondaryButtonClass}
                disabled={!canPartialPay}
                onClick={() => onOpenCheckout("BY_ITEMS")}
              >
                Dividir cuenta
              </button>
            )}
            <button
              type="button"
              className={floorPrimaryButtonClass}
              disabled={!canCheckout}
              onClick={() => onOpenCheckout("FULL")}
            >
              {account.remainingCents > 0
                ? (account.payments.length > 0 ? "Cobrar saldo restante" : "Cobrar y cerrar")
                : account.deliveredCents > 0
                  ? "Finalizar y cerrar"
                  : "Cerrar sin consumo"}
            </button>
          </div>
        </footer>
      )}
    </section>
  );
}
