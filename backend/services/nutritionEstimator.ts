import { calculatePer100Energy } from './nutritionMath';
import {
  isNutritionCategory,
  NutritionCategory,
} from './nutritionCategory';

export type NutritionEstimate = {
  category: NutritionCategory;
  protein: number;
  fat: number;
  carbs: number;
  energyPer100g: number;
  confidence: number;
  source: 'preset' | 'fuzzy-preset' | 'category-default' | 'cache';
  matchedKeyword?: string;
  variantApplied?: string;
};

type NutritionPreset = {
  keywords: string[];
  category?: NutritionCategory;
  protein: number;
  fat: number;
  carbs: number;
  energyPer100g?: number;
  confidence: number;
};

const PRESETS: NutritionPreset[] = [
  { keywords: ['egg fried rice', 'fried rice', '蛋炒饭', '炒饭'], category: 'grain', protein: 4.3, fat: 5.2, carbs: 22.0, energyPer100g: 154, confidence: 0.86 },
  { keywords: ['cooked rice', 'rice', '米饭', '白米饭'], category: 'grain', protein: 2.6, fat: 0.3, carbs: 25.9, energyPer100g: 116, confidence: 0.95 },
  { keywords: ['porridge', '粥', '小米粥'], category: 'grain', protein: 1.8, fat: 0.2, carbs: 13.7, energyPer100g: 63, confidence: 0.92 },
  { keywords: ['instant noodle', '方便面', '泡面'], category: 'grain', protein: 9.5, fat: 19.0, carbs: 61.0, energyPer100g: 472, confidence: 0.88 },
  { keywords: ['noodle', '面条', '挂面', '拉面', '意面', 'pasta'], category: 'grain', protein: 4.5, fat: 1.2, carbs: 27.0, energyPer100g: 137, confidence: 0.9 },
  { keywords: ['whole wheat bread', '全麦面包'], category: 'grain', protein: 12.0, fat: 3.5, carbs: 43.0, energyPer100g: 247, confidence: 0.91 },
  { keywords: ['bread', '面包', '吐司', '法棍', '汉堡胚'], category: 'grain', protein: 8.9, fat: 3.2, carbs: 49.0, energyPer100g: 261, confidence: 0.92 },
  { keywords: ['oat', '燕麦', '麦片'], category: 'grain', protein: 12.3, fat: 6.1, carbs: 62.0, energyPer100g: 352, confidence: 0.9 },
  { keywords: ['dumpling', '饺子', '馄饨'], category: 'grain', protein: 7.1, fat: 5.0, carbs: 31.4, energyPer100g: 199, confidence: 0.82 },
  { keywords: ['pizza', '披萨'], category: 'grain', protein: 11.0, fat: 10.0, carbs: 33.0, energyPer100g: 266, confidence: 0.8 },
  { keywords: ['cake', '蛋糕', '奶油蛋糕'], category: 'grain', protein: 5.7, fat: 12.1, carbs: 45.2, energyPer100g: 312, confidence: 0.8 },
  { keywords: ['cookie', '饼干'], category: 'grain', protein: 6.7, fat: 18.0, carbs: 68.0, energyPer100g: 461, confidence: 0.84 },
  { keywords: ['chicken breast', '鸡胸肉'], category: 'protein', protein: 23.0, fat: 1.9, carbs: 0, energyPer100g: 110, confidence: 0.97 },
  { keywords: ['chicken thigh', '鸡腿'], category: 'protein', protein: 18.2, fat: 13.0, carbs: 0, energyPer100g: 190, confidence: 0.88 },
  { keywords: ['chicken', '鸡肉'], category: 'protein', protein: 20.3, fat: 9.4, carbs: 0, energyPer100g: 166, confidence: 0.86 },
  { keywords: ['beef steak', 'steak', '牛排'], category: 'protein', protein: 20.1, fat: 10.2, carbs: 0, energyPer100g: 172, confidence: 0.86 },
  { keywords: ['beef', '牛肉'], category: 'protein', protein: 20.1, fat: 10.2, carbs: 0, energyPer100g: 172, confidence: 0.84 },
  { keywords: ['pork tenderloin', '里脊'], category: 'protein', protein: 20.5, fat: 6.2, carbs: 0, energyPer100g: 142, confidence: 0.9 },
  { keywords: ['pork', '猪肉'], category: 'protein', protein: 17.9, fat: 20.3, carbs: 0, energyPer100g: 254, confidence: 0.82 },
  { keywords: ['salmon', '三文鱼'], category: 'protein', protein: 20.4, fat: 13.4, carbs: 0, energyPer100g: 208, confidence: 0.93 },
  { keywords: ['cod', '鳕鱼'], category: 'protein', protein: 17.8, fat: 0.7, carbs: 0, energyPer100g: 82, confidence: 0.93 },
  { keywords: ['fish', '鱼'], category: 'protein', protein: 20.0, fat: 6.0, carbs: 0, energyPer100g: 134, confidence: 0.68 },
  { keywords: ['shrimp', '虾'], category: 'protein', protein: 19.0, fat: 0.8, carbs: 1.5, energyPer100g: 89, confidence: 0.94 },
  { keywords: ['tofu', '豆腐'], category: 'protein', protein: 8.1, fat: 4.2, carbs: 1.9, energyPer100g: 76, confidence: 0.92 },
  { keywords: ['egg', '鸡蛋'], category: 'protein', protein: 12.6, fat: 10.6, carbs: 1.1, energyPer100g: 143, confidence: 0.96 },
  { keywords: ['milk', '牛奶'], category: 'dairy', protein: 3.2, fat: 3.6, carbs: 4.8, energyPer100g: 64, confidence: 0.95 },
  { keywords: ['yogurt', '酸奶'], category: 'dairy', protein: 3.5, fat: 3.2, carbs: 12.0, energyPer100g: 91, confidence: 0.88 },
  { keywords: ['cheese', '奶酪', '芝士'], category: 'dairy', protein: 22.9, fat: 27.4, carbs: 3.4, energyPer100g: 352, confidence: 0.88 },
  { keywords: ['ice cream', '冰淇淋'], category: 'dairy', protein: 3.5, fat: 11.0, carbs: 24.0, energyPer100g: 207, confidence: 0.82 },
  { keywords: ['french fries', 'fries', '薯条'], category: 'other', protein: 3.4, fat: 15.0, carbs: 41.0, energyPer100g: 312, confidence: 0.9 },
  { keywords: ['broccoli', '西兰花'], category: 'vegetable', protein: 2.8, fat: 0.4, carbs: 6.6, energyPer100g: 34, confidence: 0.95 },
  { keywords: ['tomato', '番茄', '西红柿'], category: 'vegetable', protein: 0.9, fat: 0.2, carbs: 3.9, energyPer100g: 18, confidence: 0.94 },
  { keywords: ['potato', '土豆'], category: 'vegetable', protein: 2.0, fat: 0.1, carbs: 17.0, energyPer100g: 77, confidence: 0.9 },
  { keywords: ['cucumber', '黄瓜'], category: 'vegetable', protein: 0.7, fat: 0.1, carbs: 3.6, energyPer100g: 15, confidence: 0.94 },
  { keywords: ['lettuce', '生菜'], category: 'vegetable', protein: 1.4, fat: 0.2, carbs: 2.9, energyPer100g: 15, confidence: 0.94 },
  { keywords: ['apple', '苹果'], category: 'fruit', protein: 0.3, fat: 0.2, carbs: 13.8, energyPer100g: 52, confidence: 0.96 },
  { keywords: ['banana', '香蕉'], category: 'fruit', protein: 1.1, fat: 0.3, carbs: 22.8, energyPer100g: 89, confidence: 0.96 },
  { keywords: ['orange', '橙子'], category: 'fruit', protein: 0.9, fat: 0.1, carbs: 11.8, energyPer100g: 47, confidence: 0.94 },
  { keywords: ['avocado', '牛油果'], category: 'fruit', protein: 2.0, fat: 14.7, carbs: 8.5, energyPer100g: 160, confidence: 0.9 },
  { keywords: ['strawberry', '草莓'], category: 'fruit', protein: 0.7, fat: 0.3, carbs: 7.7, energyPer100g: 32, confidence: 0.94 },
  { keywords: ['cola', '可乐'], category: 'other', protein: 0, fat: 0, carbs: 10.6, energyPer100g: 42, confidence: 0.92 },
  { keywords: ['peanut', '花生'], category: 'fat', protein: 25.8, fat: 49.2, carbs: 16.1, energyPer100g: 567, confidence: 0.91 },
  { keywords: ['sesame dressing', 'sesame paste', '芝麻酱'], category: 'fat', protein: 19.2, fat: 52.7, carbs: 21.2, energyPer100g: 630, confidence: 0.9 },
  { keywords: ['mayonnaise', 'mayo', '蛋黄酱', '沙拉酱'], category: 'fat', protein: 1.0, fat: 75.0, carbs: 2.0, energyPer100g: 680, confidence: 0.9 },
  { keywords: ['chili oil', '辣椒油', '红油'], category: 'fat', protein: 0, fat: 90, carbs: 1.0, energyPer100g: 810, confidence: 0.88 },
  { keywords: ['olive oil', '橄榄油'], category: 'fat', protein: 0, fat: 100, carbs: 0, energyPer100g: 884, confidence: 0.99 },
  { keywords: ['cooking oil', 'vegetable oil', '食用油', '植物油', '炒菜油'], category: 'fat', protein: 0, fat: 100, carbs: 0, energyPer100g: 884, confidence: 0.98 },
  { keywords: ['sesame oil', '香油'], category: 'fat', protein: 0, fat: 100, carbs: 0, energyPer100g: 884, confidence: 0.98 },
  { keywords: ['butter', '黄油'], category: 'fat', protein: 0.9, fat: 81.1, carbs: 0.1, energyPer100g: 717, confidence: 0.96 },
  { keywords: ['soy sauce', '酱油', '生抽', '老抽'], category: 'other', protein: 5.6, fat: 0.1, carbs: 5.6, energyPer100g: 53, confidence: 0.9 },
  { keywords: ['oyster sauce', '蚝油'], category: 'other', protein: 3.8, fat: 0.3, carbs: 12.0, energyPer100g: 70, confidence: 0.86 },
  { keywords: ['ketchup', '番茄酱'], category: 'other', protein: 1.3, fat: 0.2, carbs: 25.8, energyPer100g: 112, confidence: 0.9 },
  { keywords: ['vinegar', '醋', '陈醋', '米醋'], category: 'other', protein: 0, fat: 0, carbs: 0.9, energyPer100g: 18, confidence: 0.92 },
  { keywords: ['sugar', '白糖', '砂糖', '糖'], category: 'other', protein: 0, fat: 0, carbs: 100, energyPer100g: 400, confidence: 0.99 },
  { keywords: ['salt', '盐'], category: 'other', protein: 0, fat: 0, carbs: 0, energyPer100g: 0, confidence: 0.99 },
  { keywords: ['nut', '坚果', 'mix nuts'], category: 'fat', protein: 18.0, fat: 50.0, carbs: 20.0, energyPer100g: 590, confidence: 0.84 },
];

const ZERO_SUGAR_COLA_PRESET: NutritionPreset = {
  keywords: ['无糖可乐'],
  category: 'other',
  protein: 0,
  fat: 0,
  carbs: 0,
  energyPer100g: 0,
  confidence: 0.96,
};

const ZERO_SUGAR_MARKERS = [
  '无糖', '零糖', '零度', '零卡', 'zero sugar', 'sugar free', 'sugar-free',
  'diet', 'zero',
];

const COLA_MARKERS = ['可乐', 'cola', 'coke', 'pepsi', '百事'];

const CATEGORY_DEFAULTS: Record<NutritionCategory, Omit<NutritionEstimate, 'source' | 'category'>> = {
  grain: { protein: 7.5, fat: 2.2, carbs: 72.0, energyPer100g: 338, confidence: 0.35 },
  protein: { protein: 21.0, fat: 8.0, carbs: 1.5, energyPer100g: 162, confidence: 0.35 },
  vegetable: { protein: 2.2, fat: 0.3, carbs: 5.8, energyPer100g: 35, confidence: 0.3 },
  fruit: { protein: 0.8, fat: 0.2, carbs: 13.5, energyPer100g: 59, confidence: 0.3 },
  dairy: { protein: 4.2, fat: 4.1, carbs: 6.2, energyPer100g: 79, confidence: 0.3 },
  fat: { protein: 0, fat: 99.0, carbs: 0.2, energyPer100g: 893, confidence: 0.4 },
  other: { protein: 5.0, fat: 5.0, carbs: 15.0, energyPer100g: 125, confidence: 0.2 },
};

const VARIANT_MODIFIERS = [
  { keywords: ['fried', '煎', '炸', '油炸'], proteinFactor: 1, fatFactor: 1.35, carbsFactor: 1.05, energyFactor: 1.18, confidencePenalty: 0.05, label: '煎炸' },
  { keywords: ['roasted', '烤', '烧烤'], proteinFactor: 1.02, fatFactor: 1.08, carbsFactor: 0.98, energyFactor: 1.04, confidencePenalty: 0.03, label: '烤制' },
  { keywords: ['boiled', '水煮', '煮'], proteinFactor: 0.98, fatFactor: 0.92, carbsFactor: 0.98, energyFactor: 0.96, confidencePenalty: 0.02, label: '水煮' },
  { keywords: ['steamed', '清蒸', '蒸'], proteinFactor: 1.0, fatFactor: 0.95, carbsFactor: 0.98, energyFactor: 0.97, confidencePenalty: 0.02, label: '蒸制' },
  { keywords: ['grilled', '炙烤'], proteinFactor: 1.01, fatFactor: 1.06, carbsFactor: 0.99, energyFactor: 1.03, confidencePenalty: 0.03, label: '炙烤' },
];

const COMPOSITE_FOOD_MARKERS = [
  '套餐', '盖饭', '便当', '沙拉', '汉堡', '三明治', '麻辣烫', '火锅',
  '披萨', '拼盘', '自制', '混合', '配', '加', 'with', 'combo', 'salad',
];

const cache = new Map<string, NutritionEstimate>();
const round1 = (value: number) => Math.round(value * 10) / 10;
const roundEnergy = (value: number) => Math.round(value);

const normalize = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .replace(/[()（）,，/\\-]/g, ' ')
    .replace(/\s+/g, ' ');

const tokenize = (value: string) =>
  normalize(value)
    .split(' ')
    .map((token) => token.trim())
    .filter(Boolean);

const similarityScore = (left: string, right: string) => {
  const leftTokens = new Set(tokenize(left));
  const rightTokens = new Set(tokenize(right));
  let overlap = 0;

  if (!leftTokens.size || !rightTokens.size) {
    return 0;
  }

  for (const token of leftTokens) {
    if (rightTokens.has(token)) {
      overlap += 1;
    }
  }

  return overlap / Math.max(leftTokens.size, rightTokens.size);
};

const applyVariantModifiers = (
  base: NutritionEstimate,
  normalizedName: string,
  matchedKeyword?: string
): NutritionEstimate => {
  for (const variant of VARIANT_MODIFIERS) {
    if (
      variant.keywords.some((keyword) => normalizedName.includes(normalize(keyword))) &&
      !variant.keywords.some((keyword) => normalize(matchedKeyword || '').includes(normalize(keyword)))
    ) {
      return {
        ...base,
        protein: round1(base.protein * variant.proteinFactor),
        fat: round1(base.fat * variant.fatFactor),
        carbs: round1(base.carbs * variant.carbsFactor),
        energyPer100g: roundEnergy(base.energyPer100g * variant.energyFactor),
        confidence: Math.max(0.2, round1(base.confidence - variant.confidencePenalty)),
        variantApplied: variant.label,
      };
    }
  }

  return base;
};

const cacheKey = (name: string, category?: string) =>
  `${normalize(name)}::${category || 'other'}`;

const toPresetEstimate = (
  preset: NutritionPreset,
  matchedKeyword: string,
  normalizedName: string
) =>
  applyVariantModifiers(
    {
      category: preset.category || 'other',
      protein: round1(preset.protein),
      fat: round1(preset.fat),
      carbs: round1(preset.carbs),
      energyPer100g: roundEnergy(
        preset.energyPer100g ?? calculatePer100Energy(preset)
      ),
      confidence: preset.confidence,
      source: 'preset' as const,
      matchedKeyword,
    },
    normalizedName,
    matchedKeyword
  );

export const isLikelyCompositeFood = (name: string) => {
  const normalizedName = normalize(name);
  return COMPOSITE_FOOD_MARKERS.some((marker) => normalizedName.includes(normalize(marker)));
};

export const isReliableLocalEstimate = (name: string, estimate: NutritionEstimate) => {
  if (estimate.source === 'category-default') {
    return false;
  }

  const normalizedName = normalize(name);
  const normalizedKeyword = normalize(estimate.matchedKeyword || '');
  const exactKeywordMatch = normalizedKeyword && normalizedName === normalizedKeyword;

  return (
    estimate.confidence >= 0.84 &&
    (exactKeywordMatch || !isLikelyCompositeFood(name))
  );
};

export const estimateNutrition = (
  name: string,
  category?: string
): NutritionEstimate => {
  const normalizedName = normalize(name);
  const key = cacheKey(name, category);
  const cached = cache.get(key);

  if (cached) {
    return {
      ...cached,
      source: 'cache',
    };
  }

  const isZeroSugarCola =
    ZERO_SUGAR_MARKERS.some((marker) => normalizedName.includes(normalize(marker))) &&
    COLA_MARKERS.some((marker) => normalizedName.includes(normalize(marker)));

  if (isZeroSugarCola) {
    const estimate = toPresetEstimate(
      ZERO_SUGAR_COLA_PRESET,
      '无糖可乐',
      normalizedName
    );
    cache.set(key, estimate);
    return estimate;
  }

  const exactMatches = PRESETS.flatMap((preset) =>
    preset.keywords
      .filter((keyword) => normalizedName.includes(normalize(keyword)))
      .map((keyword) => ({ preset, keyword }))
  ).sort((left, right) => normalize(right.keyword).length - normalize(left.keyword).length);

  if (exactMatches.length > 0) {
    const { preset, keyword } = exactMatches[0];
    const exactMatch = toPresetEstimate(preset, keyword, normalizedName);
    cache.set(key, exactMatch);
    return exactMatch;
  }

  let bestFuzzyMatch: NutritionEstimate | null = null;
  let bestScore = 0;

  for (const preset of PRESETS) {
    for (const keyword of preset.keywords) {
      const score = similarityScore(normalizedName, keyword);
      if (score >= 0.5 && score > bestScore) {
        bestScore = score;
        bestFuzzyMatch = {
          ...toPresetEstimate(preset, keyword, normalizedName),
          confidence: Math.max(0.45, round1(preset.confidence * score)),
          source: 'fuzzy-preset',
        };
      }
    }
  }

  if (bestFuzzyMatch) {
    cache.set(key, bestFuzzyMatch);
    return bestFuzzyMatch;
  }

  const fallbackCategory = isNutritionCategory(category) ? category : 'other';
  const fallback = CATEGORY_DEFAULTS[fallbackCategory];
  const estimated = applyVariantModifiers(
    {
      category: fallbackCategory,
      protein: round1(fallback.protein),
      fat: round1(fallback.fat),
      carbs: round1(fallback.carbs),
      energyPer100g: roundEnergy(fallback.energyPer100g),
      confidence: fallback.confidence,
      source: 'category-default',
    },
    normalizedName
  );
  cache.set(key, estimated);
  return estimated;
};

export const shouldAutoEstimateNutrition = (input: {
  protein?: unknown;
  fat?: unknown;
  carbs?: unknown;
  energyPer100g?: unknown;
}) => {
  const values = [input.protein, input.fat, input.carbs, input.energyPer100g].map((value) => {
    const parsed = Number.parseFloat(String(value ?? ''));
    return Number.isFinite(parsed) ? parsed : 0;
  });

  return values.every((value) => value <= 0);
};
