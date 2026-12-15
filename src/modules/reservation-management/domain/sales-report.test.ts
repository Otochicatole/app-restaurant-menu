/** @vitest-environment node */
import { describe, expect, it } from "vitest";
import type { ServiceAccountView, ServiceCashExpenseView } from "../service-contracts";
import { buildSalesReport } from "./sales-report";

function makeClosedAccount(overrides: Partial<ServiceAccountView> = {}): ServiceAccountView {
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
    version: 3,
    openedAt: "2026-12-15T23:00:00.000Z", // 20:00 ART
    closedAt: "2026-12-16T00:00:00.000Z", // 21:00 ART (60 min)
    businessDate: "2026-12-15",
    paymentMethod: "CASH",
    totalCents: 10_000,
    receiptNumber: "N° 00001",
    tipCents: 1_000,
    discountCents: 0,
    discountReason: null,
    cashCents: 10_000,
    cardCents: 0,
    transferCents: 0,
    tableIds: ["t-1"],
    tableLabels: ["M1"],
    lines: [
      {
        id: "l-1",
        name: "Milanesa",
        unitPriceCents: 5_000,
        quantity: 2,
        deliveredQuantity: 2,
        cancelledQuantity: 0,
        paidQuantity: 2,
        notes: "",
        kitchenStatus: "SERVED",
        round: 1,
        station: "KITCHEN",
        createdAt: "2026-12-15T23:05:00.000Z",
      },
    ],
    orderedCents: 10_000,
    deliveredCents: 10_000,
    paidSubtotalCents: 10_000,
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

describe("buildSalesReport", () => {
  it("computes KPIs, gap-free daily series, hourly distribution, products, waiters, and stay duration", () => {
    const receipts: ServiceAccountView[] = [
      makeClosedAccount({ id: "acc-1" }),
      makeClosedAccount({
        id: "acc-2",
        roomName: "Terraza",
        assignedWaiterName: "Bruno",
        partySize: 2,
        openedAt: "2026-12-17T00:00:00.000Z",
        closedAt: "2026-12-17T00:30:00.000Z", // 21:30 ART on 2026-12-16 (30 min)
        businessDate: "2026-12-16",
        paymentMethod: "CARD",
        totalCents: 5_000,
        tipCents: 0,
        discountCents: 500,
        cashCents: 0,
        cardCents: 5_000,
        lines: [
          {
            id: "l-2",
            name: "Limonada",
            unitPriceCents: 2_500,
            quantity: 3,
            deliveredQuantity: 2,
            cancelledQuantity: 1,
            paidQuantity: 2,
            notes: "",
            kitchenStatus: "SERVED",
            round: 1,
            station: "BAR",
            createdAt: "2026-12-17T00:05:00.000Z",
          },
        ],
        deliveredCents: 5_000,
      }),
    ];

    const expenses: ServiceCashExpenseView[] = [
      {
        id: "exp-1",
        restaurantId: "rest-1",
        businessDate: "2026-12-15",
        category: "SUPPLIER_PAYMENT",
        paymentMethod: "CASH",
        amountCents: 3_000,
        notes: "Hielo",
        supplierName: "Hielos Sur",
        actorId: "admin-1",
        createdAt: "2026-12-15T18:00:00.000Z",
      },
    ];

    const report = buildSalesReport({
      restaurantName: "Pepe Café",
      timeZone: "America/Argentina/Buenos_Aires",
      today: "2026-12-17",
      from: "2026-12-15",
      to: "2026-12-17",
      receipts,
      expenses,
    });

    expect(report.kpis).toMatchObject({
      grossSalesCents: 15_000,
      discountCents: 500,
      tipCents: 1_000,
      totalCollectedCents: 15_000,
      expensesCents: 3_000,
      netResultCents: 12_000,
      receiptCount: 2,
      totalGuests: 6,
      averageTicketCents: 7_500,
      averagePerGuestCents: 2_500,
      averageStayMinutes: 45,
      staySampleCount: 2,
      cancelledLinesCount: 1,
      cancelledAmountCents: 2_500,
    });

    expect(report.dailySeries).toEqual([
      { date: "2026-12-15", totalCents: 10_000, expensesCents: 3_000, netCents: 7_000, receiptCount: 1, guests: 4 },
      { date: "2026-12-16", totalCents: 5_000, expensesCents: 0, netCents: 5_000, receiptCount: 1, guests: 2 },
      { date: "2026-12-17", totalCents: 0, expensesCents: 0, netCents: 0, receiptCount: 0, guests: 0 },
    ]);

    expect(report.hourlyDistribution[21]).toEqual({
      hour: 21,
      label: "21:00",
      totalCents: 15_000,
      receiptCount: 2,
    });

    expect(report.stationBreakdown).toEqual({
      kitchenUnits: 2,
      kitchenCents: 10_000,
      barUnits: 2,
      barCents: 5_000,
    });

    expect(report.topProducts[0]).toMatchObject({
      name: "Milanesa",
      station: "KITCHEN",
      quantitySold: 2,
      revenueCents: 10_000,
    });

    expect(report.byWaiter.map((w) => w.waiterName)).toEqual(["Ana", "Bruno"]);
    expect(report.byRoom.map((r) => r.roomName)).toEqual(["Salón", "Terraza"]);
  });
});
