import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculatePer100Energy,
  calculateServingEnergy,
  calculateServingMacros,
  resolveEnergyPer100g,
} from './nutritionMath';

test('uses Atwater general factors when standard energy is unavailable', () => {
  assert.equal(calculatePer100Energy({ protein: 10, fat: 5, carbs: 20 }), 165);
  assert.equal(resolveEnergyPer100g({ protein: 10, fat: 5, carbs: 20 }), 165);
});

test('prefers explicit standard energy and scales it by serving weight', () => {
  assert.equal(
    calculateServingEnergy({
      weight: 150,
      protein: 10,
      fat: 5,
      carbs: 20,
      energyPer100g: 180,
    }),
    270
  );
});

test('scales macros by actual serving weight', () => {
  assert.deepEqual(
    calculateServingMacros({
      weight: 250,
      protein: 10,
      fat: 2,
      carbs: 30,
    }),
    {
      protein: 25,
      fat: 5,
      carbs: 75,
    }
  );
});
