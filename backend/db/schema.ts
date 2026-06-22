import { randomUUID } from 'crypto';
import { sql } from 'drizzle-orm';
import {
  float,
  int,
  json,
  mysqlTable,
  text,
  timestamp,
  varchar,
} from 'drizzle-orm/mysql-core';
import { createInsertSchema } from 'drizzle-zod';
import { z } from 'zod';
import type { RecipeIngredientSnapshot } from '../services/recipeNutrition';

const foodCategorySchema = z.enum([
  'grain',
  'protein',
  'vegetable',
  'fruit',
  'dairy',
  'fat',
  'other',
]);

const recipeIngredientSnapshotSchema = z.object({
  name: z.string().trim().min(1).max(120),
  weight: z.coerce.number().positive().max(100000),
  protein: z.coerce.number().min(0).max(100),
  fat: z.coerce.number().min(0).max(100),
  carbs: z.coerce.number().min(0).max(100),
  energyPer100g: z.coerce.number().min(0).max(1000),
  energy: z.coerce.number().min(0).max(1000000),
  sourceLabel: z.string().trim().min(1).max(120),
  confidence: z.coerce.number().min(0).max(1),
  reviewRequired: z.boolean(),
  notice: z.string().max(300),
});

// ============================================
// Users Table
// ============================================
export const users = mysqlTable('Users', {
  id: varchar('id', { length: 36 })
    .primaryKey()
    .$defaultFn(() => randomUUID())
    .notNull(),
  name: varchar('name', { length: 120 }).notNull(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  password: text('password').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const insertUserSchema = createInsertSchema(users, {
  name: z.string().min(1, 'Name is required'),
  email: z.string().email('Please enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

export const updateUserSchema = insertUserSchema.partial();

export const loginUserSchema = insertUserSchema.pick({
  email: true,
  password: true,
});

export const signupUserSchema = insertUserSchema
  .extend({
    confirmPassword: z
      .string()
      .min(6, 'Confirm password must be at least 6 characters'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;
export type LoginUserInput = z.infer<typeof loginUserSchema>;
export type SignupUserInput = z.infer<typeof signupUserSchema>;

// ============================================
// Foods Table
// ============================================
export const foods = mysqlTable('Foods', {
  id: varchar('id', { length: 36 })
    .primaryKey()
    .$defaultFn(() => randomUUID())
    .notNull(),
  userId: varchar('user_id', { length: 36 }).notNull(),
  name: varchar('name', { length: 120 }).notNull(),
  category: varchar('category', { length: 32 }).notNull(),
  weight: float('weight').notNull(),
  protein: float('protein').notNull(),
  fat: float('fat').notNull(),
  carbs: float('carbs').notNull(),
  energyPer100g: float('energy_per_100g'),
  energy: float('energy').notNull(),
  ingredients: json('ingredients').$type<RecipeIngredientSnapshot[] | null>(),
  detectedAt: timestamp('detected_at').defaultNow().notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const insertFoodSchema = createInsertSchema(foods, {
  name: z.string().trim().min(1, '食品名称不能为空').max(120, '食品名称过长'),
  category: foodCategorySchema,
  weight: z.coerce.number().positive('重量必须大于0').max(100000, '重量超出合理范围'),
  protein: z.coerce.number().min(0, '蛋白质不能为负数').max(100, '蛋白质不能超过100g/100g'),
  fat: z.coerce.number().min(0, '脂肪不能为负数').max(100, '脂肪不能超过100g/100g'),
  carbs: z.coerce.number().min(0, '碳水化合物不能为负数').max(100, '碳水化合物不能超过100g/100g'),
  energyPer100g: z.coerce.number().min(0, '标准热量不能为负数').max(1000, '标准热量不能超过1000 kcal/100g').optional().nullable(),
  energy: z.coerce.number().min(0, '能量不能为负数').max(1000000, '总热量超出合理范围'),
  ingredients: z.array(recipeIngredientSnapshotSchema).max(30, '配料数量不能超过30项').optional().nullable(),
});

export const updateFoodSchema = insertFoodSchema.partial();

export type Food = typeof foods.$inferSelect;
export type InsertFood = typeof foods.$inferInsert;

// ============================================
// Uploads Table
// ============================================
export const uploads = mysqlTable('Uploads', {
  id: varchar('id', { length: 36 })
    .primaryKey()
    .$defaultFn(() => randomUUID())
    .notNull(),
  fileName: varchar('file_name', { length: 255 }).notNull(),
  fileSize: int('file_size').notNull(),
  fileType: varchar('file_type', { length: 120 }).notNull(),
  s3Key: text('s3_key').notNull(),
  s3Url: text('s3_url').notNull(),
  uploadId: varchar('upload_id', { length: 255 }),
  status: varchar('status', { length: 32 }).notNull().default('pending'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const insertUploadSchema = createInsertSchema(uploads, {
  fileName: z.string().min(1, 'File name is required'),
  fileSize: z.number().int().positive('File size must be positive'),
  fileType: z.string().min(1, 'File type is required'),
  s3Key: z.string().min(1, 'S3 key is required'),
  s3Url: z.string().url('Invalid S3 URL'),
  uploadId: z.string().optional(),
  status: z.enum(['pending', 'uploading', 'completed', 'failed']).optional(),
});

export const updateUploadSchema = insertUploadSchema.partial();

export type Upload = typeof uploads.$inferSelect;
export type InsertUpload = typeof uploads.$inferInsert;
