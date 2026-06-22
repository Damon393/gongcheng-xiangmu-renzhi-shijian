import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import path from 'path';
import type { RecipeIngredientSnapshot } from './recipeNutrition';

type LocalUser = {
  id: string;
  name: string;
  email: string;
  password: string;
  createdAt: string;
  updatedAt: string;
};

type LocalFood = {
  id: string;
  userId: string;
  name: string;
  category: string;
  weight: number;
  protein: number;
  fat: number;
  carbs: number;
  energyPer100g?: number | null;
  energy: number;
  ingredients?: RecipeIngredientSnapshot[] | null;
  detectedAt: string;
  createdAt: string;
  updatedAt: string;
};

type LocalStoreData = {
  users: LocalUser[];
  foods: LocalFood[];
};

const dataDir = process.env.LOCAL_DATA_DIR || path.join(process.cwd(), 'backend', 'data');
const dataFile = path.join(dataDir, 'app-data.json');

const ensureStore = () => {
  if (!existsSync(dataDir)) {
    mkdirSync(dataDir, { recursive: true });
  }

  if (!existsSync(dataFile)) {
    writeFileSync(
      dataFile,
      JSON.stringify({ users: [], foods: [] } satisfies LocalStoreData, null, 2),
      'utf8'
    );
  }
};

const readStore = (): LocalStoreData => {
  ensureStore();

  try {
    return JSON.parse(readFileSync(dataFile, 'utf8')) as LocalStoreData;
  } catch {
    return { users: [], foods: [] };
  }
};

const writeStore = (data: LocalStoreData) => {
  ensureStore();
  writeFileSync(dataFile, JSON.stringify(data, null, 2), 'utf8');
};

export const localStore = {
  getUsers() {
    return readStore().users;
  },
  saveUsers(users: LocalUser[]) {
    const current = readStore();
    writeStore({ ...current, users });
  },
  getFoods() {
    return readStore().foods;
  },
  saveFoods(foods: LocalFood[]) {
    const current = readStore();
    writeStore({ ...current, foods });
  },
};
