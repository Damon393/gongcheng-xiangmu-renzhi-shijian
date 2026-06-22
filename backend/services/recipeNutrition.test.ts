import assert from 'node:assert/strict';
import test from 'node:test';
import { analyzeRecipeNutrition } from './recipeNutrition';

test('counts oil, salt, soy sauce, and vinegar as separate recipe ingredients', async () => {
  const analysis = await analyzeRecipeNutrition({
    dishName: '调味鸡胸肉',
    ingredients: [
      { name: '鸡胸肉', weight: 100 },
      { name: '食用油', weight: 10 },
      { name: '盐', weight: 2 },
      { name: '酱油', weight: 5 },
      { name: '醋', weight: 5 },
    ],
  });

  assert.equal(analysis.totalWeight, 122);
  assert.equal(analysis.totalEnergy, 203);
  assert.equal(analysis.ingredients.find((item) => item.name === '食用油')?.energy, 88);
  assert.equal(analysis.ingredients.find((item) => item.name === '盐')?.energy, 0);
});

test('generates a review-required local template for chicken breast salad', async () => {
  const analysis = await analyzeRecipeNutrition({
    dishName: '鸡胸肉沙拉配芝麻酱',
    ingredients: [],
  });

  assert.equal(analysis.reviewRequired, true);
  assert.ok(analysis.ingredients.some((item) => item.name === '芝麻酱'));
  assert.ok(analysis.ingredients.some((item) => item.name === '食用油'));
  assert.ok(analysis.totalEnergy > 0);
});
