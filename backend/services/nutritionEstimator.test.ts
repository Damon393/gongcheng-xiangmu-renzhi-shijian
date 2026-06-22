import test from 'node:test';
import assert from 'node:assert/strict';
import {
  estimateNutrition,
  isLikelyCompositeFood,
  isReliableLocalEstimate,
} from './nutritionEstimator';

test('matches fries before the broader potato preset', () => {
  const estimate = estimateNutrition('薯条', 'other');
  assert.equal(estimate.matchedKeyword, '薯条');
  assert.equal(estimate.energyPer100g, 312);
});

test('matches salmon before generic fish', () => {
  const estimate = estimateNutrition('三文鱼', 'protein');
  assert.equal(estimate.matchedKeyword, '三文鱼');
  assert.equal(estimate.category, 'protein');
  assert.equal(estimate.energyPer100g, 208);
});

test('uses a dedicated fried rice preset', () => {
  const estimate = estimateNutrition('蛋炒饭', 'grain');
  assert.equal(estimate.matchedKeyword, '蛋炒饭');
  assert.equal(estimate.energyPer100g, 154);
});

test('distinguishes zero-sugar cola from regular cola', () => {
  const regularCola = estimateNutrition('可乐');
  const zeroSugarCola = estimateNutrition('无糖可乐');

  assert.equal(regularCola.energyPer100g, 42);
  assert.equal(zeroSugarCola.matchedKeyword, '无糖可乐');
  assert.equal(zeroSugarCola.carbs, 0);
  assert.equal(zeroSugarCola.energyPer100g, 0);
});

test('recognizes branded and English zero-sugar cola variants', () => {
  assert.equal(estimateNutrition('百事零糖可乐').energyPer100g, 0);
  assert.equal(estimateNutrition('diet coke').energyPer100g, 0);
  assert.equal(estimateNutrition('cola zero sugar').energyPer100g, 0);
});

test('flags composite dishes for confirmation even when a base ingredient matches', () => {
  const estimate = estimateNutrition('鸡胸肉沙拉', 'protein');
  assert.equal(isLikelyCompositeFood('鸡胸肉沙拉'), true);
  assert.equal(isReliableLocalEstimate('鸡胸肉沙拉', estimate), false);
});

test('keeps unknown category averages visibly low-confidence', () => {
  const estimate = estimateNutrition('无法识别的自制料理', 'other');
  assert.equal(estimate.source, 'category-default');
  assert.ok(estimate.confidence < 0.5);
});
