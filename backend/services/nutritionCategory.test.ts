import test from 'node:test';
import assert from 'node:assert/strict';
import { inferNutritionCategory } from './nutritionCategory';

test('recognizes a grain category from USDA-style text', () => {
  assert.equal(inferNutritionCategory('Quinoa, cooked Grain Products'), 'grain');
});

test('recognizes a protein category from nutrition macros when text is generic', () => {
  assert.equal(
    inferNutritionCategory('Generic prepared food', { protein: 22, fat: 6, carbs: 3 }),
    'protein'
  );
});

test('keeps a supplied fallback when no category signal is available', () => {
  assert.equal(inferNutritionCategory('Unknown dish', undefined, 'other'), 'other');
});
