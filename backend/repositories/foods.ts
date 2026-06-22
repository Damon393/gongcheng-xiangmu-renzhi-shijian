import { db, isDatabaseConfigured } from '../db';
import { foods, Food, InsertFood, insertFoodSchema, updateFoodSchema } from '../db/schema';
import { eq, and, like, or, desc } from 'drizzle-orm';
import { randomUUID } from 'crypto';
import { z } from 'zod';
import { localStore } from '../services/localStore';
import {
  calculateServingEnergy,
  calculateServingMacros,
  resolveEnergyPer100g,
} from '../services/nutritionMath';
import type { RecipeIngredientSnapshot } from '../services/recipeNutrition';

export type CreateFoodInput = Omit<z.infer<typeof insertFoodSchema>, 'ingredients'> & {
  userId: string;
  energy: number;
  ingredients?: RecipeIngredientSnapshot[] | null;
};
export type UpdateFoodInput = Omit<z.infer<typeof updateFoodSchema>, 'ingredients'> & {
  ingredients?: RecipeIngredientSnapshot[] | null;
};

const normalizeFoodEnergy = <T extends Pick<Food, 'weight' | 'protein' | 'fat' | 'carbs' | 'energy'> & { energyPer100g?: number | null }>(
  food: T
): T & { energyPer100g: number } => {
  const energyPer100g = resolveEnergyPer100g(food);
  return {
    ...food,
    energyPer100g,
    energy: calculateServingEnergy({ ...food, energyPer100g }),
  };
};

const toLocalDateKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

const toFoodRecord = (food: ReturnType<typeof localStore.getFoods>[number]): Food =>
  normalizeFoodEnergy({
    ...food,
    detectedAt: new Date(food.detectedAt),
    createdAt: new Date(food.createdAt),
    updatedAt: new Date(food.updatedAt),
  }) as unknown as Food;

const toStoredFood = (food: Food) => ({
  ...food,
  detectedAt: food.detectedAt.toISOString(),
  createdAt: food.createdAt.toISOString(),
  updatedAt: food.updatedAt.toISOString(),
});

export class FoodRepository {
  async create(data: CreateFoodInput): Promise<Food> {
    if (!isDatabaseConfigured) {
      const allFoods = localStore.getFoods();
      const now = new Date().toISOString();
      const storedFood = {
        id: randomUUID(),
        userId: data.userId,
        name: data.name,
        category: data.category,
        weight: data.weight,
        protein: data.protein,
        fat: data.fat,
        carbs: data.carbs,
        energyPer100g: data.energyPer100g,
        energy: data.energy,
        ingredients: data.ingredients,
        detectedAt: now,
        createdAt: now,
        updatedAt: now,
      };

      allFoods.push(storedFood);
      localStore.saveFoods(allFoods);
      return toFoodRecord(storedFood);
    }

    const id = randomUUID();
    await db!
      .insert(foods)
      .values({ ...data, id } as InsertFood);
    return (await this.findById(id, data.userId))!;
  }

  async findAll(userId: string, search?: string, category?: string): Promise<Food[]> {
    if (!isDatabaseConfigured) {
      return localStore
        .getFoods()
        .filter((food) => {
          const matchesUser = food.userId === userId;
          const matchesCategory = !category || category === 'all' || food.category === category;
          const matchesSearch =
            !search ||
            food.name.toLowerCase().includes(search.toLowerCase()) ||
            food.category.toLowerCase().includes(search.toLowerCase());

          return matchesUser && matchesCategory && matchesSearch;
        })
        .sort(
          (a, b) =>
            new Date(b.detectedAt).getTime() - new Date(a.detectedAt).getTime()
        )
        .map(toFoodRecord);
    }

    const conditions = [eq(foods.userId, userId)];

    if (category && category !== 'all') {
      conditions.push(eq(foods.category, category));
    }

    if (search) {
      const searchCondition = or(
        like(foods.name, `%${search}%`),
        like(foods.category, `%${search}%`)
      );
      if (searchCondition) conditions.push(searchCondition);
    }

    const results = await db!
      .select()
      .from(foods)
      .where(and(...conditions))
      .orderBy(desc(foods.detectedAt));
    return results.map(normalizeFoodEnergy);
  }

  async findById(id: string, userId: string): Promise<Food | undefined> {
    if (!isDatabaseConfigured) {
      const food = localStore
        .getFoods()
        .find((item) => item.id === id && item.userId === userId);

      return food ? toFoodRecord(food) : undefined;
    }

    const [food] = await db!
      .select()
      .from(foods)
      .where(and(eq(foods.id, id), eq(foods.userId, userId)));
    return food ? normalizeFoodEnergy(food) : undefined;
  }

  async update(id: string, userId: string, data: UpdateFoodInput): Promise<Food | undefined> {
    if (!isDatabaseConfigured) {
      const allFoods = localStore.getFoods();
      const index = allFoods.findIndex(
        (food) => food.id === id && food.userId === userId
      );

      if (index === -1) {
        return undefined;
      }

      const updatedFood = {
        ...allFoods[index],
        ...data,
        updatedAt: new Date().toISOString(),
      };

      allFoods[index] = updatedFood;
      localStore.saveFoods(allFoods);
      return toFoodRecord(updatedFood);
    }

    await db!
      .update(foods)
      .set({ ...data as Partial<InsertFood>, updatedAt: new Date() })
      .where(and(eq(foods.id, id), eq(foods.userId, userId)));
    return await this.findById(id, userId);
  }

  async delete(id: string, userId: string): Promise<boolean> {
    if (!isDatabaseConfigured) {
      const allFoods = localStore.getFoods();
      const nextFoods = allFoods.filter(
        (food) => !(food.id === id && food.userId === userId)
      );
      localStore.saveFoods(nextFoods);
      return nextFoods.length !== allFoods.length;
    }

    const food = await this.findById(id, userId);
    if (!food) {
      return false;
    }

    await db!
      .delete(foods)
      .where(and(eq(foods.id, id), eq(foods.userId, userId)));
    return true;
  }

  async getStats(userId: string) {
    const allFoods = (isDatabaseConfigured
      ? await db!.select().from(foods).where(eq(foods.userId, userId))
      : localStore.getFoods().filter((food) => food.userId === userId).map(toFoodRecord))
      .map(normalizeFoodEnergy);

    const totalCount = allFoods.length;
    const avgEnergy = totalCount > 0
      ? allFoods.reduce((sum, f) => sum + f.energy, 0) / totalCount
      : 0;

    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const monthlyCount = allFoods.filter(f => new Date(f.detectedAt) >= startOfMonth).length;

    const categories = new Set(allFoods.map(f => f.category));

    return {
      totalCount,
      avgEnergy: Math.round(avgEnergy),
      monthlyCount,
      categoryCount: categories.size,
    };
  }

  async getChartData(userId: string) {
    const allFoods = (isDatabaseConfigured
      ? await db!
          .select()
          .from(foods)
          .where(eq(foods.userId, userId))
          .orderBy(desc(foods.detectedAt))
      : localStore
          .getFoods()
          .filter((food) => food.userId === userId)
          .sort(
            (a, b) =>
              new Date(b.detectedAt).getTime() - new Date(a.detectedAt).getTime()
          )
          .map(toFoodRecord))
      .map(normalizeFoodEnergy);

    // Top 8 foods by energy for bar chart
    const topFoods = allFoods
      .slice(0, 8)
      .map(f => ({ name: f.name, energy: f.energy, category: f.category }));

    // Category energy totals for pie chart
    const categoryMap: Record<string, number> = {};
    for (const f of allFoods) {
      categoryMap[f.category] = (categoryMap[f.category] || 0) + f.energy;
    }
    const totalEnergy = Object.values(categoryMap).reduce((a, b) => a + b, 0);
    const categoryData = Object.entries(categoryMap).map(([category, energy]) => ({
      category,
      energy: Math.round(energy),
      percentage: totalEnergy > 0 ? Math.round((energy / totalEnergy) * 100) : 0,
    }));

    return { topFoods, categoryData };
  }

  async getTrendData(userId: string, period: 'week' | 'month' | 'year') {
    const allFoods = (isDatabaseConfigured
      ? await db!
          .select()
          .from(foods)
          .where(eq(foods.userId, userId))
          .orderBy(desc(foods.detectedAt))
      : localStore
          .getFoods()
          .filter((food) => food.userId === userId)
          .sort(
            (a, b) =>
              new Date(b.detectedAt).getTime() - new Date(a.detectedAt).getTime()
          )
          .map(toFoodRecord))
      .map(normalizeFoodEnergy);

    const now = new Date();
    const days = period === 'week' ? 7 : period === 'month' ? 30 : 365;
    const startDate = new Date(now);
    startDate.setDate(now.getDate() - (days - 1));

    const bucketMap = new Map<string, {
      label: string;
      totalEnergy: number;
      protein: number;
      fat: number;
      carbs: number;
      count: number;
    }>();

    for (let offset = 0; offset < days; offset += 1) {
      const date = new Date(startDate);
      date.setDate(startDate.getDate() + offset);
      const key = toLocalDateKey(date);
      const label =
        period === 'year'
          ? `${date.getMonth() + 1}/${date.getDate()}`
          : `${date.getMonth() + 1}-${date.getDate()}`;

      bucketMap.set(key, {
        label,
        totalEnergy: 0,
        protein: 0,
        fat: 0,
        carbs: 0,
        count: 0,
      });
    }

    for (const item of allFoods) {
      const date = new Date(item.detectedAt);
      if (date < startDate || date > now) {
        continue;
      }

      const key = toLocalDateKey(date);
      const bucket = bucketMap.get(key);
      if (!bucket) {
        continue;
      }

      const macros = calculateServingMacros(item);
      bucket.totalEnergy += item.energy;
      bucket.protein += macros.protein;
      bucket.fat += macros.fat;
      bucket.carbs += macros.carbs;
      bucket.count += 1;
    }

    const points = Array.from(bucketMap.values()).map((bucket) => ({
      ...bucket,
      totalEnergy: Math.round(bucket.totalEnergy),
      protein: Math.round(bucket.protein * 10) / 10,
      fat: Math.round(bucket.fat * 10) / 10,
      carbs: Math.round(bucket.carbs * 10) / 10,
    }));

    return {
      period,
      points,
      summary: {
        totalEnergy: points.reduce((sum, point) => sum + point.totalEnergy, 0),
        totalProtein: Math.round(points.reduce((sum, point) => sum + point.protein, 0) * 10) / 10,
        totalFat: Math.round(points.reduce((sum, point) => sum + point.fat, 0) * 10) / 10,
        totalCarbs: Math.round(points.reduce((sum, point) => sum + point.carbs, 0) * 10) / 10,
        totalRecords: points.reduce((sum, point) => sum + point.count, 0),
      },
    };
  }

  async getDailySummary(userId: string) {
    const allFoods = (isDatabaseConfigured
      ? await db!
          .select()
          .from(foods)
          .where(eq(foods.userId, userId))
          .orderBy(desc(foods.detectedAt))
      : localStore
          .getFoods()
          .filter((food) => food.userId === userId)
          .sort(
            (a, b) =>
              new Date(b.detectedAt).getTime() - new Date(a.detectedAt).getTime()
          )
          .map(toFoodRecord))
      .map(normalizeFoodEnergy);

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const todayFoods = allFoods.filter(
      (food) => new Date(food.detectedAt) >= startOfToday
    );
    const totals = todayFoods.reduce(
      (acc, food) => {
        const macros = calculateServingMacros(food);
        acc.energy += food.energy;
        acc.protein += macros.protein;
        acc.fat += macros.fat;
        acc.carbs += macros.carbs;
        return acc;
      },
      { energy: 0, protein: 0, fat: 0, carbs: 0 }
    );

    return {
      date: toLocalDateKey(startOfToday),
      totalEnergy: Math.round(totals.energy),
      totalProtein: Math.round(totals.protein * 10) / 10,
      totalFat: Math.round(totals.fat * 10) / 10,
      totalCarbs: Math.round(totals.carbs * 10) / 10,
      totalRecords: todayFoods.length,
      foods: todayFoods.slice(0, 8).map((food) => ({
        id: food.id,
        name: food.name,
        category: food.category,
        weight: food.weight,
        energy: food.energy,
      })),
    };
  }
}

export const foodRepository = new FoodRepository();
