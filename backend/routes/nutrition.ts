import { Router, Response, NextFunction } from 'express';
import { authenticateJWT, AuthRequest } from '../middleware/auth';
import { createAIService } from '../services/aiService';
import { resolveNutrition } from '../services/nutritionResolver';
import {
  analyzeRecipeNutrition,
  RecipeIngredientsRequiredError,
  recipeIngredientInputSchema,
} from '../services/recipeNutrition';
import type { RecipeIngredientInput } from '../services/recipeNutrition';
import { AppError } from '../middleware/errorHandler';
import { isDatabaseConfigured } from '../db';
import { z } from 'zod';

const router = Router();
router.use(authenticateJWT);

type DailyInsightInput = {
  totalEnergy: number;
  totalProtein: number;
  totalFat: number;
  totalCarbs: number;
  totalRecords: number;
};

type NutritionInsight = {
  headline: string;
  summary: string;
  tips: string[];
  source: 'ai' | 'rules';
};

const asNonNegativeNumber = (value: unknown) => {
  const parsed = Number.parseFloat(String(value ?? 0));
  return Number.isFinite(parsed) ? Math.max(0, parsed) : 0;
};

const buildRuleBasedInsight = (
  summary: DailyInsightInput,
  dailyGoal: number
): NutritionInsight => {
  const remaining = Math.round(dailyGoal - summary.totalEnergy);
  const tips: string[] = [];

  if (summary.totalRecords === 0) {
    tips.push('先记录今天的第一份食物，系统才能给出更贴近实际的建议。');
  } else if (remaining > 500) {
    tips.push(`距离今日目标还有约 ${remaining} kcal，可优先安排一份高蛋白正餐。`);
  } else if (remaining >= 0) {
    tips.push(`距离今日目标还有约 ${remaining} kcal，后续适合选择清淡的小份食物。`);
  } else {
    tips.push(`今日已超出目标约 ${Math.abs(remaining)} kcal，后续可以减少高油高糖食物。`);
  }

  if (summary.totalProtein < 50 && summary.totalRecords > 0) {
    tips.push('蛋白质记录偏少，可考虑鸡蛋、鱼虾、鸡胸肉或豆制品。');
  }

  if (summary.totalFat > 70) {
    tips.push('脂肪摄入记录偏高，下一餐可减少煎炸和额外油脂。');
  }

  if (tips.length < 3) {
    tips.push('继续按实际份量记录，趋势分析会比单次热量更有参考价值。');
  }

  return {
    headline:
      remaining >= 0 ? '今日摄入仍有余量' : '今日摄入已超过目标',
    summary: `目前记录 ${summary.totalRecords} 份食物，共 ${Math.round(summary.totalEnergy)} kcal。建议结合个人情况调整，结果仅作日常饮食记录参考。`,
    tips: tips.slice(0, 3),
    source: 'rules',
  };
};

// POST /api/nutrition/analyze - AI auto-fill nutrition data by food name
router.post('/analyze', async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { name, category } = req.body as { name: string; category?: string };
    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: '请提供食品名称' });
    }

    const resolution = await resolveNutrition(name.trim(), category);
    return res.json({
      success: true,
      data: resolution,
    });
  } catch (error) {
    next(error);
  }
});

router.get('/status', (_req: AuthRequest, res: Response) => {
  res.json({
    success: true,
    data: {
      localDatabase: true,
      foodDataCentral: Boolean(process.env.USDA_FDC_API_KEY),
      model: Boolean(process.env.OMNIFLOW_API_KEY),
      recipeTemplates: true,
      storage: isDatabaseConfigured ? 'mysql' : 'local-json',
    },
  });
});

// POST /api/nutrition/recipe-analyze - calculate a dish from editable ingredients
router.post('/recipe-analyze', async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const body = z.object({
      dishName: z.string().trim().min(1, '请提供菜品名称').max(120, '菜品名称过长'),
      ingredients: z.array(recipeIngredientInputSchema).max(30, '配料数量不能超过30项').default([]),
    }).parse(req.body) as {
      dishName: string;
      ingredients: RecipeIngredientInput[];
    };

    const analysis = await analyzeRecipeNutrition(body);
    return res.json({
      success: true,
      data: analysis,
    });
  } catch (error) {
    if (error instanceof RecipeIngredientsRequiredError) {
      return next(new AppError(error.message, 422));
    }
    next(error);
  }
});

// POST /api/nutrition/insight - generate a concise daily nutrition suggestion
router.post('/insight', async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const dailyGoal = Math.min(
      6000,
      Math.max(800, asNonNegativeNumber(req.body.dailyGoal) || 2000)
    );
    const summary: DailyInsightInput = {
      totalEnergy: asNonNegativeNumber(req.body.summary?.totalEnergy),
      totalProtein: asNonNegativeNumber(req.body.summary?.totalProtein),
      totalFat: asNonNegativeNumber(req.body.summary?.totalFat),
      totalCarbs: asNonNegativeNumber(req.body.summary?.totalCarbs),
      totalRecords: Math.round(asNonNegativeNumber(req.body.summary?.totalRecords)),
    };
    const fallback = buildRuleBasedInsight(summary, dailyGoal);

    if (!process.env.OMNIFLOW_API_KEY) {
      return res.json({ success: true, data: fallback });
    }

    try {
      const prompt = `你是一名食品热量记录助手。根据用户今天的记录给出简短、稳健、非医疗性质的饮食建议。

今日目标：${dailyGoal} kcal
已记录：${summary.totalEnergy} kcal
蛋白质：${summary.totalProtein} g
脂肪：${summary.totalFat} g
碳水：${summary.totalCarbs} g
记录数：${summary.totalRecords}

请严格返回 JSON，不要包含 Markdown 或其他文字：
{
  "headline": "不超过18个汉字的一句话",
  "summary": "不超过70个汉字的总结，并说明仅供日常记录参考",
  "tips": ["不超过35个汉字的建议1", "建议2", "建议3"]
}`;
      const response = await createAIService().chat(prompt);
      const jsonMatch = response.match(/\{[\s\S]*?\}/);

      if (!jsonMatch) {
        throw new Error('AI returned non-JSON response');
      }

      const parsed = JSON.parse(jsonMatch[0]) as Partial<NutritionInsight>;
      const tips = Array.isArray(parsed.tips)
        ? parsed.tips
            .filter((tip): tip is string => typeof tip === 'string')
            .map((tip) => tip.trim().slice(0, 80))
            .filter(Boolean)
            .slice(0, 3)
        : [];

      if (!parsed.headline || !parsed.summary || tips.length === 0) {
        throw new Error('AI returned incomplete insight');
      }

      return res.json({
        success: true,
        data: {
          headline: String(parsed.headline).trim().slice(0, 40),
          summary: String(parsed.summary).trim().slice(0, 140),
          tips,
          source: 'ai',
        } satisfies NutritionInsight,
      });
    } catch (aiError) {
      console.warn('Nutrition insight fallback activated:', aiError);
      return res.json({ success: true, data: fallback });
    }
  } catch (error) {
    next(error);
  }
});

export default router;
