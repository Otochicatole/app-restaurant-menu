"use client";

import { useEffect, useState, type CSSProperties, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { transientButtonProps } from "@/ui/button-state";

export const DEFAULT_FLOOR_SIDEBAR_WIDTH = 300;
export const MIN_FLOOR_SIDEBAR_WIDTH = 300;
export const MAX_FLOOR_SIDEBAR_WIDTH = 800;

function clampWidth(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.round(value)));
}

function readStoredWidth(storageKey: string, min: number, max: number): number | null {
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return null;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) return null;
    return clampWidth(parsed, min, max);
  } catch {
    return null;
  }
}

function writeStoredWidth(storageKey: string, width: number): void {
  try {
    window.localStorage.setItem(storageKey, String(width));
  } catch {
    // Ignore storage errors (private mode / quota)
  }
}

export type FloorResizableSidebarProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  ariaLabel: string;
  storageKey: string;
  defaultWidth?: number;
  minWidth?: number;
  maxWidth?: number;
  borderClass: string;
  mobileOffsetClass?: string;
  accentClass?: string;
  children?: ReactNode;
};

export function FloorResizableSidebar({
  open,
  onOpenChange,
  ariaLabel,
  storageKey,
  defaultWidth = DEFAULT_FLOOR_SIDEBAR_WIDTH,
  minWidth = MIN_FLOOR_SIDEBAR_WIDTH,
  maxWidth = MAX_FLOOR_SIDEBAR_WIDTH,
  borderClass,
  mobileOffsetClass = "",
  accentClass = "group-hover:bg-zinc-400/70",
  children,
}: FloorResizableSidebarProps) {
  const [width, setWidth] = useState(defaultWidth);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    const stored = readStoredWidth(storageKey, minWidth, maxWidth);
    if (stored === null || stored === defaultWidth) return;
    const id = window.requestAnimationFrame(() => setWidth(stored));
    return () => window.cancelAnimationFrame(id);
  }, [defaultWidth, maxWidth, minWidth, storageKey]);

  const effectiveMaxWidth = () => {
    if (typeof window === "undefined") return maxWidth;
    return Math.min(maxWidth, Math.max(minWidth, window.innerWidth - 320));
  };

  const commitWidth = (next: number) => {
    const clamped = clampWidth(next, minWidth, effectiveMaxWidth());
    setWidth(clamped);
    writeStoredWidth(storageKey, clamped);
  };

  const resetWidth = () => {
    const clamped = clampWidth(defaultWidth, minWidth, maxWidth);
    setWidth(clamped);
    writeStoredWidth(storageKey, clamped);
  };

  const startResize = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || !open) return;
    event.preventDefault();
    const startX = event.clientX;
    const startWidth = width;
    let latestWidth = startWidth;
    setDragging(true);

    const previousUserSelect = document.body.style.userSelect;
    const previousCursor = document.body.style.cursor;
    document.body.style.userSelect = "none";
    document.body.style.cursor = "col-resize";

    const handleMove = (moveEvent: PointerEvent) => {
      const next = startWidth + (startX - moveEvent.clientX);
      latestWidth = clampWidth(next, minWidth, effectiveMaxWidth());
      setWidth(latestWidth);
    };

    const cleanup = () => {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", cleanup);
      window.removeEventListener("pointercancel", cleanup);
      document.body.style.userSelect = previousUserSelect;
      document.body.style.cursor = previousCursor;
      setDragging(false);
      writeStoredWidth(storageKey, latestWidth);
    };

    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", cleanup);
    window.addEventListener("pointercancel", cleanup);
  };

  const handleSeparatorKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!open) return;
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      commitWidth(width + 20);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      commitWidth(width - 20);
    } else if (event.key === "Home") {
      event.preventDefault();
      resetWidth();
    }
  };

  return (
    <>
      <div
        aria-hidden="true"
        onClick={() => {
          if (open) onOpenChange(false);
        }}
        className={`fixed inset-0 z-30 bg-zinc-950/25 transition-opacity duration-300 ease-out xl:hidden ${
          open ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      />
      <div className="relative flex h-full shrink-0">
        <button
          {...transientButtonProps}
          type="button"
          aria-label={open ? "Contraer panel lateral" : "Expandir panel lateral"}
          title={open ? "Contraer panel lateral" : "Expandir panel lateral"}
          aria-expanded={open}
          onClick={() => onOpenChange(!open)}
          className={`hidden xl:inline-flex absolute -left-6 top-1/2 z-20 h-12 w-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-l-lg border border-r-0 bg-white text-slate-600 shadow-[0_2px_8px_rgba(15,23,42,0.08)] transition-colors duration-200 hover:bg-slate-50 hover:text-slate-950 ${borderClass}`}
        >
          <ChevronRight
            size={15}
            aria-hidden="true"
            className={`transition-transform duration-300 ease-out ${open ? "rotate-0" : "rotate-180"}`}
          />
        </button>

        <aside
          aria-label={ariaLabel}
          aria-hidden={!open || undefined}
          inert={!open || undefined}
          style={{ "--floor-sidebar-w": `${width}px` } as CSSProperties}
          className={`fixed inset-y-0 right-0 z-40 flex h-full w-full shrink-0 flex-col bg-white sm:max-w-sm xl:relative xl:inset-auto xl:z-auto xl:max-w-none xl:shadow-none ${mobileOffsetClass} ${borderClass} ${
            dragging
              ? "transition-none"
              : "transition-[width,transform,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
          } ${
            open
              ? "translate-x-0 border-l opacity-100 shadow-xl xl:w-[var(--floor-sidebar-w)] xl:overflow-visible"
              : "pointer-events-none translate-x-full border-l-0 opacity-0 shadow-none overflow-hidden xl:w-0 xl:translate-x-0"
          }`}
        >
          {open && (
            <div
              role="separator"
              aria-orientation="vertical"
              aria-label="Redimensionar panel lateral"
              aria-valuemin={minWidth}
              aria-valuemax={maxWidth}
              aria-valuenow={width}
              tabIndex={0}
              title={`Arrastrá para cambiar el ancho (mín. ${minWidth}px · máx. ${maxWidth}px · doble clic para ${defaultWidth}px)`}
              onPointerDown={startResize}
              onDoubleClick={resetWidth}
              onKeyDown={handleSeparatorKeyDown}
              className="group absolute -left-1 inset-y-0 z-10 hidden w-2 cursor-col-resize touch-none select-none items-center justify-center focus-visible:outline-2 focus-visible:outline-zinc-700 xl:flex"
            >
              <span
                aria-hidden="true"
                className={`h-full w-0.5 transition-colors duration-200 ${dragging ? "bg-sky-500/60" : `bg-transparent ${accentClass}`}`}
              />
              <span
                aria-hidden="true"
                className={`absolute top-1/2 h-8 w-1 -translate-y-1/2 rounded-full transition-opacity duration-200 ${
                  dragging ? "bg-sky-600 opacity-100" : "bg-slate-400/80 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"
                }`}
              />
            </div>
          )}

          <div
            className={`flex h-full min-h-0 w-full flex-col overflow-hidden transition-opacity duration-200 ease-out xl:min-w-[var(--floor-sidebar-w)] ${
              open ? "opacity-100" : "opacity-0"
            }`}
          >
            {children}
          </div>
        </aside>
      </div>
    </>
  );
}
