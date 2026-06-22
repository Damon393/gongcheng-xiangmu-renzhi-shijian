export type NutritionInput = {
  weight: number;
  protein: number;
  fat: number;
  carbs: number;
  energyPer100g?: number | null;
};

const asNonNegativeNumber = (value: number) =>
  Number.isFinite(value) ? Math.max(0, value) : 0;

const round1 = (value: number) => Math.round(value * 10) / 10;

export const calculatePer100Energy = (input: Pick<NutritionInput, 'protein' | 'fat' | 'carbs'>) =>
  4 * asNonNegativeNumber(input.protein) +
  9 * asNonNegativeNumber(input.fat) +
  4 * asNonNegativeNumber(input.carbs);

export const resolveEnergyPer100g = (input: Pick<NutritionInput, 'protein' | 'fat' | 'carbs' | 'energyPer100g'>) =>
  typeof input.energyPer100g === 'number' && Number.isFinite(input.energyPer100g)
    ? asNonNegativeNumber(input.energyPer100g)
    : calculatePer100Energy(input);

export const calculateServingEnergy = (input: NutritionInput) =>
  Math.round(resolveEnergyPer100g(input) * asNonNegativeNumber(input.weight) / 100);

export const calculateServingMacros = (input: NutritionInput) => {
  const ratio = asNonNegativeNumber(input.weight) / 100;

  return {
    protein: round1(asNonNegativeNumber(input.protein) * ratio),
    fat: round1(asNonNegativeNumber(input.fat) * ratio),
    carbs: round1(asNonNegativeNumber(input.carbs) * ratio),
  };
};
