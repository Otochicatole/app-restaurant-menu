/** @vitest-environment jsdom */
import { createElement } from "react";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ServiceAccountView, ServiceProductView, StaffMemberView } from "@/modules/reservation-management/contracts";
import { FloorServiceAccounts, FloorServiceWindow, type FloorServiceTarget } from "./FloorServiceWindow";

const target: FloorServiceTarget = {
  allocationId: "alloc-1",
  customerName: "Sin reserva",
  reservationCode: "W1",
  tableLabels: ["M1"],
  tableId: "table-1",
};

const waiters: StaffMemberView[] = [
  { id: "w-1", name: "Ana", role: "WAITER", phone: "", notes: "Salón principal", active: true, createdAt: "2026-11-14T00:00:00.000Z" },
  { id: "w-2", name: "Bruno", role: "WAITER", phone: "", notes: "Terraza", active: true, createdAt: "2026-11-14T00:00:00.000Z" },
];

const openAccount: ServiceAccountView = {
  id: "acc-1",
  allocationId: "alloc-1",
  reservationId: "res-1",
  roomId: "room-1",
  roomName: "Salón",
  reservationCode: "W1",
  customerName: "Sin reserva",
  partySize: 2,
  assignedWaiterId: "w-1",
  assignedWaiterName: "Ana",
  version: 2,
  openedAt: "2026-11-14T00:00:00.000Z",
  closedAt: null,
  businessDate: null,
  paymentMethod: null,
  totalCents: null,
  receiptNumber: null,
  tipCents: 0,
  discountCents: 0,
  discountReason: null,
  cashCents: 0,
  cardCents: 0,
  transferCents: 0,
  tableIds: ["table-1"],
  tableLabels: ["M1"],
  lines: [],
  orderedCents: 0,
  deliveredCents: 0,
  pendingQuantity: 0,
  readyQuantity: 0,
  paidSubtotalCents: 0,
  remainingCents: 0,
  payments: [],
  auditLogs: [],
  hasAuditAlerts: false,
  auditAlertCount: 0,
  cancellationCount: 0,
};

describe("FloorServiceWindow waiter assignment", () => {
  afterEach(cleanup);

  it("requires selecting an active waiter instead of a plain Abrir cuenta button", async () => {
    const onCommand = vi.fn(async () => openAccount);
    render(createElement(FloorServiceWindow, {
      target,
      products: [],
      waiters,
      staffHref: "/admin/restaurants/rest-1/staff",
      restaurantName: "Pepe Café",
      timeZone: "America/Argentina/Buenos_Aires",
      loading: false,
      loadError: null,
      busy: false,
      historical: false,
      canOpen: true,
      allocationVersion: 0,
      conflict: false,
      cashClosed: false,
      onCommand,
      onRefresh: vi.fn(),
    }));

    expect(screen.queryByRole("button", { name: "Abrir cuenta" })).toBeNull();
    const confirmButton = screen.getByRole("button", { name: "Asignar camarero y abrir cuenta" }) as HTMLButtonElement;
    expect(confirmButton.disabled).toBe(true);

    fireEvent.click(screen.getByRole("radio", { name: /Ana/i }));
    expect(confirmButton.disabled).toBe(false);
    fireEvent.click(confirmButton);

    await waitFor(() => {
      expect(onCommand).toHaveBeenCalledWith({
        action: "open",
        allocationId: "alloc-1",
        tableId: "table-1",
        expectedAllocationVersion: 0,
        waiterId: "w-1",
      });
    });
  });

  it("shows a direct prompt and link to Personal when no active waiters exist", () => {
    render(createElement(FloorServiceWindow, {
      target,
      products: [],
      waiters: [],
      staffHref: "/admin/restaurants/rest-1/staff",
      restaurantName: "Pepe Café",
      timeZone: "America/Argentina/Buenos_Aires",
      loading: false,
      loadError: null,
      busy: false,
      historical: false,
      canOpen: true,
      allocationVersion: 0,
      conflict: false,
      cashClosed: false,
      onCommand: vi.fn(),
      onRefresh: vi.fn(),
    }));

    expect(screen.getByText(/Todavía no hay camareros activos cargados/)).toBeTruthy();
    expect(screen.getByRole("link", { name: /Ir a Personal/i }).getAttribute("href")).toBe("/admin/restaurants/rest-1/staff");
    expect(screen.queryByRole("button", { name: "Asignar camarero y abrir cuenta" })).toBeNull();
  });

  it("shows and allows reassigning the waiter on an open account and in the accounts list", async () => {
    const onCommand = vi.fn(async () => ({ ...openAccount, assignedWaiterId: "w-2", assignedWaiterName: "Bruno" }));
    render(createElement(FloorServiceAccounts, {
      accounts: [openAccount],
      unserved: [],
      error: null,
      loading: false,
      historical: false,
      onChoose: vi.fn(),
      onRecover: vi.fn(),
      onRefresh: vi.fn(),
    }));
    expect(screen.getByText(/Camarero: Ana/)).toBeTruthy();

    cleanup();
    render(createElement(FloorServiceWindow, {
      target,
      account: openAccount,
      products: [],
      waiters,
      restaurantName: "Pepe Café",
      timeZone: "America/Argentina/Buenos_Aires",
      loading: false,
      loadError: null,
      busy: false,
      historical: false,
      canOpen: true,
      allocationVersion: 0,
      conflict: false,
      cashClosed: false,
      onCommand,
      onRefresh: vi.fn(),
    }));

    expect(screen.getByText("Ana")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Cambiar camarero" }));
    fireEvent.change(screen.getByLabelText("Nuevo camarero"), { target: { value: "w-2" } });
    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));

    await waitFor(() => {
      expect(onCommand).toHaveBeenCalledWith({
        action: "assign-waiter",
        accountId: "acc-1",
        expectedVersion: 2,
        waiterId: "w-2",
      });
    });
  });
});

describe("FloorServiceWindow draft order list and kitchen confirmation", () => {
  afterEach(cleanup);

  const products: ServiceProductView[] = [
    { id: "prod-1", name: "Milanesa", unitPriceCents: 1200000, station: "KITCHEN", active: true },
    { id: "prod-2", name: "Agua sin gas", unitPriceCents: 250000, station: "BAR", active: true },
  ];

  it("auto-selects product station, supports station filter/override and sends confirm-order only when confirmed", async () => {
    const confirmedAccount: ServiceAccountView = {
      ...openAccount,
      version: 3,
      orderedCents: 2650000,
      pendingQuantity: 3,
      lines: [
        {
          id: "line-1",
          name: "Milanesa",
          unitPriceCents: 1200000,
          quantity: 2,
          deliveredQuantity: 0,
          cancelledQuantity: 0,
          paidQuantity: 0,
          notes: "Con papas",
          kitchenStatus: "PENDING",
          round: 1,
          station: "KITCHEN",
          createdAt: "2026-11-14T00:05:00.000Z",
        },
      ],
    };
    const onCommand = vi.fn(async () => confirmedAccount);

    const view = render(createElement(FloorServiceWindow, {
      target,
      account: openAccount,
      products,
      waiters,
      restaurantName: "Pepe Café",
      timeZone: "America/Argentina/Buenos_Aires",
      loading: false,
      loadError: null,
      busy: false,
      historical: false,
      canOpen: true,
      allocationVersion: 0,
      conflict: false,
      cashClosed: false,
      onCommand,
      onRefresh: vi.fn(),
    }));

    // Tap Milanesa once, add inline note and increment to 2
    fireEvent.click(screen.getByRole("button", { name: "Agregar Milanesa" }));
    fireEvent.click(screen.getByRole("button", { name: "Editar nota de Milanesa" }));
    fireEvent.change(screen.getByLabelText("Nota para Milanesa"), { target: { value: "Con papas" } });
    fireEvent.click(screen.getByRole("button", { name: "Sumar uno de Milanesa" }));

    // Tap Agua sin gas -> automatically uses BAR without manual toggle!
    fireEvent.click(screen.getByRole("button", { name: "Agregar Agua sin gas" }));

    // Station filter narrows the quick catalog tiles cleanly
    const filterGroup = screen.getByRole("group", { name: "Filtrar por estación" });
    fireEvent.click(within(filterGroup).getByRole("button", { name: "Barra" }));
    expect(screen.queryByRole("button", { name: "Agregar Milanesa" })).toBeNull();
    expect(screen.getByRole("button", { name: "Agregar Agua sin gas" })).toBeTruthy();
    fireEvent.click(within(filterGroup).getByRole("button", { name: "Todos" }));

    // Waiter can still toggle an individual draft line if needed, then switch back to BAR
    fireEvent.click(screen.getByRole("button", { name: "Cambiar estación de Agua sin gas" }));
    fireEvent.click(screen.getByRole("button", { name: "Cambiar estación de Agua sin gas" }));

    // Nothing sent to server / kitchen yet!
    expect(onCommand).not.toHaveBeenCalled();

    const draftTable = screen.getByRole("table", { name: "Listado del pedido borrador pendiente de confirmar" });
    expect(within(draftTable).getByRole("rowheader", { name: /Milanesa/i })).toBeTruthy();
    expect(within(draftTable).getByRole("rowheader", { name: /Agua sin gas/i })).toBeTruthy();
    expect(within(draftTable).getByText("Barra")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Confirmar pedido y enviar a cocina" }));

    await waitFor(() => {
      expect(onCommand).toHaveBeenCalledWith({
        action: "confirm-order",
        accountId: "acc-1",
        expectedVersion: 2,
        items: [
          { productId: "prod-1", quantity: 2, notes: "Con papas", station: "KITCHEN" },
          { productId: "prod-2", quantity: 1, station: "BAR" },
        ],
      });
    });

    // Draft list clears once confirmed and confirmed orders render in table format.
    await waitFor(() => {
      expect(screen.queryByRole("table", { name: "Listado del pedido borrador pendiente de confirmar" })).toBeNull();
    });

    view.rerender(createElement(FloorServiceWindow, {
      target,
      account: confirmedAccount,
      products,
      waiters,
      restaurantName: "Pepe Café",
      timeZone: "America/Argentina/Buenos_Aires",
      loading: false,
      loadError: null,
      busy: false,
      historical: false,
      canOpen: true,
      allocationVersion: 0,
      conflict: false,
      cashClosed: false,
      onCommand,
      onRefresh: vi.fn(),
    }));

    const pedido1 = screen.getByRole("article", { name: "Pedido 1" });
    expect(within(pedido1).getByText("Milanesa")).toBeTruthy();
    expect(within(pedido1).getByText("Pedido #1")).toBeTruthy();
    fireEvent.click(within(pedido1).getByRole("button", { name: "Entregar Pedido 1" }));
    await waitFor(() => {
      expect(onCommand).toHaveBeenCalledWith({
        action: "deliver-all",
        accountId: "acc-1",
        expectedVersion: 3,
        round: 1,
      });
    });
  });

  it("groups confirmed orders by pedido with 1-click per-pedido delivery and Ajustar exception menu", async () => {
    const multiRoundAccount: ServiceAccountView = {
      ...openAccount,
      version: 5,
      orderedCents: 3110000,
      deliveredCents: 450000,
      pendingQuantity: 3,
      lines: [
        {
          id: "line-r1",
          name: "Coca 2L",
          unitPriceCents: 450000,
          quantity: 1,
          deliveredQuantity: 1,
          cancelledQuantity: 0,
          paidQuantity: 0,
          notes: "",
          kitchenStatus: "SERVED",
          round: 1,
          station: "BAR",
          createdAt: "2026-11-14T00:01:00.000Z",
        },
        {
          id: "line-r2a",
          name: "Hamburguesa",
          unitPriceCents: 1190000,
          quantity: 1,
          deliveredQuantity: 0,
          cancelledQuantity: 0,
          paidQuantity: 0,
          notes: "",
          kitchenStatus: "READY",
          round: 2,
          station: "KITCHEN",
          createdAt: "2026-11-14T00:05:00.000Z",
        },
        {
          id: "line-r2b",
          name: "Fernet con Coca",
          unitPriceCents: 620000,
          quantity: 1,
          deliveredQuantity: 0,
          cancelledQuantity: 0,
          paidQuantity: 0,
          notes: "",
          kitchenStatus: "PENDING",
          round: 2,
          station: "BAR",
          createdAt: "2026-11-14T00:05:00.000Z",
        },
        {
          id: "line-r3",
          name: "Tiramisu",
          unitPriceCents: 850000,
          quantity: 1,
          deliveredQuantity: 0,
          cancelledQuantity: 0,
          paidQuantity: 0,
          notes: "",
          kitchenStatus: "PENDING",
          round: 3,
          station: "KITCHEN",
          createdAt: "2026-11-14T00:10:00.000Z",
        },
      ],
    };
    const onCommand = vi.fn(async () => multiRoundAccount);

    render(createElement(FloorServiceWindow, {
      target,
      account: multiRoundAccount,
      products,
      waiters,
      restaurantName: "Pepe Café",
      timeZone: "America/Argentina/Buenos_Aires",
      loading: false,
      loadError: null,
      busy: false,
      historical: false,
      canOpen: true,
      allocationVersion: 0,
      conflict: false,
      cashClosed: false,
      onCommand,
      onRefresh: vi.fn(),
    }));

    const pedidos = screen.getAllByRole("article", { name: /^Pedido \d+$/ });
    expect(pedidos.map((node) => node.getAttribute("aria-label"))).toEqual(["Pedido 3", "Pedido 2", "Pedido 1"]);

    const pedido1 = screen.getByRole("article", { name: "Pedido 1" });
    const pedido2 = screen.getByRole("article", { name: "Pedido 2" });
    const pedido3 = screen.getByRole("article", { name: "Pedido 3" });

    expect(within(pedido1).getAllByText("Entregado").length).toBeGreaterThanOrEqual(2);
    expect(within(pedido1).queryByRole("button", { name: "Entregar Pedido 1" })).toBeNull();
    expect(within(pedido2).getAllByText("Listo para retirar").length).toBeGreaterThanOrEqual(1);
    expect(within(pedido2).getByText("Por preparar")).toBeTruthy();
    expect(within(pedido2).getByText("Hamburguesa")).toBeTruthy();
    expect(within(pedido2).getByText("Fernet con Coca")).toBeTruthy();
    expect(within(pedido3).getByText("Tiramisu")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Entregar todo" })).toBeTruthy();

    fireEvent.click(within(pedido2).getByRole("button", { name: "Entregar Hamburguesa" }));
    await waitFor(() => {
      expect(onCommand).toHaveBeenCalledWith({
        action: "update-line",
        accountId: "acc-1",
        expectedVersion: 5,
        lineId: "line-r2a",
        deliveredQuantity: 1,
        cancelledQuantity: 0,
      });
    });

    fireEvent.click(within(pedido2).getByRole("button", { name: "Entregar Pedido 2" }));
    await waitFor(() => {
      expect(onCommand).toHaveBeenCalledWith({
        action: "deliver-all",
        accountId: "acc-1",
        expectedVersion: 5,
        round: 2,
      });
    });

    fireEvent.click(within(pedido3).getByRole("button", { name: "Anular uno de Tiramisu" }));
    await waitFor(() => {
      expect(onCommand).toHaveBeenCalledWith({
        action: "update-line",
        accountId: "acc-1",
        expectedVersion: 5,
        lineId: "line-r3",
        deliveredQuantity: 0,
        cancelledQuantity: 1,
      });
    });
  });

  it("allows adding a manual custom product via Otro producto", async () => {
    const onCommand = vi.fn(async () => openAccount);
    render(createElement(FloorServiceWindow, {
      target,
      account: openAccount,
      products,
      waiters,
      restaurantName: "Pepe Café",
      timeZone: "America/Argentina/Buenos_Aires",
      loading: false,
      loadError: null,
      busy: false,
      historical: false,
      canOpen: true,
      allocationVersion: 0,
      conflict: false,
      cashClosed: false,
      onCommand,
      onRefresh: vi.fn(),
    }));

    fireEvent.click(screen.getByRole("button", { name: "Otro producto" }));
    const manualForm = screen.getByRole("form", { name: "Cargar producto manual" });
    fireEvent.change(within(manualForm).getByLabelText("Nombre"), { target: { value: "Copa de vino" } });
    fireEvent.change(within(manualForm).getByLabelText("Precio unitario ($)"), { target: { value: "3500" } });
    fireEvent.change(within(manualForm).getByLabelText("Estación"), { target: { value: "BAR" } });
    fireEvent.click(within(manualForm).getByRole("button", { name: "Agregar a la lista" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirmar pedido y enviar a cocina" }));

    await waitFor(() => {
      expect(onCommand).toHaveBeenCalledWith({
        action: "confirm-order",
        accountId: "acc-1",
        expectedVersion: 2,
        items: [{ name: "Copa de vino", unitPriceCents: 350000, quantity: 1, station: "BAR" }],
      });
    });
  });

  it("tracks draftRemovals when decrementing or removing draft items before confirming", async () => {
    const onCommand = vi.fn(async () => openAccount);
    render(createElement(FloorServiceWindow, {
      target,
      account: openAccount,
      products,
      waiters,
      restaurantName: "Pepe Café",
      timeZone: "America/Argentina/Buenos_Aires",
      loading: false,
      loadError: null,
      busy: false,
      historical: false,
      canOpen: true,
      allocationVersion: 0,
      conflict: false,
      cashClosed: false,
      onCommand,
      onRefresh: vi.fn(),
    }));

    fireEvent.click(screen.getByRole("button", { name: "Agregar Milanesa" }));
    fireEvent.click(screen.getByRole("button", { name: "Agregar Milanesa" }));
    fireEvent.click(screen.getByRole("button", { name: "Agregar Agua sin gas" }));

    fireEvent.click(screen.getByRole("button", { name: "Restar uno de Milanesa" }));
    fireEvent.click(screen.getByRole("button", { name: "Quitar Agua sin gas" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirmar pedido y enviar a cocina" }));

    await waitFor(() => {
      expect(onCommand).toHaveBeenCalledWith({
        action: "confirm-order",
        accountId: "acc-1",
        expectedVersion: 2,
        items: [{ productId: "prod-1", quantity: 1, station: "KITCHEN" }],
        draftRemovals: [
          { productId: "prod-1", name: "Milanesa", unitPriceCents: 1200000, quantity: 1, reason: "DECREMENTED" },
          { productId: "prod-2", name: "Agua sin gas", unitPriceCents: 250000, quantity: 1, reason: "REMOVED" },
        ],
      });
    });
  });

  it("supports partial payment by items and by people without closing prematurely", async () => {
    const deliveredAccount: ServiceAccountView = {
      ...openAccount,
      partySize: 3,
      orderedCents: 150000,
      deliveredCents: 150000,
      remainingCents: 150000,
      lines: [
        {
          id: "line-coca",
          name: "Coca",
          unitPriceCents: 50000,
          quantity: 1,
          deliveredQuantity: 1,
          cancelledQuantity: 0,
          paidQuantity: 0,
          notes: "",
          kitchenStatus: "SERVED",
          round: 1,
          station: "BAR",
          createdAt: "2026-11-14T00:05:00.000Z",
        },
        {
          id: "line-pizza",
          name: "Pizza",
          unitPriceCents: 100000,
          quantity: 1,
          deliveredQuantity: 1,
          cancelledQuantity: 0,
          paidQuantity: 0,
          notes: "",
          kitchenStatus: "SERVED",
          round: 1,
          station: "KITCHEN",
          createdAt: "2026-11-14T00:05:00.000Z",
        },
      ],
    };
    const afterPartial: ServiceAccountView = {
      ...deliveredAccount,
      version: 3,
      paidSubtotalCents: 50000,
      remainingCents: 100000,
      payments: [
        {
          id: "pay-1",
          sequence: 1,
          receiptNumber: "C-acc-1-P1",
          splitMode: "BY_ITEMS",
          payerLabel: "Ana",
          businessDate: "2026-11-14",
          paymentMethod: "CASH",
          subtotalCents: 50000,
          discountCents: 0,
          discountReason: null,
          tipCents: 0,
          totalCents: 50000,
          cashCents: 50000,
          cardCents: 0,
          transferCents: 0,
          items: [{ lineId: "line-coca", name: "Coca", quantity: 1, unitPriceCents: 50000 }],
          paidBy: "u-1",
          paidAt: "2026-11-14T00:30:00.000Z",
        },
      ],
    };
    const onCommand = vi.fn(async () => afterPartial);

    const view = render(createElement(FloorServiceWindow, {
      target,
      account: deliveredAccount,
      products,
      waiters,
      restaurantName: "Pepe Café",
      timeZone: "America/Argentina/Buenos_Aires",
      loading: false,
      loadError: null,
      busy: false,
      historical: false,
      canOpen: true,
      allocationVersion: 0,
      conflict: false,
      cashClosed: false,
      onCommand,
      onRefresh: vi.fn(),
    }));

    fireEvent.click(screen.getByRole("button", { name: "Dividir cuenta" }));
    expect(screen.getAllByRole("button", { name: "Volver al pedido" }).length).toBeGreaterThanOrEqual(1);
    fireEvent.click(screen.getByRole("button", { name: "Sumar uno de Coca al pago" }));
    fireEvent.change(screen.getByLabelText("Etiqueta / Persona que paga (opcional)"), { target: { value: "Ana" } });
    fireEvent.click(screen.getByRole("radio", { name: "Efectivo" }));
    fireEvent.click(screen.getByRole("button", { name: "Registrar pago parcial" }));

    await waitFor(() => {
      expect(onCommand).toHaveBeenCalledWith({
        action: "pay-partial",
        accountId: "acc-1",
        expectedVersion: 2,
        splitMode: "BY_ITEMS",
        payerLabel: "Ana",
        paymentMethod: "CASH",
        items: [{ lineId: "line-coca", quantity: 1 }],
      });
    });

    view.rerender(createElement(FloorServiceWindow, {
      target,
      account: afterPartial,
      products,
      waiters,
      restaurantName: "Pepe Café",
      timeZone: "America/Argentina/Buenos_Aires",
      loading: false,
      loadError: null,
      busy: false,
      historical: false,
      canOpen: true,
      allocationVersion: 0,
      conflict: false,
      cashClosed: false,
      onCommand,
      onRefresh: vi.fn(),
    }));

    expect(screen.getByText(/Pagos registrados \(1\)/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Dividir cuenta" }));
    fireEvent.click(screen.getByRole("tab", { name: "Por personas" }));
    fireEvent.click(screen.getByRole("radio", { name: "Tarjeta" }));
    fireEvent.click(screen.getByRole("button", { name: "Registrar pago parcial" }));

    await waitFor(() => {
      expect(onCommand).toHaveBeenCalledWith(expect.objectContaining({
        action: "pay-partial",
        accountId: "acc-1",
        expectedVersion: 3,
        splitMode: "BY_PEOPLE",
        paymentMethod: "CARD",
        amountCents: 33333,
      }));
    });
  });
});
