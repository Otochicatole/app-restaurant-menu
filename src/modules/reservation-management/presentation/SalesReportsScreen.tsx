"use client";

import { useState, type FormEvent } from "react";
import { CalendarDays, ChefHat, Download, Printer, Search, Wine } from "lucide-react";
import { AdminCard, AdminPageHeader, adminSecondaryButtonClass } from "@/ui/admin/AdminPrimitives";
import {
  formatDurationMinutes,
  type KitchenStation,
  type SalesReportView,
} from "../contracts";
import { ServiceLoadError, ServiceLoading, serviceInputClass } from "./ServiceAdminUi";
import {
  formatServiceDate,
  formatServiceMoney,
  serviceAdminUrl,
  useServiceAdminQuery,
} from "./service-admin-client";

type DateRange = { from: string; to: string };
type PresetKey = "today" | "week" | "month" | "prevMonth" | "custom";

function shiftIsoDate(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

function monthRange(isoDate: string, offsetMonths = 0): DateRange {
  const [y, m] = isoDate.split("-").map(Number);
  const start = new Date(Date.UTC(y, m - 1 + offsetMonths, 1));
  const end = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0));
  return { from: start.toISOString().slice(0, 10), to: end.toISOString().slice(0, 10) };
}

function csvCell(value: string | number | null | undefined): string {
  const str = String(value ?? "");
  if (/[;"\n\r,]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
  return str;
}

function exportSalesCsv(report: SalesReportView) {
  const money = (cents: number) => (cents / 100).toFixed(2).replace(".", ",");
  const rows: string[] = [
    ["Reporte de Ventas", report.restaurantName].map(csvCell).join(";"),
    ["Período", `${report.from} a ${report.to}`].map(csvCell).join(";"),
    "",
    ["Indicador", "Valor"].map(csvCell).join(";"),
    ["Total cobrado", money(report.kpis.totalCollectedCents)].map(csvCell).join(";"),
    ["Egresos de caja", money(report.kpis.expensesCents)].map(csvCell).join(";"),
    ["Resultado neto", money(report.kpis.netResultCents)].map(csvCell).join(";"),
    ["Ventas brutas entregadas", money(report.kpis.grossSalesCents)].map(csvCell).join(";"),
    ["Descuentos", money(report.kpis.discountCents)].map(csvCell).join(";"),
    ["Propinas", money(report.kpis.tipCents)].map(csvCell).join(";"),
    ["Recibos cerrados", report.kpis.receiptCount].map(csvCell).join(";"),
    ["Comensales", report.kpis.totalGuests].map(csvCell).join(";"),
    ["Ticket promedio", money(report.kpis.averageTicketCents)].map(csvCell).join(";"),
    ["Gasto promedio por comensal", money(report.kpis.averagePerGuestCents)].map(csvCell).join(";"),
    [
      "Permanencia promedio (min)",
      report.kpis.averageStayMinutes !== null ? report.kpis.averageStayMinutes : "Sin datos",
    ].map(csvCell).join(";"),
    "",
    ["Fecha", "Cobrado", "Egresos", "Neto", "Recibos", "Comensales"].map(csvCell).join(";"),
    ...report.dailySeries.map((day) =>
      [day.date, money(day.totalCents), money(day.expensesCents), money(day.netCents), day.receiptCount, day.guests]
        .map(csvCell)
        .join(";"),
    ),
    "",
    ["Producto", "Estación", "Unidades", "Facturación", "% Ventas"].map(csvCell).join(";"),
    ...report.topProducts.map((item) =>
      [item.name, item.station === "BAR" ? "Barra" : "Cocina", item.quantitySold, money(item.revenueCents), `${item.sharePercent}%`]
        .map(csvCell)
        .join(";"),
    ),
    "",
    ["Camarero", "Mesas cerradas", "Total vendido", "Propinas", "Ticket promedio", "Permanencia prom. (min)"].map(csvCell).join(";"),
    ...report.byWaiter.map((w) =>
      [
        w.waiterName,
        w.receiptCount,
        money(w.totalCents),
        money(w.tipCents),
        money(w.averageTicketCents),
        w.averageStayMinutes !== null ? w.averageStayMinutes : "",
      ]
        .map(csvCell)
        .join(";"),
    ),
  ];

  const blob = new Blob(["\uFEFF" + rows.join("\r\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `reporte-ventas-${report.from}-a-${report.to}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function SalesReportsScreen({
  restaurantId,
  initialToday,
}: {
  restaurantId: string;
  restaurantName: string;
  timeZone: string;
  initialToday: string;
}) {
  const [range, setRange] = useState<DateRange>({ from: initialToday, to: initialToday });
  const [preset, setPreset] = useState<PresetKey>("today");
  const [draftRange, setDraftRange] = useState<DateRange>({ from: initialToday, to: initialToday });
  const [rangeError, setRangeError] = useState("");
  const [stationFilter, setStationFilter] = useState<"ALL" | KitchenStation>("ALL");
  const [productSearch, setProductSearch] = useState("");

  const { result, refresh } = useServiceAdminQuery<SalesReportView>(
    serviceAdminUrl(restaurantId, { mode: "sales-report", ...range }),
  );
  const report = result?.data;
  const today = report?.today ?? initialToday;

  const selectPreset = (nextPreset: PresetKey) => {
    setRangeError("");
    setPreset(nextPreset);
    if (nextPreset === "custom") {
      setDraftRange(range);
      return;
    }
    let nextRange: DateRange;
    if (nextPreset === "today") nextRange = { from: today, to: today };
    else if (nextPreset === "week") nextRange = { from: shiftIsoDate(today, -6), to: today };
    else if (nextPreset === "month") nextRange = { from: monthRange(today, 0).from, to: today };
    else nextRange = monthRange(today, -1);

    setDraftRange(nextRange);
    if (nextRange.from === range.from && nextRange.to === range.to) refresh();
    else setRange(nextRange);
  };

  const applyCustomRange = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setRangeError("");
    if (draftRange.from > draftRange.to) {
      setRangeError("La fecha Hasta debe ser igual o posterior a Desde.");
      return;
    }
    const daySpan = Math.round((Date.parse(`${draftRange.to}T00:00:00Z`) - Date.parse(`${draftRange.from}T00:00:00Z`)) / 86_400_000) + 1;
    if (daySpan > 366) {
      setRangeError("El período máximo permitido es de 366 días.");
      return;
    }
    if (draftRange.from === range.from && draftRange.to === range.to) refresh();
    else setRange(draftRange);
  };

  const filteredProducts = report
    ? report.topProducts.filter((item) => {
        if (stationFilter !== "ALL" && item.station !== stationFilter) return false;
        if (!productSearch.trim()) return true;
        return item.name.toLowerCase().includes(productSearch.trim().toLowerCase());
      })
    : [];

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Reportes de ventas"
        description="Analizá la facturación, horarios pico, rendimiento de productos, camareros y tiempos de mesa."
        actions={
          report ? (
            <div className="flex flex-wrap items-center gap-2 print:hidden">
              <button
                type="button"
                onClick={() => exportSalesCsv(report)}
                className={adminSecondaryButtonClass}
              >
                <Download size={16} aria-hidden="true" />
                Exportar CSV
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className={adminSecondaryButtonClass}
              >
                <Printer size={16} aria-hidden="true" />
                Imprimir
              </button>
            </div>
          ) : undefined
        }
      />

      <section aria-label="Filtro de período" className="rounded-xl border border-[#dce4d9] bg-white p-4 print:hidden">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: "today", label: "Hoy" },
              { id: "week", label: "Últimos 7 días" },
              { id: "month", label: "Este mes" },
              { id: "prevMonth", label: "Mes pasado" },
              { id: "custom", label: "Personalizado" },
            ] as const
          ).map((item) => {
            const active = preset === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={active}
                onClick={() => selectPreset(item.id)}
                className={`inline-flex min-h-9 items-center rounded-lg border px-3 text-xs font-semibold transition-colors ${
                  active
                    ? "border-[#263e23] bg-[#263e23] text-white"
                    : "border-stone-200 bg-white text-zinc-700 hover:bg-stone-50"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {preset === "custom" && (
          <form onSubmit={applyCustomRange} className="mt-3 flex flex-wrap items-end gap-3 border-t border-stone-100 pt-3">
            <label className="grid flex-1 gap-1 text-xs font-medium text-zinc-700 sm:flex-initial">
              Desde
              <input
                type="date"
                required
                max={today}
                value={draftRange.from}
                onChange={(e) => setDraftRange((prev) => ({ ...prev, from: e.target.value }))}
                className={serviceInputClass}
              />
            </label>
            <label className="grid flex-1 gap-1 text-xs font-medium text-zinc-700 sm:flex-initial">
              Hasta
              <input
                type="date"
                required
                max={today}
                value={draftRange.to}
                onChange={(e) => setDraftRange((prev) => ({ ...prev, to: e.target.value }))}
                className={serviceInputClass}
              />
            </label>
            <button type="submit" className={`${adminSecondaryButtonClass} min-h-10`}>
              <CalendarDays size={16} aria-hidden="true" />
              Consultar
            </button>
          </form>
        )}
        {rangeError && (
          <p role="alert" className="mt-2.5 text-xs font-medium text-red-800">
            {rangeError}
          </p>
        )}
      </section>

      {!result && <ServiceLoading message="Generando el reporte de ventas…" />}
      {result?.error && <ServiceLoadError message={result.error} onRetry={refresh} />}

      {report && (
        <>
          <AdminCard className="overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#dce4d9] px-4 py-3.5 sm:px-5">
              <div>
                <h2 className="text-base font-semibold text-zinc-950">
                  {report.from === report.to
                    ? formatServiceDate(report.from)
                    : `${formatServiceDate(report.from)} al ${formatServiceDate(report.to)}`}
                </h2>
                <p className="text-xs text-zinc-600">
                  {report.kpis.receiptCount} {report.kpis.receiptCount === 1 ? "mesa cerrada" : "mesas cerradas"} ·{" "}
                  {report.kpis.totalGuests} {report.kpis.totalGuests === 1 ? "comensal" : "comensales"}
                </p>
              </div>
              {report.kpis.cancelledLinesCount > 0 && (
                <span className="rounded-full border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-950 tabular-nums">
                  {report.kpis.cancelledLinesCount} {report.kpis.cancelledLinesCount === 1 ? "anulación" : "anulaciones"} (
                  {formatServiceMoney(report.kpis.cancelledAmountCents)})
                </span>
              )}
            </div>

            <dl className="grid grid-cols-2 gap-x-4 gap-y-4 bg-[#f3f6f1] px-4 py-4 sm:grid-cols-3 lg:grid-cols-6 sm:px-5">
              <div>
                <dt className="text-xs font-medium text-zinc-600">Total cobrado</dt>
                <dd className="mt-1 text-lg font-bold tabular-nums text-zinc-950">
                  {formatServiceMoney(report.kpis.totalCollectedCents)}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-red-800">Egresos</dt>
                <dd className="mt-1 text-base font-semibold tabular-nums text-red-700">
                  -{formatServiceMoney(report.kpis.expensesCents)}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-[#263e23]">Resultado neto</dt>
                <dd className="mt-1 text-lg font-bold tabular-nums text-[#182618]">
                  {formatServiceMoney(report.kpis.netResultCents)}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-zinc-600">Ticket promedio</dt>
                <dd className="mt-1 text-base font-semibold tabular-nums text-zinc-950">
                  {formatServiceMoney(report.kpis.averageTicketCents)}
                </dd>
                <p className="text-[11px] text-zinc-500 tabular-nums">
                  {formatServiceMoney(report.kpis.averagePerGuestCents)} / comensal
                </p>
              </div>
              <div>
                <dt className="text-xs font-medium text-zinc-600">Propinas / Desc.</dt>
                <dd className="mt-1 text-sm font-semibold tabular-nums text-zinc-900">
                  +{formatServiceMoney(report.kpis.tipCents)}
                </dd>
                <p className="text-[11px] text-zinc-500 tabular-nums">
                  Desc: -{formatServiceMoney(report.kpis.discountCents)}
                </p>
              </div>
              <div>
                <dt className="text-xs font-medium text-zinc-600">Permanencia prom.</dt>
                <dd className="mt-1 text-base font-semibold tabular-nums text-zinc-950">
                  {report.kpis.averageStayMinutes !== null
                    ? formatDurationMinutes(report.kpis.averageStayMinutes)
                    : "Sin datos"}
                </dd>
                {report.kpis.staySampleCount > 0 && (
                  <p className="text-[11px] text-zinc-500 tabular-nums">
                    Sobre {report.kpis.staySampleCount} {report.kpis.staySampleCount === 1 ? "mesa" : "mesas"}
                  </p>
                )}
              </div>
            </dl>
          </AdminCard>

          {report.kpis.receiptCount === 0 && report.kpis.expensesCents === 0 ? (
            <AdminCard className="p-8 text-center">
              <p className="text-sm font-semibold text-zinc-900">No hay ventas registradas en este período.</p>
              <p className="mt-1 text-xs text-zinc-600">
                Los datos aparecen automáticamente a medida que se cierran mesas desde la sala.
              </p>
            </AdminCard>
          ) : (
            <>
              <div className="grid gap-5 lg:grid-cols-2">
                {report.dailySeries.length > 1 ? (
                  <AdminCard className="p-4 sm:p-5">
                    <div className="mb-3 flex items-baseline justify-between gap-2">
                      <h3 className="text-sm font-semibold text-zinc-950">Evolución diaria de ventas</h3>
                      <span className="text-xs text-zinc-500 tabular-nums">{report.dailySeries.length} días</span>
                    </div>
                    <SalesBarChart
                      ariaLabel="Gráfico de ventas por día"
                      bars={report.dailySeries.map((day) => ({
                        key: day.date,
                        shortLabel: `${day.date.slice(8, 10)}/${day.date.slice(5, 7)}`,
                        tooltip: `${formatServiceDate(day.date)}: ${formatServiceMoney(day.totalCents)} (${day.receiptCount} mesas)`,
                        value: day.totalCents,
                      }))}
                    />
                  </AdminCard>
                ) : (
                  <AdminCard className="p-4 sm:p-5">
                    <div className="mb-3 flex items-baseline justify-between gap-2">
                      <h3 className="text-sm font-semibold text-zinc-950">Distribución por horario</h3>
                      <span className="text-xs text-zinc-500">Según hora de cierre</span>
                    </div>
                    <SalesBarChart
                      ariaLabel="Gráfico de ventas por franja horaria"
                      bars={report.hourlyDistribution
                        .filter((slot) => slot.totalCents > 0 || (slot.hour >= 11 && slot.hour <= 23))
                        .map((slot) => ({
                          key: String(slot.hour),
                          shortLabel: `${String(slot.hour).padStart(2, "0")}h`,
                          tooltip: `${slot.label}: ${formatServiceMoney(slot.totalCents)} (${slot.receiptCount} mesas)`,
                          value: slot.totalCents,
                        }))}
                    />
                  </AdminCard>
                )}

                <div className="grid gap-5">
                  <AdminCard className="p-4 sm:p-5 space-y-3">
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="text-sm font-semibold text-zinc-950">Medios de pago</h3>
                      {report.paymentBreakdown.splitCount > 0 && (
                        <span className="text-xs text-zinc-600 tabular-nums">
                          {report.paymentBreakdown.splitCount} cobros mixtos
                        </span>
                      )}
                    </div>
                    <PaymentDistribution breakdown={report.paymentBreakdown} />
                  </AdminCard>

                  <AdminCard className="p-4 sm:p-5 space-y-3">
                    <h3 className="text-sm font-semibold text-zinc-950">Cocina vs Barra</h3>
                    <StationComparison breakdown={report.stationBreakdown} />
                  </AdminCard>
                </div>
              </div>

              {report.dailySeries.length > 1 && (
                <AdminCard className="p-4 sm:p-5">
                  <div className="mb-3 flex items-baseline justify-between gap-2">
                    <h3 className="text-sm font-semibold text-zinc-950">Horarios pico de cierre</h3>
                    <span className="text-xs text-zinc-500">Acumulado del período por hora</span>
                  </div>
                  <SalesBarChart
                    ariaLabel="Gráfico acumulado de ventas por franja horaria"
                    bars={report.hourlyDistribution
                      .filter((slot) => slot.totalCents > 0 || (slot.hour >= 11 && slot.hour <= 23))
                      .map((slot) => ({
                        key: String(slot.hour),
                        shortLabel: `${String(slot.hour).padStart(2, "0")}h`,
                        tooltip: `${slot.label}: ${formatServiceMoney(slot.totalCents)} (${slot.receiptCount} mesas)`,
                        value: slot.totalCents,
                      }))}
                  />
                </AdminCard>
              )}

              <AdminCard className="overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 px-4 py-3.5 sm:px-5">
                  <div>
                    <h3 className="text-sm font-semibold text-zinc-950">
                      Productos más vendidos ({filteredProducts.length})
                    </h3>
                    <p className="text-xs text-zinc-600">Calculado sobre unidades efectivamente entregadas.</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 print:hidden">
                    <div className="relative">
                      <Search size={14} aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-2.5 my-auto text-zinc-400" />
                      <input
                        type="search"
                        aria-label="Buscar producto en reporte"
                        placeholder="Filtrar producto…"
                        value={productSearch}
                        onChange={(e) => setProductSearch(e.target.value)}
                        className="h-9 rounded-lg border border-zinc-200 bg-white pl-8 pr-3 text-xs text-zinc-900 outline-none focus:border-[#3d5934]"
                      />
                    </div>
                    <div role="group" aria-label="Filtrar productos por estación" className="inline-flex rounded-lg border border-zinc-200 bg-zinc-50 p-0.5">
                      {(
                        [
                          { id: "ALL", label: "Todos" },
                          { id: "KITCHEN", label: "Cocina" },
                          { id: "BAR", label: "Barra" },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          aria-pressed={stationFilter === opt.id}
                          onClick={() => setStationFilter(opt.id)}
                          className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                            stationFilter === opt.id ? "bg-[#263e23] text-white" : "text-zinc-700 hover:bg-white"
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {filteredProducts.length === 0 ? (
                  <p className="px-4 py-6 text-center text-xs text-zinc-600">
                    No hay productos entregados que coincidan con el filtro.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-zinc-200 bg-zinc-50 text-zinc-600">
                        <tr>
                          <th scope="col" className="px-4 py-2.5 font-semibold sm:px-5">Producto</th>
                          <th scope="col" className="px-3 py-2.5 font-semibold">Estación</th>
                          <th scope="col" className="px-3 py-2.5 text-right font-semibold">Unidades</th>
                          <th scope="col" className="px-3 py-2.5 text-right font-semibold">Facturación</th>
                          <th scope="col" className="px-4 py-2.5 text-right font-semibold sm:px-5">Partic.</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-100">
                        {filteredProducts.map((item) => (
                          <tr key={`${item.station}:${item.name}`} className="hover:bg-stone-50/70">
                            <td className="px-4 py-2.5 font-medium text-zinc-950 sm:px-5">{item.name}</td>
                            <td className="px-3 py-2.5">
                              <span className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium ${
                                item.station === "BAR" ? "bg-sky-50 text-sky-900" : "bg-amber-50 text-amber-950"
                              }`}>
                                {item.station === "BAR" ? <Wine size={11} aria-hidden="true" /> : <ChefHat size={11} aria-hidden="true" />}
                                {item.station === "BAR" ? "Barra" : "Cocina"}
                              </span>
                            </td>
                            <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-zinc-900">
                              {item.quantitySold}
                            </td>
                            <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-zinc-950">
                              {formatServiceMoney(item.revenueCents)}
                            </td>
                            <td className="px-4 py-2.5 text-right tabular-nums text-zinc-600 sm:px-5">
                              {item.sharePercent.toFixed(1)}%
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </AdminCard>

              <div className="grid gap-5 lg:grid-cols-2">
                <AdminCard className="overflow-hidden">
                  <div className="border-b border-zinc-100 px-4 py-3.5 sm:px-5">
                    <h3 className="text-sm font-semibold text-zinc-950">Rendimiento por camarero</h3>
                  </div>
                  {report.byWaiter.length === 0 ? (
                    <p className="px-4 py-6 text-center text-xs text-zinc-600">Sin cuentas cerradas.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-zinc-200 bg-zinc-50 text-zinc-600">
                          <tr>
                            <th scope="col" className="px-4 py-2.5 font-semibold">Camarero</th>
                            <th scope="col" className="px-3 py-2.5 text-right font-semibold">Mesas</th>
                            <th scope="col" className="px-3 py-2.5 text-right font-semibold">Vendido</th>
                            <th scope="col" className="px-3 py-2.5 text-right font-semibold">Propinas</th>
                            <th scope="col" className="px-4 py-2.5 text-right font-semibold">Prom. estadía</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-100">
                          {report.byWaiter.map((w) => (
                            <tr key={w.waiterName}>
                              <td className="px-4 py-2.5 font-medium text-zinc-950">{w.waiterName}</td>
                              <td className="px-3 py-2.5 text-right tabular-nums text-zinc-700">{w.receiptCount}</td>
                              <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-zinc-950">
                                {formatServiceMoney(w.totalCents)}
                              </td>
                              <td className="px-3 py-2.5 text-right tabular-nums text-zinc-700">
                                {formatServiceMoney(w.tipCents)}
                              </td>
                              <td className="px-4 py-2.5 text-right tabular-nums text-zinc-600">
                                {w.averageStayMinutes !== null ? formatDurationMinutes(w.averageStayMinutes) : "—"}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </AdminCard>

                <AdminCard className="overflow-hidden">
                  <div className="border-b border-zinc-100 px-4 py-3.5 sm:px-5">
                    <h3 className="text-sm font-semibold text-zinc-950">Ventas por salón</h3>
                  </div>
                  {report.byRoom.length === 0 ? (
                    <p className="px-4 py-6 text-center text-xs text-zinc-600">Sin cuentas cerradas.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-zinc-200 bg-zinc-50 text-zinc-600">
                          <tr>
                            <th scope="col" className="px-4 py-2.5 font-semibold">Salón</th>
                            <th scope="col" className="px-3 py-2.5 text-right font-semibold">Mesas</th>
                            <th scope="col" className="px-3 py-2.5 text-right font-semibold">Comensales</th>
                            <th scope="col" className="px-3 py-2.5 text-right font-semibold">Vendido</th>
                            <th scope="col" className="px-4 py-2.5 text-right font-semibold">Prom. estadía</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-100">
                          {report.byRoom.map((room) => (
                            <tr key={room.roomName}>
                              <td className="px-4 py-2.5 font-medium text-zinc-950">{room.roomName}</td>
                              <td className="px-3 py-2.5 text-right tabular-nums text-zinc-700">{room.receiptCount}</td>
                              <td className="px-3 py-2.5 text-right tabular-nums text-zinc-700">{room.guests}</td>
                              <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-zinc-950">
                                {formatServiceMoney(room.totalCents)}
                              </td>
                              <td className="px-4 py-2.5 text-right tabular-nums text-zinc-600">
                                {room.averageStayMinutes !== null ? formatDurationMinutes(room.averageStayMinutes) : "—"}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </AdminCard>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}

function SalesBarChart({
  ariaLabel,
  bars,
}: {
  ariaLabel: string;
  bars: { key: string; shortLabel: string; tooltip: string; value: number }[];
}) {
  const max = Math.max(1, ...bars.map((bar) => bar.value));
  const labelStride = bars.length > 16 ? Math.ceil(bars.length / 10) : 1;
  return (
    <div role="img" aria-label={ariaLabel} className="space-y-2">
      <div className="flex h-44 items-end gap-1.5 rounded-lg border border-stone-100 bg-[#f8faf7] px-3 pt-4 pb-2">
        {bars.map((bar, index) => {
          const pct = bar.value > 0 ? Math.max(6, Math.round((bar.value / max) * 100)) : 0;
          const showLabel = index % labelStride === 0 || index === bars.length - 1;
          return (
            <div key={bar.key} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1" title={bar.tooltip}>
              <div className="flex w-full flex-1 items-end justify-center">
                <div
                  style={{ height: `${pct}%` }}
                  className={`w-full max-w-8 rounded-t transition-all ${
                    bar.value > 0 ? "bg-[#263e23] hover:bg-[#3d5934]" : "h-0.5 bg-stone-200"
                  }`}
                />
              </div>
              <span className="h-4 text-[10px] tabular-nums text-zinc-500">
                {showLabel ? bar.shortLabel : ""}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function PaymentDistribution({ breakdown }: { breakdown: SalesReportView["paymentBreakdown"] }) {
  const total = breakdown.cashCents + breakdown.cardCents + breakdown.transferCents;
  const rows = [
    { label: "Efectivo", cents: breakdown.cashCents, color: "bg-[#263e23]" },
    { label: "Tarjeta", cents: breakdown.cardCents, color: "bg-[#155e75]" },
    { label: "Transferencia / QR", cents: breakdown.transferCents, color: "bg-[#b45309]" },
  ];
  return (
    <div className="space-y-2.5">
      <div className="flex h-3 w-full overflow-hidden rounded-full bg-stone-100">
        {total > 0 &&
          rows.map((row) =>
            row.cents > 0 ? (
              <div
                key={row.label}
                style={{ width: `${(row.cents / total) * 100}%` }}
                className={row.color}
                title={`${row.label}: ${formatServiceMoney(row.cents)}`}
              />
            ) : null,
          )}
      </div>
      <dl className="grid grid-cols-3 gap-3 text-xs">
        {rows.map((row) => {
          const pct = total > 0 ? Math.round((row.cents / total) * 100) : 0;
          return (
            <div key={row.label} className="space-y-0.5">
              <dt className="flex items-center gap-1.5 text-zinc-600">
                <span className={`h-2 w-2 rounded-full ${row.color}`} aria-hidden="true" />
                <span className="truncate">{row.label}</span>
              </dt>
              <dd className="font-semibold tabular-nums text-zinc-950">{formatServiceMoney(row.cents)}</dd>
              <dd className="text-[11px] tabular-nums text-zinc-500">{pct}%</dd>
            </div>
          );
        })}
      </dl>
    </div>
  );
}

function StationComparison({ breakdown }: { breakdown: SalesReportView["stationBreakdown"] }) {
  const total = breakdown.kitchenCents + breakdown.barCents;
  const kitchenPct = total > 0 ? Math.round((breakdown.kitchenCents / total) * 100) : 0;
  const barPct = total > 0 ? 100 - kitchenPct : 0;
  return (
    <div className="grid grid-cols-2 gap-3 text-xs">
      <div className="rounded-lg border border-amber-200 bg-amber-50/50 p-3">
        <p className="flex items-center gap-1.5 font-semibold text-amber-950">
          <ChefHat size={13} aria-hidden="true" />
          Cocina
        </p>
        <p className="mt-1 text-sm font-bold tabular-nums text-zinc-950">
          {formatServiceMoney(breakdown.kitchenCents)}
        </p>
        <p className="text-[11px] tabular-nums text-amber-900">
          {breakdown.kitchenUnits} uds. · {kitchenPct}%
        </p>
      </div>
      <div className="rounded-lg border border-sky-200 bg-sky-50/50 p-3">
        <p className="flex items-center gap-1.5 font-semibold text-sky-950">
          <Wine size={13} aria-hidden="true" />
          Barra
        </p>
        <p className="mt-1 text-sm font-bold tabular-nums text-zinc-950">
          {formatServiceMoney(breakdown.barCents)}
        </p>
        <p className="text-[11px] tabular-nums text-sky-900">
          {breakdown.barUnits} uds. · {barPct}%
        </p>
      </div>
    </div>
  );
}
