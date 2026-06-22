import { Router, Response, NextFunction } from 'express';
import { authenticateJWT, AuthRequest } from '../middleware/auth';
import { foodRepository } from '../repositories/foods';
import { insertFoodSchema, updateFoodSchema } from '../db/schema';
import { AppError } from '../middleware/errorHandler';
import {
  shouldAutoEstimateNutrition,
} from '../services/nutritionEstimator';
import {
  calculateServingEnergy,
  resolveEnergyPer100g,
} from '../services/nutritionMath';
import {
  canAutoSaveResolution,
  resolveNutrition,
} from '../services/nutritionResolver';
import type { CreateFoodInput, UpdateFoodInput } from '../repositories/foods';

const router = Router();

// All food routes require authentication
router.use(authenticateJWT);

// GET /api/foods - list all foods with optional search/filter
router.get('/', async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.id;
    const search = req.query.search as string | undefined;
    const category = req.query.category as string | undefined;
    const foods = await foodRepository.findAll(userId, search, category);
    res.json({ success: true, data: foods });
  } catch (error) {
    next(error);
  }
});

// GET /api/foods/stats - get dashboard stats
router.get('/stats', async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.id;
    const stats = await foodRepository.getStats(userId);
    res.json({ success: true, data: stats });
  } catch (error) {
    next(error);
  }
});

// GET /api/foods/chart - get chart data
router.get('/chart', async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.id;
    const chartData = await foodRepository.getChartData(userId);
    res.json({ success: true, data: chartData });
  } catch (error) {
    next(error);
  }
});

router.get('/trends', async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.id;
    const period = (req.query.period as string | undefined) || 'month';

    if (!['week', 'month', 'year'].includes(period)) {
      throw new AppError('趋势周期仅支持 week、month 或 year', 400);
    }

    const trendData = await foodRepository.getTrendData(
      userId,
      period as 'week' | 'month' | 'year'
    );
    res.json({ success: true, data: trendData });
  } catch (error) {
    next(error);
  }
});

// GET /api/foods/daily - summarize today's recorded intake
router.get('/daily', async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.id;
    const summary = await foodRepository.getDailySummary(userId);
    res.json({ success: true, data: summary });
  } catch (error) {
    next(error);
  }
});

// GET /api/foods/:id - get single food
router.get('/:id', async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.id;
    const id = req.params.id as string;
    const food = await foodRepository.findById(id, userId);
    if (!food) throw new AppError('食品记录不存在', 404);
    res.json({ success: true, data: food });
  } catch (error) {
    next(error);
  }
});

// POST /api/foods - create food
router.post('/', async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.id;
    const body = { ...req.body };

    if (typeof body.name === 'string') {
      body.name = body.name.trim();
    }
    if (typeof body.category === 'string') {
      body.category = body.category.trim();
    }

    if (shouldAutoEstimateNutrition(body) && typeof body.name === 'string') {
      const resolution = await resolveNutrition(body.name, body.category);
      if (!canAutoSaveResolution(resolution)) {
        throw new AppError(
          '无法可靠识别该食品，请先使用智能识别并确认营养数据，或手动填写包装标签数据',
          422
        );
      }
      body.protein = resolution.protein;
      body.fat = resolution.fat;
      body.carbs = resolution.carbs;
      body.energyPer100g = resolution.energyPer100g;
      body.category = resolution.category;
    }

    // Nutrition fields are per 100g. Store energy for the actual serving.
    const protein = parseFloat(body.protein) || 0;
    const fat = parseFloat(body.fat) || 0;
    const carbs = parseFloat(body.carbs) || 0;
    const weight = parseFloat(body.weight) || 0;
    const energyPer100g = resolveEnergyPer100g({
      protein,
      fat,
      carbs,
      energyPer100g:
        body.energyPer100g === undefined || body.energyPer100g === null
          ? undefined
          : parseFloat(body.energyPer100g),
    });
    const energy = calculateServingEnergy({ weight, protein, fat, carbs, energyPer100g });

    const validated = insertFoodSchema.parse({
      ...body,
      userId,
      energyPer100g,
      energy,
    });

    const food = await foodRepository.create(validated as unknown as CreateFoodInput);
    res.status(201).json({ success: true, data: food });
  } catch (error) {
    next(error);
  }
});

// PUT /api/foods/:id - update food
router.put('/:id', async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.id;
    const id = req.params.id as string;
    const body = { ...req.body };

    if (typeof body.name === 'string') {
      body.name = body.name.trim();
    }
    if (typeof body.category === 'string') {
      body.category = body.category.trim();
    }

    // Recalculate serving energy whenever serving size or nutrients change.
    if (body.weight !== undefined || body.protein !== undefined || body.fat !== undefined || body.carbs !== undefined || body.energyPer100g !== undefined) {
      const existing = await foodRepository.findById(id, userId);
      if (!existing) throw new AppError('食品记录不存在', 404);
      const protein = parseFloat(body.protein ?? existing.protein) || 0;
      const fat = parseFloat(body.fat ?? existing.fat) || 0;
      const carbs = parseFloat(body.carbs ?? existing.carbs) || 0;
      const weight = parseFloat(body.weight ?? existing.weight) || 0;
      const nutrientsChanged =
        body.protein !== undefined ||
        body.fat !== undefined ||
        body.carbs !== undefined;
      const energyPer100g = resolveEnergyPer100g({
        protein,
        fat,
        carbs,
        energyPer100g:
          body.energyPer100g !== undefined
            ? parseFloat(body.energyPer100g)
            : nutrientsChanged
              ? undefined
              : existing.energyPer100g,
      });
      body.energyPer100g = energyPer100g;
      body.energy = calculateServingEnergy({ weight, protein, fat, carbs, energyPer100g });
    }

    const validated = updateFoodSchema.parse(body);
    const food = await foodRepository.update(id, userId, validated as unknown as UpdateFoodInput);
    if (!food) throw new AppError('食品记录不存在', 404);
    res.json({ success: true, data: food });
  } catch (error) {
    next(error);
  }
});

// DELETE /api/foods/:id - delete food
router.delete('/:id', async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.id;
    const id = req.params.id as string;
    const deleted = await foodRepository.delete(id, userId);
    if (!deleted) throw new AppError('食品记录不存在', 404);
    res.json({ success: true, data: { message: '删除成功' } });
  } catch (error) {
    next(error);
  }
});

export default router;
