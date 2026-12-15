import {
  computeStayMinutes,
  type KitchenStation,
  type SalesReportDailyPoint,
  type SalesReportHourlyPoint,
  type SalesReportPaymentBreakdown,
  type SalesReportProductRow,
  type SalesReportRoomRow,
  type SalesReportStationBreakdown,
  type SalesReportView,
  type SalesReportWaiterRow,
  type ServiceAccountView,
  type ServiceCashExpenseView,
} from "../service-contracts";

function addCalendarDays(isoDate: string, days: number): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return date.toISOString().slice(0, 10);
}

function enumerateDates(from: string, to: string): string[] {
  const dates: string[] = [];
  let cursor = from;
  while (cursor <= to && dates.length <= 366) {
    dates.push(cursor);
    cursor = addCalendarDays(cursor, 1);
  }
  return dates;
}

function localHour(iso: string, timeZone: string): number {
  const parsed = Date.parse(iso);
  if (!Number.isFinite(parsed)) return 0;
  try {
    const formatted = new Intl.DateTimeFormat("en-GB", {
      timeZone,
      hour: "2-digit",
      hourCycle: "h23",
    }).format(new Date(parsed));
    const hour = Number.parseInt(formatted, 10);
    return Number.isInteger(hour) && hour >= 0 && hour <= 23 ? hour : 0;
  } catch {
    return new Date(parsed).getUTCHours();
  }
}

export function buildSalesReport({
  restaurantName,
  timeZone,
  today,
  from,
  to,
  receipts,
  expenses,
}: {
  restaurantName: string;
  timeZone: string;
  today: string;
  from: string;
  to: string;
  receipts: readonly ServiceAccountView[];
  expenses: readonly ServiceCashExpenseView[];
}): SalesReportView {
  const dailyMap = new Map<string, SalesReportDailyPoint>();
  for (const date of enumerateDates(from, to)) {
    dailyMap.set(date, { date, totalCents: 0, expensesCents: 0, netCents: 0, receiptCount: 0, guests: 0 });
  }

  const hourlyDistribution: SalesReportHourlyPoint[] = Array.from({ length: 24 }, (_, hour) => ({
    hour,
    label: `${String(hour).padStart(2, "0")}:00`,
    totalCents: 0,
    receiptCount: 0,
  }));

  const paymentBreakdown: SalesReportPaymentBreakdown = {
    cashCents: 0,
    cardCents: 0,
    transferCents: 0,
    cashCount: 0,
    cardCount: 0,
    transferCount: 0,
    splitCount: 0,
  };

  const stationBreakdown: SalesReportStationBreakdown = {
    kitchenUnits: 0,
    kitchenCents: 0,
    barUnits: 0,
    barCents: 0,
  };

  const productMap = new Map<string, { name: string; station: KitchenStation; quantitySold: number; revenueCents: number }>();
  const waiterMap = new Map<string, { waiterName: string; receiptCount: number; totalCents: number; tipCents: number; staySum: number; stayCount: number }>();
  const roomMap = new Map<string, { roomName: string; receiptCount: number; totalCents: number; guests: number; staySum: number; stayCount: number }>();

  let grossSalesCents = 0;
  let discountCents = 0;
  let tipCents = 0;
  let totalCollectedCents = 0;
  let totalGuests = 0;
  let staySum = 0;
  let staySampleCount = 0;
  let cancelledLinesCount = 0;
  let cancelledAmountCents = 0;
  let totalProductRevenueCents = 0;

  for (const receipt of receipts) {
    const total = receipt.totalCents ?? 0;
    const delivered = receipt.deliveredCents ?? 0;
    const discount = receipt.discountCents ?? 0;
    const tip = receipt.tipCents ?? 0;
    const guests = Math.max(0, receipt.partySize ?? 0);

    grossSalesCents += delivered;
    discountCents += discount;
    tipCents += tip;
    totalCollectedCents += total;
    totalGuests += guests;

    const stayMinutes = computeStayMinutes(receipt.openedAt, receipt.closedAt);
    if (stayMinutes !== null) {
      staySum += stayMinutes;
      staySampleCount += 1;
    }

    const dayKey = receipt.businessDate ?? from;
    const daily = dailyMap.get(dayKey);
    if (daily) {
      daily.totalCents += total;
      daily.receiptCount += 1;
      daily.guests += guests;
    }

    const hour = localHour(receipt.closedAt ?? receipt.openedAt, timeZone);
    hourlyDistribution[hour].totalCents += total;
    hourlyDistribution[hour].receiptCount += 1;

    const cash = receipt.cashCents ?? (receipt.paymentMethod === "CASH" ? total : 0);
    const card = receipt.cardCents ?? (receipt.paymentMethod === "CARD" ? total : 0);
    const transfer = receipt.transferCents ?? (receipt.paymentMethod === "TRANSFER_QR" ? total : 0);
    paymentBreakdown.cashCents += cash;
    paymentBreakdown.cardCents += card;
    paymentBreakdown.transferCents += transfer;
    if (receipt.paymentMethod === "CASH") paymentBreakdown.cashCount += 1;
    else if (receipt.paymentMethod === "CARD") paymentBreakdown.cardCount += 1;
    else if (receipt.paymentMethod === "TRANSFER_QR") paymentBreakdown.transferCount += 1;
    else if (receipt.paymentMethod === "SPLIT") paymentBreakdown.splitCount += 1;

    const waiterName = receipt.assignedWaiterName?.trim() || "Sin asignar";
    const waiter = waiterMap.get(waiterName) ?? {
      waiterName,
      receiptCount: 0,
      totalCents: 0,
      tipCents: 0,
      staySum: 0,
      stayCount: 0,
    };
    waiter.receiptCount += 1;
    waiter.totalCents += total;
    waiter.tipCents += tip;
    if (stayMinutes !== null) {
      waiter.staySum += stayMinutes;
      waiter.stayCount += 1;
    }
    waiterMap.set(waiterName, waiter);

    const roomName = receipt.roomName?.trim() || "Salón";
    const room = roomMap.get(roomName) ?? {
      roomName,
      receiptCount: 0,
      totalCents: 0,
      guests: 0,
      staySum: 0,
      stayCount: 0,
    };
    room.receiptCount += 1;
    room.totalCents += total;
    room.guests += guests;
    if (stayMinutes !== null) {
      room.staySum += stayMinutes;
      room.stayCount += 1;
    }
    roomMap.set(roomName, room);

    for (const line of receipt.lines) {
      if (line.cancelledQuantity > 0) {
        cancelledLinesCount += line.cancelledQuantity;
        cancelledAmountCents += line.cancelledQuantity * line.unitPriceCents;
      }
      if (line.deliveredQuantity <= 0) continue;
      const lineRevenue = line.deliveredQuantity * line.unitPriceCents;
      const station: KitchenStation = line.station === "BAR" ? "BAR" : "KITCHEN";
      totalProductRevenueCents += lineRevenue;
      if (station === "BAR") {
        stationBreakdown.barUnits += line.deliveredQuantity;
        stationBreakdown.barCents += lineRevenue;
      } else {
        stationBreakdown.kitchenUnits += line.deliveredQuantity;
        stationBreakdown.kitchenCents += lineRevenue;
      }

      const productKey = `${station}::${line.name.trim().toLowerCase()}`;
      const existing = productMap.get(productKey) ?? {
        name: line.name.trim(),
        station,
        quantitySold: 0,
        revenueCents: 0,
      };
      existing.quantitySold += line.deliveredQuantity;
      existing.revenueCents += lineRevenue;
      productMap.set(productKey, existing);
    }
  }

  let expensesCents = 0;
  for (const expense of expenses) {
    expensesCents += expense.amountCents;
    const daily = dailyMap.get(expense.businessDate);
    if (daily) {
      daily.expensesCents += expense.amountCents;
    }
  }

  const dailySeries = [...dailyMap.values()].map((point) => ({
    ...point,
    netCents: point.totalCents - point.expensesCents,
  }));

  const receiptCount = receipts.length;
  const averageTicketCents = receiptCount > 0 ? Math.round(totalCollectedCents / receiptCount) : 0;
  const averagePerGuestCents = totalGuests > 0 ? Math.round(totalCollectedCents / totalGuests) : 0;
  const averageStayMinutes = staySampleCount > 0 ? Math.round(staySum / staySampleCount) : null;

  const topProducts: SalesReportProductRow[] = [...productMap.values()]
    .sort((a, b) => b.revenueCents - a.revenueCents || b.quantitySold - a.quantitySold || a.name.localeCompare(b.name, "es-AR"))
    .map((entry) => ({
      ...entry,
      sharePercent: totalProductRevenueCents > 0 ? Math.round((entry.revenueCents / totalProductRevenueCents) * 1000) / 10 : 0,
    }));

  const byWaiter: SalesReportWaiterRow[] = [...waiterMap.values()]
    .sort((a, b) => b.totalCents - a.totalCents || b.receiptCount - a.receiptCount)
    .map((entry) => ({
      waiterName: entry.waiterName,
      receiptCount: entry.receiptCount,
      totalCents: entry.totalCents,
      tipCents: entry.tipCents,
      averageTicketCents: entry.receiptCount > 0 ? Math.round(entry.totalCents / entry.receiptCount) : 0,
      averageStayMinutes: entry.stayCount > 0 ? Math.round(entry.staySum / entry.stayCount) : null,
    }));

  const byRoom: SalesReportRoomRow[] = [...roomMap.values()]
    .sort((a, b) => b.totalCents - a.totalCents || b.receiptCount - a.receiptCount)
    .map((entry) => ({
      roomName: entry.roomName,
      receiptCount: entry.receiptCount,
      totalCents: entry.totalCents,
      guests: entry.guests,
      averageStayMinutes: entry.stayCount > 0 ? Math.round(entry.staySum / entry.stayCount) : null,
    }));

  return {
    today,
    from,
    to,
    timeZone,
    restaurantName,
    kpis: {
      grossSalesCents,
      discountCents,
      tipCents,
      totalCollectedCents,
      expensesCents,
      netResultCents: totalCollectedCents - expensesCents,
      receiptCount,
      totalGuests,
      averageTicketCents,
      averagePerGuestCents,
      averageStayMinutes,
      staySampleCount,
      cancelledLinesCount,
      cancelledAmountCents,
    },
    paymentBreakdown,
    stationBreakdown,
    dailySeries,
    hourlyDistribution,
    topProducts,
    byWaiter,
    byRoom,
  };
}
