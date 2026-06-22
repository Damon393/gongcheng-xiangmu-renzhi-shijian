import { API_BASE_URL } from '@/config/constants';

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

export interface Food {
  id: string;
  userId: string;
  name: string;
  category: string;
  weight: number;
  protein: number;
  fat: number;
  carbs: number;
  energyPer100g: number;
  energy: number;
  ingredients?: RecipeIngredientSnapshot[] | null;
  detectedAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface FoodStats {
  totalCount: number;
  avgEnergy: number;
  monthlyCount: number;
  categoryCount: number;
}

export interface TrendPoint {
  label: string;
  totalEnergy: number;
  protein: number;
  fat: number;
  carbs: number;
  count: number;
}

export interface TrendData {
  period: 'week' | 'month' | 'year';
  points: TrendPoint[];
  summary: {
    totalEnergy: number;
    totalProtein: number;
    totalFat: number;
    totalCarbs: number;
    totalRecords: number;
  };
}

export interface ChartData {
  topFoods: { name: string; energy: number; category: string }[];
  categoryData: { category: string; energy: number; percentage: number }[];
}

export interface NutritionAnalysis {
  displayName: string;
  category: string;
  protein: number;
  fat: number;
  carbs: number;
  energyPer100g: number;
  confidence: number;
  source: 'local-database' | 'usda-fdc' | 'ai' | 'category-default';
  sourceLabel: string;
  reviewRequired: boolean;
  notice: string;
  assumptions: string[];
  referenceId?: string;
}

export interface NutritionApiStatus {
  localDatabase: boolean;
  foodDataCentral: boolean;
  model: boolean;
  recipeTemplates: boolean;
  storage: 'mysql' | 'local-json';
}

export interface RecipeIngredientInput {
  name: string;
  weight: number;
}

export interface RecipeIngredientSnapshot extends RecipeIngredientInput {
  protein: number;
  fat: number;
  carbs: number;
  energyPer100g: number;
  energy: number;
  sourceLabel: string;
  confidence: number;
  reviewRequired: boolean;
  notice: string;
}

export interface RecipeNutritionAnalysis {
  dishName: string;
  totalWeight: number;
  protein: number;
  fat: number;
  carbs: number;
  energyPer100g: number;
  totalEnergy: number;
  confidence: number;
  sourceLabel: string;
  reviewRequired: boolean;
  notice: string;
  assumptions: string[];
  ingredients: RecipeIngredientSnapshot[];
}

export interface DailySummary {
  date: string;
  totalEnergy: number;
  totalProtein: number;
  totalFat: number;
  totalCarbs: number;
  totalRecords: number;
  foods: {
    id: string;
    name: string;
    category: string;
    weight: number;
    energy: number;
  }[];
}

export interface NutritionInsight {
  headline: string;
  summary: string;
  tips: string[];
  source: 'ai' | 'rules';
}

export interface CreateFoodInput {
  name: string;
  category?: string;
  weight: number;
  protein: number;
  fat: number;
  carbs: number;
  energyPer100g?: number;
  ingredients?: RecipeIngredientSnapshot[] | null;
}

const getAuthHeaders = () => {
  const token = localStorage.getItem('token');
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

const parseApiResponse = async <T>(res: Response): Promise<ApiResponse<T>> => {
  const payload = await res.json().catch(() => null);

  if (payload && typeof payload === 'object') {
    const normalized = payload as ApiResponse<T> & {
      error?: { message?: string };
    };

    return {
      ...normalized,
      message: normalized.message || normalized.error?.message,
    };
  }

  return {
    success: res.ok,
    data: undefined as T,
    message: res.ok ? undefined : '请求失败，请稍后重试',
  };
};

export const apiService = {
  // Foods
  async getFoods(search?: string, category?: string): Promise<ApiResponse<Food[]>> {
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (category && category !== 'all') params.set('category', category);
    const query = params.toString() ? `?${params.toString()}` : '';
    const res = await fetch(`${API_BASE_URL}/api/foods${query}`, {
      headers: getAuthHeaders(),
    });
    return parseApiResponse<Food[]>(res);
  },

  async createFood(data: CreateFoodInput): Promise<ApiResponse<Food>> {
    const res = await fetch(`${API_BASE_URL}/api/foods`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    return parseApiResponse<Food>(res);
  },

  async updateFood(id: string, data: Partial<CreateFoodInput>): Promise<ApiResponse<Food>> {
    const res = await fetch(`${API_BASE_URL}/api/foods/${id}`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    return parseApiResponse<Food>(res);
  },

  async deleteFood(id: string): Promise<ApiResponse<{ message: string }>> {
    const res = await fetch(`${API_BASE_URL}/api/foods/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    return parseApiResponse<{ message: string }>(res);
  },

  async getFoodStats(): Promise<ApiResponse<FoodStats>> {
    const res = await fetch(`${API_BASE_URL}/api/foods/stats`, {
      headers: getAuthHeaders(),
    });
    return parseApiResponse<FoodStats>(res);
  },

  async getChartData(): Promise<ApiResponse<ChartData>> {
    const res = await fetch(`${API_BASE_URL}/api/foods/chart`, {
      headers: getAuthHeaders(),
    });
    return parseApiResponse<ChartData>(res);
  },

  async getTrendData(period: 'week' | 'month' | 'year'): Promise<ApiResponse<TrendData>> {
    const res = await fetch(`${API_BASE_URL}/api/foods/trends?period=${period}`, {
      headers: getAuthHeaders(),
    });
    return parseApiResponse<TrendData>(res);
  },

  async getDailySummary(): Promise<ApiResponse<DailySummary>> {
    const res = await fetch(`${API_BASE_URL}/api/foods/daily`, {
      headers: getAuthHeaders(),
    });
    return parseApiResponse<DailySummary>(res);
  },

  async analyzeNutrition(name: string, category?: string): Promise<ApiResponse<NutritionAnalysis>> {
    const res = await fetch(`${API_BASE_URL}/api/nutrition/analyze`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ name, category }),
    });
    return parseApiResponse<NutritionAnalysis>(res);
  },

  async analyzeRecipe(
    dishName: string,
    ingredients: RecipeIngredientInput[]
  ): Promise<ApiResponse<RecipeNutritionAnalysis>> {
    const res = await fetch(`${API_BASE_URL}/api/nutrition/recipe-analyze`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ dishName, ingredients }),
    });
    return parseApiResponse<RecipeNutritionAnalysis>(res);
  },

  async getNutritionApiStatus(): Promise<ApiResponse<NutritionApiStatus>> {
    const res = await fetch(`${API_BASE_URL}/api/nutrition/status`, {
      headers: getAuthHeaders(),
    });
    return parseApiResponse<NutritionApiStatus>(res);
  },

  async getNutritionInsight(
    summary: DailySummary,
    dailyGoal: number
  ): Promise<ApiResponse<NutritionInsight>> {
    const res = await fetch(`${API_BASE_URL}/api/nutrition/insight`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ summary, dailyGoal }),
    });
    return parseApiResponse<NutritionInsight>(res);
  },
};
