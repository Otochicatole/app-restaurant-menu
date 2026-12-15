/** @vitest-environment node */
import { describe, expect, it } from "vitest";
import type { ServiceAccountView } from "@/modules/reservation-management/contracts";
import {
  formatElapsedTime,
  isOccupiedTableState,
  resolveTableVisualState,
  tableStateVisuals,
} from "./floor-table-status";

function makeAccount(overrides: Partial<ServiceAccountView> = {}): ServiceAccountView {
  return {
    id: "acc-1",
    allocationId: "alloc-1",
    reservationId: "res-1",
    roomId: "room-1",
    roomName: "Salón",
    reservationCode: "SALA-1",
    reservationSource: "WALK_IN",
    customerName: "Sin reserva",
    partySize: 4,
    assignedWaiterId: "w-1",
    assignedWaiterName: "Ana",
    version: 1,
    openedAt: "2026-12-15T20:00:00.000Z",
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
    tableIds: ["t-1"],
    tableLabels: ["M1"],
    lines: [],
    orderedCents: 0,
    deliveredCents: 0,
    paidSubtotalCents: 0,
    remainingCents: 0,
    pendingQuantity: 0,
    readyQuantity: 0,
    payments: [],
    auditLogs: [],
    hasAuditAlerts: false,
    auditAlertCount: 0,
    cancellationCount: 0,
    ...overrides,
  };
}

describe("floor-table-status", () => {
  it("resolves all 6 occupied visual states with proper priority", () => {
    expect(resolveTableVisualState(makeAccount())).toBe("open_empty");

    expect(
      resolveTableVisualState(
        makeAccount({
          pendingQuantity: 2,
          lines: [
            {
              id: "l-1",
              name: "Bife",
              unitPriceCents: 1000,
              quantity: 2,
              deliveredQuantity: 0,
              cancelledQuantity: 0,
              paidQuantity: 0,
              notes: "",
              kitchenStatus: "PENDING",
              round: 1,
              station: "KITCHEN",
              createdAt: "2026-12-15T20:02:00.000Z",
            },
          ],
        }),
      ),
    ).toBe("ordered_waiting");

    expect(
      resolveTableVisualState(
        makeAccount({
          pendingQuantity: 2,
          lines: [
            {
              id: "l-1",
              name: "Bife",
              unitPriceCents: 1000,
              quantity: 2,
              deliveredQuantity: 0,
              cancelledQuantity: 0,
              paidQuantity: 0,
              notes: "",
              kitchenStatus: "IN_PREP",
              round: 1,
              station: "KITCHEN",
              createdAt: "2026-12-15T20:02:00.000Z",
            },
          ],
        }),
      ),
    ).toBe("in_prep");

    expect(
      resolveTableVisualState(
        makeAccount({
          pendingQuantity: 0,
          lines: [
            {
              id: "l-1",
              name: "Bife",
              unitPriceCents: 1000,
              quantity: 2,
              deliveredQuantity: 2,
              cancelledQuantity: 0,
              paidQuantity: 0,
              notes: "",
              kitchenStatus: "SERVED",
              round: 1,
              station: "KITCHEN",
              createdAt: "2026-12-15T20:02:00.000Z",
            },
          ],
        }),
      ),
    ).toBe("served");

    // Partial payment overrides served/ordered_waiting
    expect(
      resolveTableVisualState(
        makeAccount({
          pendingQuantity: 1,
          payments: [
            {
              id: "p-1",
              sequence: 1,
              receiptNumber: "N° 00001-P1",
              splitMode: "BY_ITEMS",
              payerLabel: "Ana",
              businessDate: "2026-12-15",
              paymentMethod: "CASH",
              subtotalCents: 1000,
              discountCents: 0,
              discountReason: null,
              tipCents: 0,
              totalCents: 1000,
              cashCents: 1000,
              cardCents: 0,
              transferCents: 0,
              items: [],
              paidBy: "u-1",
              paidAt: "2026-12-15T20:20:00.000Z",
            },
          ],
        }),
      ),
    ).toBe("partial_payment");

    // Ready overrides everything else for urgent kitchen/bar pickup
    expect(
      resolveTableVisualState(
        makeAccount({
          readyQuantity: 1,
          pendingQuantity: 2,
          payments: [
            {
              id: "p-1",
              sequence: 1,
              receiptNumber: "N° 00001-P1",
              splitMode: "BY_ITEMS",
              payerLabel: "Ana",
              businessDate: "2026-12-15",
              paymentMethod: "CASH",
              subtotalCents: 1000,
              discountCents: 0,
              discountReason: null,
              tipCents: 0,
              totalCents: 1000,
              cashCents: 1000,
              cardCents: 0,
              transferCents: 0,
              items: [],
              paidBy: "u-1",
              paidAt: "2026-12-15T20:20:00.000Z",
            },
          ],
        }),
      ),
    ).toBe("ready");
  });

  it("identifies occupied states and provides distinct palette colors", () => {
    expect(isOccupiedTableState("available")).toBe(false);
    expect(isOccupiedTableState("reserved")).toBe(false);
    expect(isOccupiedTableState("open_empty")).toBe(true);
    expect(isOccupiedTableState("ordered_waiting")).toBe(true);
    expect(isOccupiedTableState("in_prep")).toBe(true);
    expect(isOccupiedTableState("ready")).toBe(true);
    expect(isOccupiedTableState("served")).toBe(true);
    expect(isOccupiedTableState("partial_payment")).toBe(true);
    expect(tableStateVisuals.ready.fill).not.toBe(tableStateVisuals.ordered_waiting.fill);
    expect(tableStateVisuals.in_prep.fill).not.toBe(tableStateVisuals.ordered_waiting.fill);
    expect(tableStateVisuals.in_prep.fill).not.toBe(tableStateVisuals.ready.fill);
    expect(tableStateVisuals.served.fill).not.toBe(tableStateVisuals.open_empty.fill);
  });

  it("formats elapsed durations accurately", () => {
    const start = "2026-12-15T20:00:00.000Z";
    expect(formatElapsedTime(start, Date.parse("2026-12-15T20:00:25.000Z"))).toBe("<1m");
    expect(formatElapsedTime(start, Date.parse("2026-12-15T20:28:00.000Z"))).toBe("28m");
    expect(formatElapsedTime(start, Date.parse("2026-12-15T21:05:00.000Z"))).toBe("1h 05m");
  });
});
