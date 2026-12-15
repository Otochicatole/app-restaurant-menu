"use client";

import { useId } from "react";
import type { FloorTableCounts } from "./floor-table-summary";

const explanation =
  "Mesas fijas activas por sector en el horario consultado y ocupación respecto al cupo configurado. Las cuentas abiertas y asignaciones reflejan el estado operativo.";

export function FloorTableSummary({ counts, embedded = false }: { counts: FloorTableCounts; embedded?: boolean }) {
  const descriptionId = useId();
  const wrapperClass = embedded
    ? "w-full min-w-0 text-slate-900"
    : "w-fit max-w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-slate-900 shadow-[0_2px_10px_rgba(15,23,42,0.08)]";
  return <div role="group" aria-label="Mesas del salón" aria-describedby={descriptionId} title={explanation} className={wrapperClass}>
    <dl aria-live="polite" aria-atomic="true" className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
      <div className="flex items-baseline gap-1.5"><dt className="text-[11px] text-slate-500">Libres</dt><dd className="text-sm font-semibold tabular-nums text-slate-900">{counts.free}</dd></div>
      <div className="flex items-baseline gap-1.5"><dt className="text-[11px] text-slate-500">Reservadas</dt><dd className="text-sm font-semibold tabular-nums text-[#8c4b2e]">{counts.reserved}</dd></div>
      <div className="flex items-baseline gap-1.5"><dt className="text-[11px] text-slate-500">Ocupadas</dt><dd className="text-sm font-semibold tabular-nums text-sky-700">{counts.occupied}</dd></div>
      <div className="flex items-baseline gap-1.5"><dt className="text-[11px] text-slate-500">Activas</dt><dd className="text-sm font-semibold tabular-nums text-slate-900">{counts.total}</dd></div>
      {counts.inactive > 0 && <div className="flex items-baseline gap-1.5"><dt className="text-[11px] text-slate-500">Inactivas</dt><dd className="text-sm font-semibold tabular-nums text-slate-700">{counts.inactive}</dd></div>}
    </dl>
    {counts.sectors.length > 0 && <div className="mt-2 border-t border-slate-200/80 pt-2">
      <p className="mb-1 text-[11px] font-semibold text-slate-600">Sectores y cupos</p>
      <ul role="list" aria-label="Estado por sector" tabIndex={counts.sectors.length > 4 ? 0 : undefined}
        className="pointer-events-auto grid max-h-32 gap-1 overflow-y-auto overscroll-contain rounded focus-visible:outline-2 focus-visible:outline-sky-600 [scrollbar-width:thin]">
        {counts.sectors.map((sector) => {
          const warn = sector.status === "warning" || sector.status === "exceeded";
          const peopleLabel = sector.maxCapacity != null ? `${sector.occupiedPartySize}/${sector.maxCapacity}p` : `${sector.occupiedPartySize}p`;
          const tableLabel = `${sector.freeTables}/${sector.placedTables} libres`;
          return (
            <li
              key={sector.locationId}
              className={`flex items-baseline justify-between gap-3 rounded px-1.5 py-0.5 text-xs ${sector.status === "exceeded" ? "bg-amber-100 text-amber-950" : sector.status === "warning" ? "bg-amber-50 text-amber-900" : ""}`}
            >
              <span className="min-w-0 truncate font-medium">
                {sector.name}
                {sector.status === "exceeded" && " · Cupo superado"}
                {sector.status === "warning" && " · Cerca del cupo"}
              </span>
              <span className={`shrink-0 font-semibold tabular-nums ${warn ? "text-amber-900" : "text-slate-700"}`}>
                {tableLabel} · {peopleLabel}
              </span>
            </li>
          );
        })}
      </ul>
    </div>}
    <span id={descriptionId} className="sr-only">{explanation}</span>
  </div>;
}
