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
  ingredients?: {
    name: string;
    weight: number;
    energy: number;
    sourceLabel: string;
  }[] | null;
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

export interface ChartDataItem {
  name: string;
  energy: number;
  category: string;
}

export interface CategoryDataItem {
  category: string;
  energy: number;
  percentage: number;
}

export type ViewType = 'dashboard' | 'foods' | 'records' | 'analytics';

export const FOOD_CATEGORIES: Record<string, { label: string; color: string; abbr: string }> = {
  grain: { label: '谷物类', color: '#8B5E3C', abbr: '谷' },
  protein: { label: '蛋白质类', color: '#6F8F72', abbr: '蛋' },
  vegetable: { label: '蔬菜类', color: '#86A789', abbr: '蔬' },
  fruit: { label: '水果类', color: '#D98C45', abbr: '果' },
  dairy: { label: '乳制品', color: '#7A8FA6', abbr: '乳' },
  fat: { label: '油脂类', color: '#D98C45', abbr: '油' },
  other: { label: '其他类', color: '#C85C5C', abbr: '其' },
};
