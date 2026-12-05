/** Plain lowercase label for the kind of place, e.g. "pizza_restaurant" → "pizzeria". */
const LABELS: Record<string, string> = {
  restaurant: 'restaurant',
  italian_restaurant: 'italian',
  pizza_restaurant: 'pizzeria',
  pizza_delivery: 'pizzeria',
  sandwich_shop: 'sandwiches',
  fast_food_restaurant: 'fast food',
  meal_takeaway: 'takeaway',
  fine_dining_restaurant: 'fine dining',
  coffee_shop: 'coffee',
  cafe: 'café',
  hotel: 'hotel',
}

export function kindLabel(primaryType: string | undefined): string {
  if (!primaryType) return 'restaurant'
  return LABELS[primaryType] ?? primaryType.replace(/_restaurant$/, '').replace(/_shop$/, '').replace(/_/g, ' ')
}
