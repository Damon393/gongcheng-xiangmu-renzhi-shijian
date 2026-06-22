import axios from 'axios';
import { calculatePer100Energy } from './nutritionMath';

type FoodDataCentralNutrient = {
  nutrientId?: number;
  nutrientName?: string;
  nutrientNumber?: string;
  unitName?: string;
  value?: number;
};

type FoodDataCentralFood = {
  fdcId?: number;
  description?: string;
  dataType?: string;
  score?: number;
  foodCategory?: string;
  foodNutrients?: FoodDataCentralNutrient[];
};

export type FoodDataCentralMatch = {
  displayName: string;
  protein: number;
  fat: number;
  carbs: number;
  energyPer100g: number;
  confidence: number;
  referenceId: string;
  assumptions: string[];
  foodCategory?: string;
};

const round1 = (value: number) => Math.round(value * 10) / 10;

const findNutrient = (
  nutrients: FoodDataCentralNutrient[],
  nutrientNumbers: string[],
  names: string[],
  unitName?: string
) => {
  const nutrient = nutrients.find((item) => {
    const normalizedUnit = item.unitName?.toUpperCase();
    return (
      typeof item.value === 'number' &&
      (!unitName || normalizedUnit === unitName) &&
      (
        (item.nutrientNumber && nutrientNumbers.includes(item.nutrientNumber)) ||
        (item.nutrientName && names.includes(item.nutrientName.toLowerCase()))
      )
    );
  });

  return nutrient?.value;
};

export const parseFoodDataCentralFood = (
  food: FoodDataCentralFood
): FoodDataCentralMatch | null => {
  if (!food.fdcId || !food.description || !Array.isArray(food.foodNutrients)) {
    return null;
  }

  const nutrients = food.foodNutrients;
  const protein = findNutrient(nutrients, ['1003'], ['protein']) ?? 0;
  const fat =
    findNutrient(nutrients, ['1004'], ['total lipid (fat)', 'fat']) ?? 0;
  const carbs =
    findNutrient(
      nutrients,
      ['1005'],
      ['carbohydrate, by difference', 'carbohydrate']
    ) ?? 0;
  const energy =
    findNutrient(
      nutrients,
      ['1008', '2047', '2048'],
      [
        'energy',
        'energy (atwater general factors)',
        'energy (atwater specific factors)',
      ],
      'KCAL'
    ) ?? calculatePer100Energy({ protein, fat, carbs });

  if (
    ![protein, fat, carbs, energy].every((value) => Number.isFinite(value)) ||
    energy <= 0 ||
    energy > 1000 ||
    protein < 0 ||
    fat < 0 ||
    carbs < 0 ||
    protein > 100 ||
    fat > 100 ||
    carbs > 100
  ) {
    return null;
  }

  const dataType = food.dataType || 'FoodData Central';
  const confidence =
    dataType === 'Foundation' || dataType === 'SR Legacy'
      ? 0.94
      : dataType.includes('Survey')
        ? 0.9
        : 0.82;

  return {
    displayName: food.description,
    protein: round1(protein),
    fat: round1(fat),
    carbs: round1(carbs),
    energyPer100g: Math.round(energy),
    confidence,
    referenceId: `USDA FDC ${food.fdcId}`,
    assumptions: [`匹配 USDA FoodData Central：${food.description}`],
    foodCategory: food.foodCategory,
  };
};

export const searchFoodDataCentral = async (
  query: string
): Promise<FoodDataCentralMatch | null> => {
  const apiKey = process.env.USDA_FDC_API_KEY;
  if (!apiKey) {
    return null;
  }

  const response = await axios.post(
    `https://api.nal.usda.gov/fdc/v1/foods/search?api_key=${encodeURIComponent(apiKey)}`,
    {
      query,
      pageSize: 5,
      dataType: ['Foundation', 'SR Legacy', 'Survey (FNDDS)', 'Branded'],
    },
    {
      timeout: Number(process.env.NUTRITION_API_TIMEOUT_MS) || 6000,
    }
  );

  const foods = Array.isArray(response.data?.foods)
    ? response.data.foods as FoodDataCentralFood[]
    : [];

  for (const food of foods) {
    const parsed = parseFoodDataCentralFood(food);
    if (parsed) {
      return parsed;
    }
  }

  return null;
};
