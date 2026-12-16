// Mirrors backend RewardRules
export const LEVELS = [
  { index: 1, name: 'Seedling', min: 0 },
  { index: 2, name: 'Sprout', min: 200 },
  { index: 3, name: 'Sapling', min: 500 },
  { index: 4, name: 'Young tree', min: 1000 },
  { index: 5, name: 'Grove', min: 2000 },
  { index: 6, name: 'Woodland', min: 4000 },
  { index: 7, name: 'Old-growth forest', min: 7500 },
];

export const POINTS = {
  perActiveDay: 10,
  perKgAvoided: 5,
  perGoal: 100,
};
