/** @vitest-environment jsdom */
import { createElement, useState } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { FloorResizableSidebar } from "./FloorResizableSidebar";

function SidebarHarness({ initialOpen = true, storageKey = "test-sidebar-width" }: { initialOpen?: boolean; storageKey?: string }) {
  const [open, setOpen] = useState(initialOpen);
  return createElement(
    FloorResizableSidebar,
    {
      open,
      onOpenChange: setOpen,
      ariaLabel: "Panel de prueba",
      storageKey,
      borderClass: "border-stone-200",
    },
    createElement("div", null, "Contenido del panel"),
  );
}

describe("FloorResizableSidebar", () => {
  const originalInnerWidth = window.innerWidth;

  beforeEach(() => {
    window.localStorage.clear();
    Object.defineProperty(window, "innerWidth", { value: 1440, writable: true, configurable: true });
  });

  afterEach(() => {
    cleanup();
    window.localStorage.clear();
    Object.defineProperty(window, "innerWidth", { value: originalInnerWidth, writable: true, configurable: true });
  });

  it("defaults to 300px wide, clamps between 300px and 600px, and enables smooth transitions outside drags", () => {
    render(createElement(SidebarHarness));

    const aside = screen.getByRole("complementary", { name: "Panel de prueba" });
    const separator = screen.getByRole("separator", { name: "Redimensionar panel lateral" });
    expect(aside.style.getPropertyValue("--floor-sidebar-w")).toBe("300px");
    expect(aside.className).toContain("duration-300");
    expect(separator.getAttribute("aria-valuenow")).toBe("300");
    expect(separator.getAttribute("aria-valuemin")).toBe("300");
    expect(separator.getAttribute("aria-valuemax")).toBe("800");

    // Dragging disables transition momentarily so width follows pointer 1:1
    fireEvent.pointerDown(separator, { button: 0, clientX: 900 });
    expect(aside.className).toContain("transition-none");
    fireEvent(window, new MouseEvent("pointermove", { clientX: 780 }));
    fireEvent(window, new MouseEvent("pointerup", { clientX: 780 }));

    expect(aside.className).toContain("duration-300");
    expect(aside.style.getPropertyValue("--floor-sidebar-w")).toBe("420px");
    expect(separator.getAttribute("aria-valuenow")).toBe("420");
    expect(window.localStorage.getItem("test-sidebar-width")).toBe("420");

    // Drag left way past max -> clamps to 800px maximum
    fireEvent.pointerDown(separator, { button: 0, clientX: 900 });
    fireEvent(window, new MouseEvent("pointermove", { clientX: 200 }));
    fireEvent(window, new MouseEvent("pointerup", { clientX: 200 }));

    expect(aside.style.getPropertyValue("--floor-sidebar-w")).toBe("800px");
    expect(separator.getAttribute("aria-valuenow")).toBe("800");

    // Drag right past 300px -> clamps to 300px minimum
    fireEvent.pointerDown(separator, { button: 0, clientX: 200 });
    fireEvent(window, new MouseEvent("pointermove", { clientX: 900 }));
    fireEvent(window, new MouseEvent("pointerup", { clientX: 900 }));

    expect(aside.style.getPropertyValue("--floor-sidebar-w")).toBe("300px");
    expect(separator.getAttribute("aria-valuenow")).toBe("300");

    // Keyboard resize & double-click animated reset back to 300px
    fireEvent.keyDown(separator, { key: "ArrowLeft" });
    expect(aside.style.getPropertyValue("--floor-sidebar-w")).toBe("320px");
    fireEvent.keyDown(separator, { key: "ArrowRight" });
    expect(aside.style.getPropertyValue("--floor-sidebar-w")).toBe("300px");
    fireEvent.keyDown(separator, { key: "ArrowRight" });
    expect(aside.style.getPropertyValue("--floor-sidebar-w")).toBe("300px");

    fireEvent.keyDown(separator, { key: "ArrowLeft" });
    fireEvent.doubleClick(separator);
    expect(aside.style.getPropertyValue("--floor-sidebar-w")).toBe("300px");
  });

  it("animates collapse and expand while hiding collapsed content from accessibility", () => {
    render(createElement(SidebarHarness));

    const aside = screen.getByRole("complementary", { name: "Panel de prueba" });
    fireEvent.click(screen.getByRole("button", { name: "Contraer panel lateral" }));

    expect(screen.queryByRole("complementary", { name: "Panel de prueba" })).toBeNull();
    expect(aside.getAttribute("aria-hidden")).toBe("true");
    expect(aside.className).toContain("xl:w-0");

    fireEvent.click(screen.getByRole("button", { name: "Expandir panel lateral" }));

    const reopened = screen.getByRole("complementary", { name: "Panel de prueba" });
    expect(reopened).toBeTruthy();
    expect(reopened.className).toContain("xl:w-[var(--floor-sidebar-w)]");
  });
});
