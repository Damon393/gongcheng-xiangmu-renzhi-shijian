import test from 'node:test';
import assert from 'node:assert/strict';
import { parseFoodDataCentralFood } from './foodDataCentral';

test('parses USDA FoodData Central nutrients and preserves kcal reference value', () => {
  const match = parseFoodDataCentralFood({
    fdcId: 123,
    description: 'Sample branded food',
    dataType: 'Branded',
    foodNutrients: [
      { nutrientNumber: '1003', nutrientName: 'Protein', unitName: 'G', value: 10 },
      { nutrientNumber: '1004', nutrientName: 'Total lipid (fat)', unitName: 'G', value: 5 },
      { nutrientNumber: '1005', nutrientName: 'Carbohydrate, by difference', unitName: 'G', value: 20 },
      { nutrientNumber: '1008', nutrientName: 'Energy', unitName: 'KCAL', value: 180 },
    ],
  });

  assert.ok(match);
  assert.equal(match.energyPer100g, 180);
  assert.equal(match.referenceId, 'USDA FDC 123');
});

test('derives kcal with Atwater factors when USDA energy is absent', () => {
  const match = parseFoodDataCentralFood({
    fdcId: 456,
    description: 'Sample foundation food',
    dataType: 'Foundation',
    foodNutrients: [
      { nutrientNumber: '1003', nutrientName: 'Protein', unitName: 'G', value: 10 },
      { nutrientNumber: '1004', nutrientName: 'Total lipid (fat)', unitName: 'G', value: 5 },
      { nutrientNumber: '1005', nutrientName: 'Carbohydrate, by difference', unitName: 'G', value: 20 },
    ],
  });

  assert.ok(match);
  assert.equal(match.energyPer100g, 165);
});
