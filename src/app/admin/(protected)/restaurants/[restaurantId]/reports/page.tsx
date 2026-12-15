import type { Metadata } from "next";
import { restaurantToday } from "@/modules/floor-management/contracts";
import { SalesReportsScreen } from "@/modules/reservation-management/ui";
import { hasRestaurantFeature, requireRestaurantContext } from "@/modules/restaurant-management/server";
import { FeatureLockedScreen } from "@/ui/admin/FeatureLockedScreen";

export const metadata: Metadata = { title: "Reportes de ventas" };

export default async function ReportsPage({ params }: { params: Promise<{ restaurantId: string }> }) {
  const { restaurantId, restaurant } = await requireRestaurantContext((await params).restaurantId);
  if (!hasRestaurantFeature(restaurant, "floorManagement")) {
    return <FeatureLockedScreen restaurant={restaurant} feature="floorManagement" />;
  }
  return (
    <SalesReportsScreen
      restaurantId={restaurantId}
      restaurantName={restaurant.name}
      timeZone={restaurant.timeZone}
      initialToday={restaurantToday(restaurant.timeZone)}
    />
  );
}
