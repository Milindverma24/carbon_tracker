import { Car, Zap, UtensilsCrossed, ShoppingBag } from 'lucide-react';

/** Mirrors the backend's emission_factors seed data; replaced by live values when available. */
export const FALLBACK_FACTORS = {
  FLIGHT_SHORT_HAUL: 0.15,
  FLIGHT_LONG_HAUL: 0.12,
  CAR_PETROL: 0.18,
  CAR_DIESEL: 0.17,
  CAR_ELECTRIC: 0.05,
  BUS: 0.08,
  TRAIN: 0.04,
  ELECTRICITY_GRID: 0.45,
  ELECTRICITY_SOLAR: 0.05,
  MEAL_VEGAN: 0.5,
  MEAL_VEGETARIAN: 1.2,
  MEAL_MEAT: 3.0,
  MEAL_FISH: 1.8,
  SHOPPING_CLOTHING: 15.0,
  SHOPPING_ELECTRONICS: 80.0,
  SHOPPING_FURNITURE: 50.0,
  SHOPPING_GENERAL: 2.0,
};

export const CATEGORIES = {
  TRANSPORT: {
    label: 'Transport',
    color: '#3A6EA5',
    icon: Car,
    activities: [
      { type: 'CAR_PETROL', label: 'Petrol car', unit: 'km' },
      { type: 'CAR_DIESEL', label: 'Diesel car', unit: 'km' },
      { type: 'CAR_ELECTRIC', label: 'Electric car', unit: 'km' },
      { type: 'BUS', label: 'Bus', unit: 'km' },
      { type: 'TRAIN', label: 'Train or metro', unit: 'km' },
      { type: 'FLIGHT_SHORT_HAUL', label: 'Flight under 3 hours', unit: 'km' },
      { type: 'FLIGHT_LONG_HAUL', label: 'Flight over 3 hours', unit: 'km' },
    ],
  },
  ELECTRICITY: {
    label: 'Electricity',
    color: '#C8732B',
    icon: Zap,
    activities: [
      { type: 'ELECTRICITY_GRID', label: 'Grid electricity', unit: 'kWh' },
      { type: 'ELECTRICITY_SOLAR', label: 'Solar electricity', unit: 'kWh' },
    ],
  },
  FOOD: {
    label: 'Food',
    color: '#3F8F5A',
    icon: UtensilsCrossed,
    activities: [
      { type: 'MEAL_VEGAN', label: 'Vegan meal', unit: 'meals' },
      { type: 'MEAL_VEGETARIAN', label: 'Vegetarian meal', unit: 'meals' },
      { type: 'MEAL_FISH', label: 'Meal with fish', unit: 'meals' },
      { type: 'MEAL_MEAT', label: 'Meal with meat', unit: 'meals' },
    ],
  },
  SHOPPING: {
    label: 'Shopping',
    color: '#8A5A9E',
    icon: ShoppingBag,
    activities: [
      { type: 'SHOPPING_CLOTHING', label: 'Clothing', unit: 'items' },
      { type: 'SHOPPING_ELECTRONICS', label: 'Electronics', unit: 'items' },
      { type: 'SHOPPING_FURNITURE', label: 'Furniture', unit: 'items' },
      { type: 'SHOPPING_GENERAL', label: 'Other goods', unit: 'kg' },
    ],
  },
};

export const CATEGORY_KEYS = Object.keys(CATEGORIES);

export const ACTIVITIES = Object.fromEntries(
  CATEGORY_KEYS.flatMap((category) =>
    CATEGORIES[category].activities.map((a) => [a.type, { ...a, category }]),
  ),
);

/** Lower-carbon activity → the usual higher-carbon choice it replaces (matches backend RewardRules). */
export const REFERENCE_ACTIVITY = {
  BUS: 'CAR_PETROL',
  TRAIN: 'CAR_PETROL',
  CAR_ELECTRIC: 'CAR_PETROL',
  CAR_DIESEL: 'CAR_PETROL',
  ELECTRICITY_SOLAR: 'ELECTRICITY_GRID',
  MEAL_VEGAN: 'MEAL_MEAT',
  MEAL_VEGETARIAN: 'MEAL_MEAT',
  MEAL_FISH: 'MEAL_MEAT',
};

export function activityLabel(type) {
  return ACTIVITIES[type]?.label ?? type?.replaceAll('_', ' ').toLowerCase() ?? '';
}

export function categoryMeta(category) {
  return CATEGORIES[category] ?? { label: category, color: '#6B7A73', icon: ShoppingBag, activities: [] };
}

export function avoidedFor(type, quantity, factors) {
  const ref = REFERENCE_ACTIVITY[type];
  if (!ref || factors[ref] == null || factors[type] == null) return 0;
  return Math.max(0, quantity * (factors[ref] - factors[type]));
}
