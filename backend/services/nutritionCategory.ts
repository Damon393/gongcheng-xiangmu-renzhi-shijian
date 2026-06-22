import { z } from 'zod';

export const nutritionCategorySchema = z.enum([
  'grain',
  'protein',
  'vegetable',
  'fruit',
  'dairy',
  'fat',
  'other',
]);

export type NutritionCategory = z.infer<typeof nutritionCategorySchema>;

const CATEGORY_KEYWORDS: Record<Exclude<NutritionCategory, 'other'>, string[]> = {
  grain: [
    'grain', 'cereal', 'rice', 'quinoa', 'oat', 'wheat', 'bread', 'noodle',
    'pasta', 'flour', 'corn', 'barley', 'millet', '谷物', '主食', '米', '面',
    '麦', '玉米', '藜麦',
  ],
  protein: [
    'meat', 'poultry', 'chicken', 'beef', 'pork', 'fish', 'seafood', 'egg',
    'tofu', 'bean', '肉', '鸡', '牛', '猪', '鱼', '虾', '蛋', '豆腐', '豆类',
  ],
  vegetable: [
    'vegetable', 'greens', 'broccoli', 'tomato', 'potato', 'lettuce',
    'cucumber', 'spinach', '蔬菜', '青菜', '西兰花', '番茄', '土豆', '黄瓜',
    '生菜', '菠菜',
  ],
  fruit: [
    'fruit', 'apple', 'banana', 'orange', 'berry', 'avocado', '水果', '苹果',
    '香蕉', '橙', '莓', '牛油果',
  ],
  dairy: [
    'dairy', 'milk', 'yogurt', 'cheese', 'cream', '乳制品', '牛奶', '酸奶',
    '奶酪', '芝士', '奶油',
  ],
  fat: [
    'oil', 'fat', 'butter', 'nut', 'seed', 'mayonnaise', '油', '黄油', '坚果',
    '芝麻', '蛋黄酱', '沙拉酱',
  ],
};

export const isNutritionCategory = (value: unknown): value is NutritionCategory =>
  nutritionCategorySchema.safeParse(value).success;

export const inferNutritionCategory = (
  text: string,
  macros?: { protein: number; fat: number; carbs: number },
  fallback: NutritionCategory = 'other'
): NutritionCategory => {
  const normalized = text.trim().toLowerCase();
  for (const [category, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
    if (keywords.some((keyword) => normalized.includes(keyword))) {
      return category as NutritionCategory;
    }
  }

  if (macros) {
    if (macros.fat >= 35) return 'fat';
    if (macros.protein >= 15 && macros.protein >= macros.carbs * 0.7) return 'protein';
    if (macros.carbs >= 25) return 'grain';
  }

  return fallback;
};
