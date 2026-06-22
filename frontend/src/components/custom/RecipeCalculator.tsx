import { useState } from 'react';
import { toast } from 'sonner';
import {
  apiService,
  NutritionApiStatus,
  RecipeIngredientInput,
  RecipeNutritionAnalysis,
} from '@/lib/api';
import { UI_COLORS } from '@/config/theme';

const C = UI_COLORS;

type IngredientRow = {
  id: string;
  name: string;
  weight: string;
};

const condimentDefaults = [
  { name: '食用油', weight: 5 },
  { name: '盐', weight: 2 },
  { name: '酱油', weight: 5 },
  { name: '醋', weight: 5 },
  { name: '白糖', weight: 5 },
  { name: '芝麻酱', weight: 15 },
];

let ingredientSequence = 0;
const makeRow = (name = '', weight: string | number = ''): IngredientRow => ({
  id: `ingredient-${ingredientSequence += 1}`,
  name,
  weight: String(weight),
});

const toInputs = (rows: IngredientRow[]): RecipeIngredientInput[] =>
  rows
    .map((row) => ({
      name: row.name.trim(),
      weight: Number(row.weight),
    }))
    .filter((row) => row.name && Number.isFinite(row.weight) && row.weight > 0);

export const RecipeCalculator = ({
  apiStatus,
  onSaved,
}: {
  apiStatus: NutritionApiStatus;
  onSaved: () => Promise<void>;
}) => {
  const [dishName, setDishName] = useState('');
  const [rows, setRows] = useState<IngredientRow[]>([]);
  const [analysis, setAnalysis] = useState<RecipeNutritionAnalysis | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const updateRow = (id: string, patch: Partial<IngredientRow>) => {
    setRows((current) => current.map((row) => row.id === id ? { ...row, ...patch } : row));
    setAnalysis(null);
  };

  const removeRow = (id: string) => {
    setRows((current) => current.filter((row) => row.id !== id));
    setAnalysis(null);
  };

  const addIngredient = (name = '', weight: string | number = '') => {
    setRows((current) => [...current, makeRow(name, weight)]);
    setAnalysis(null);
  };

  const addCondiment = (name: string, weight: number) => {
    const existing = rows.find((row) => row.name.trim() === name);
    if (existing) {
      updateRow(existing.id, { weight: String(weight) });
      return;
    }
    addIngredient(name, weight);
  };

  const analyze = async () => {
    if (!dishName.trim()) {
      toast.error('请先输入菜品名称');
      return;
    }

    const filledRows = rows.filter((row) => row.name.trim() || row.weight.trim());
    const ingredients = toInputs(rows);
    if (filledRows.length > 0 && ingredients.length !== filledRows.length) {
      toast.error('每项配料都需要填写名称和大于 0 的克数');
      return;
    }

    setLoading(true);
    try {
      const response = await apiService.analyzeRecipe(dishName.trim(), ingredients);
      if (!response.success) {
        toast.error(response.message || '菜品分析失败');
        return;
      }

      setAnalysis(response.data);
      setRows(response.data.ingredients.map((ingredient) => makeRow(ingredient.name, ingredient.weight)));
      toast.success('配料热量已汇总', {
        description: `${response.data.totalWeight}g · ${response.data.totalEnergy} kcal`,
      });
    } catch {
      toast.error('菜品分析暂时不可用');
    } finally {
      setLoading(false);
    }
  };

  const save = async () => {
    if (!analysis) {
      return;
    }
    if (
      analysis.reviewRequired &&
      !window.confirm('模板或部分配料仍存在不确定因素。请确认你已经核对主料、用油和调味料克数，再继续保存。')
    ) {
      return;
    }

    setSaving(true);
    try {
      const response = await apiService.createFood({
        name: analysis.dishName,
        category: 'other',
        weight: analysis.totalWeight,
        protein: analysis.protein,
        fat: analysis.fat,
        carbs: analysis.carbs,
        energyPer100g: analysis.energyPer100g,
        ingredients: analysis.ingredients,
      });
      if (!response.success) {
        toast.error(response.message || '保存失败');
        return;
      }
      toast.success('复杂菜品已保存', {
        description: `${analysis.dishName} · ${response.data.energy} kcal`,
      });
      setDishName('');
      setRows([]);
      setAnalysis(null);
      await onSaved();
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="rounded-xl border p-6 mb-8" style={{ background: C.surface, borderColor: C.border }}>
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between mb-5">
        <div>
          <div className="flex items-center gap-2">
            <div className="w-2 h-5 rounded-full" style={{ background: C.warning }} />
            <h2 className="font-semibold text-lg" style={{ color: C.text }}>复杂菜品配料计算</h2>
          </div>
          <p className="text-xs mt-2" style={{ color: C.muted }}>
            主料、辅料、食用油、糖和酱料逐项计入。盐、酱油和醋也会保留在明细中。
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <span className="text-[10px] px-2 py-0.5 rounded-full" style={{ background: 'rgba(111,143,114,0.12)', color: C.primary }}>
            菜谱模板 已启用
          </span>
          <span className="text-[10px] px-2 py-0.5 rounded-full" style={{ background: apiStatus.model ? 'rgba(111,143,114,0.12)' : 'rgba(122,143,166,0.1)', color: apiStatus.model ? C.primary : C.muted }}>
            模型拆分 {apiStatus.model ? '已启用' : '未配置'}
          </span>
          <span className="text-[10px] px-2 py-0.5 rounded-full" style={{ background: apiStatus.storage === 'mysql' ? 'rgba(111,143,114,0.12)' : 'rgba(122,143,166,0.1)', color: apiStatus.storage === 'mysql' ? C.primary : C.muted }}>
            存储 {apiStatus.storage === 'mysql' ? 'MySQL' : '本地 JSON'}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div>
          <label className="block text-xs uppercase tracking-wider mb-1.5" style={{ color: C.muted }}>菜品名称</label>
          <div className="flex gap-2">
            <input
              value={dishName}
              onChange={(event) => {
                setDishName(event.target.value);
                setAnalysis(null);
              }}
              placeholder="例：鸡胸肉沙拉配芝麻酱"
              className="flex-1 rounded-lg px-3 py-2.5 text-sm outline-none"
              style={{ background: C.bg, border: `1px solid ${C.border}`, color: C.text }}
            />
            <button
              type="button"
              onClick={analyze}
              disabled={loading}
              className="px-3 py-2 rounded-lg text-xs font-semibold disabled:opacity-60"
              style={{ background: 'rgba(217,140,69,0.15)', border: '1px solid rgba(217,140,69,0.4)', color: C.warning }}
            >
              {loading ? '分析中...' : (rows.length ? '重新汇总' : '生成配料')}
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5 mt-3">
            {['鸡胸肉沙拉配芝麻酱', '蛋炒饭', '番茄炒蛋'].map((name) => (
              <button
                key={name}
                type="button"
                onClick={() => {
                  setDishName(name);
                  setRows([]);
                  setAnalysis(null);
                }}
                className="text-[11px] px-2 py-1 rounded-md"
                style={{ background: C.secondary, color: C.muted }}
              >
                {name}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between mt-5 mb-2">
            <p className="text-xs uppercase tracking-wider" style={{ color: C.muted }}>配料清单</p>
            <button type="button" onClick={() => addIngredient()} className="text-xs" style={{ color: C.primary }}>+ 添加配料</button>
          </div>
          <div className="space-y-2">
            {rows.length === 0 && (
              <p className="rounded-lg px-3 py-4 text-xs" style={{ background: C.bg, color: C.muted }}>
                可以按菜名生成常见配料，也可以手动添加实际用量。
              </p>
            )}
            {rows.map((row) => (
              <div key={row.id} className="grid grid-cols-[1fr_90px_28px] gap-2">
                <input
                  value={row.name}
                  onChange={(event) => updateRow(row.id, { name: event.target.value })}
                  placeholder="配料名称"
                  className="rounded-md px-2.5 py-2 text-sm outline-none"
                  style={{ background: C.bg, border: `1px solid ${C.border}`, color: C.text }}
                />
                <div className="relative">
                  <input
                    type="number"
                    min="0"
                    step="0.1"
                    value={row.weight}
                    onChange={(event) => updateRow(row.id, { weight: event.target.value })}
                    placeholder="克数"
                    className="w-full rounded-md px-2.5 py-2 pr-6 text-sm outline-none"
                    style={{ background: C.bg, border: `1px solid ${C.border}`, color: C.text }}
                  />
                  <span className="absolute right-2 top-2.5 text-xs" style={{ color: C.muted }}>g</span>
                </div>
                <button type="button" onClick={() => removeRow(row.id)} className="text-sm" style={{ color: C.error }}>×</button>
              </div>
            ))}
          </div>

          <p className="text-xs mt-4 mb-2" style={{ color: C.muted }}>快速补充调味料</p>
          <div className="flex flex-wrap gap-1.5">
            {condimentDefaults.map((item) => (
              <button
                key={item.name}
                type="button"
                onClick={() => addCondiment(item.name, item.weight)}
                className="text-[11px] px-2 py-1 rounded-md"
                style={{ background: 'rgba(217,140,69,0.1)', color: C.warning }}
              >
                + {item.name} {item.weight}g
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-lg border p-4" style={{ background: C.bg, borderColor: C.border }}>
          {!analysis ? (
            <div className="h-full min-h-48 flex items-center justify-center text-center">
              <p className="text-sm max-w-sm" style={{ color: C.muted }}>
                汇总后会展示每项配料热量。烹饪用油通常是最容易漏记的部分。
              </p>
            </div>
          ) : (
            <>
              <div className="flex items-start justify-between gap-3 mb-4">
                <div>
                  <p className="text-xs uppercase tracking-wider" style={{ color: C.muted }}>整份菜品</p>
                  <p className="text-3xl font-bold font-mono mt-1" style={{ color: C.primary }}>{analysis.totalEnergy} <span className="text-base font-normal" style={{ color: C.muted }}>kcal</span></p>
                  <p className="text-xs mt-1" style={{ color: C.muted }}>{analysis.totalWeight}g · {analysis.energyPer100g} kcal/100g</p>
                </div>
                <span className="text-xs px-2 py-1 rounded-full" style={{ color: analysis.reviewRequired ? C.warning : C.primary, background: analysis.reviewRequired ? 'rgba(217,140,69,0.12)' : 'rgba(111,143,114,0.12)' }}>
                  {analysis.reviewRequired ? '需要确认' : '已逐项计算'}
                </span>
              </div>
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {analysis.ingredients.map((ingredient, index) => (
                  <div key={`${ingredient.name}-${index}`} className="flex items-center justify-between gap-3 text-xs border-b pb-2" style={{ borderColor: C.border }}>
                    <div>
                      <span style={{ color: C.text }}>{ingredient.name}</span>
                      <span className="ml-2" style={{ color: C.muted }}>{ingredient.weight}g · {ingredient.sourceLabel}</span>
                    </div>
                    <span className="font-mono" style={{ color: ingredient.energy > 0 ? C.warning : C.muted }}>{ingredient.energy} kcal</span>
                  </div>
                ))}
              </div>
              <p className="text-xs leading-5 mt-4" style={{ color: analysis.reviewRequired ? C.warning : C.muted }}>{analysis.notice}</p>
              <button
                type="button"
                onClick={save}
                disabled={saving}
                className="w-full mt-4 py-2.5 rounded-lg text-sm font-semibold disabled:opacity-60"
                style={{ background: C.primary, color: '#FFFFFF' }}
              >
                {saving ? '保存中...' : '确认配料并保存记录'}
              </button>
            </>
          )}
        </div>
      </div>
    </section>
  );
};
