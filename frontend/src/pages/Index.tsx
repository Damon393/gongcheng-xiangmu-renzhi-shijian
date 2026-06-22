import { useState, useEffect, useCallback, useMemo } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import OmniflowBadge from '@/components/custom/OmniflowBadge';
import { RecipeCalculator } from '@/components/custom/RecipeCalculator';
import {
  apiService,
  Food,
  FoodStats,
  ChartData,
  DailySummary,
  NutritionAnalysis,
  NutritionApiStatus,
  NutritionInsight,
  TrendData,
} from '@/lib/api';
import { useLocalStorage } from '@/hooks/use-localStorage';
import { FOOD_CATEGORIES, ViewType } from '@/types/index';
import { UI_COLORS } from '@/config/theme';

// ─── AI Auto-fill button ───────────────────────────────────────────────────────
const AIFillButton = ({
  name,
  category,
  onFill,
}: {
  name: string;
  category?: string;
  onFill: (analysis: NutritionAnalysis) => void;
}) => {
  const [loading, setLoading] = useState(false);

  const handleClick = async () => {
    if (!name.trim()) {
      toast.error('请先输入食品名称');
      return;
    }
    setLoading(true);
    try {
      const res = await apiService.analyzeNutrition(name.trim(), category);
      if (res.success) {
        onFill(res.data);
        const pct = Math.round(res.data.confidence * 100);
        toast[res.data.reviewRequired ? 'warning' : 'success']('营养识别完成', {
          description: `${res.data.sourceLabel} · 置信度 ${pct}%${res.data.reviewRequired ? ' · 请确认结果' : ''}`,
        });
      } else {
        toast.error(res.message || 'AI 分析失败，请手动输入');
      }
    } catch {
      toast.error('AI 服务暂时不可用，请手动输入');
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={loading || !name.trim()}
      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-200 disabled:opacity-50"
      style={{
        background: loading ? 'rgba(111,143,114,0.1)' : 'rgba(111,143,114,0.15)',
        border: '1px solid rgba(111,143,114,0.4)',
        color: C.primary,
      }}
      onMouseEnter={e => { if (!loading) e.currentTarget.style.background = 'rgba(111,143,114,0.25)'; }}
      onMouseLeave={e => { e.currentTarget.style.background = loading ? 'rgba(111,143,114,0.1)' : 'rgba(111,143,114,0.15)'; }}
    >
      {loading ? (
        <>
          <svg className="w-3.5 h-3.5 animate-spin" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
          AI 分析中...
        </>
      ) : (
        <>
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
          </svg>
          智能识别
        </>
      )}
    </button>
  );
};

// ─── Color constants ───────────────────────────────────────────────────────────
const C = UI_COLORS;

// ─── Category helpers ──────────────────────────────────────────────────────────
const getCategoryColor = (cat: string) => FOOD_CATEGORIES[cat]?.color || C.muted;
const getCategoryLabel = (cat: string) => FOOD_CATEGORIES[cat]?.label || cat;
const getCategoryAbbr = (cat: string) => FOOD_CATEGORIES[cat]?.abbr || cat.slice(0, 1);

const CATEGORY_OPTIONS = [
  { value: 'grain', label: '谷物类' },
  { value: 'protein', label: '蛋白质类' },
  { value: 'vegetable', label: '蔬菜类' },
  { value: 'fruit', label: '水果类' },
  { value: 'dairy', label: '乳制品' },
  { value: 'fat', label: '油脂类' },
  { value: 'other', label: '其他类' },
];

const SEARCH_ALIASES: Record<string, string[]> = {
  grain: ['谷物', '主食', '米', '面', 'grain'],
  protein: ['蛋白质', '肉类', '鸡肉', '牛肉', '蛋', 'protein'],
  vegetable: ['蔬菜', '青菜', 'vegetable'],
  fruit: ['水果', 'fruit'],
  dairy: ['乳制品', '牛奶', '酸奶', 'dairy'],
  fat: ['油脂', '坚果', 'fat'],
  other: ['其他', 'other'],
};

// ─── Inline form state ─────────────────────────────────────────────────────────
interface FoodForm {
  name: string;
  category: string;
  weight: string;
  protein: string;
  fat: string;
  carbs: string;
  energyPer100g: string;
}

const emptyForm = (): FoodForm => ({
  name: '', category: 'other', weight: '100', protein: '0', fat: '0', carbs: '0', energyPer100g: '',
});

const calcPer100Energy = (f: FoodForm) => {
  const explicitEnergy = parseFloat(f.energyPer100g);
  if (Number.isFinite(explicitEnergy) && explicitEnergy >= 0 && f.energyPer100g.trim() !== '') {
    return explicitEnergy;
  }

  return (
    4 * parseFloat(f.protein || '0') +
    9 * parseFloat(f.fat || '0') +
    4 * parseFloat(f.carbs || '0')
  );
};

const calcEnergy = (f: FoodForm) =>
  Math.round(calcPer100Energy(f) * Math.max(0, parseFloat(f.weight || '0')) / 100);

const getServingMacros = (food: Pick<Food, 'weight' | 'protein' | 'fat' | 'carbs'>) => {
  const ratio = Math.max(0, food.weight) / 100;
  return {
    protein: food.protein * ratio,
    fat: food.fat * ratio,
    carbs: food.carbs * ratio,
  };
};

const parsePositiveNumber = (value: string) => {
  const parsed = parseFloat(value);
  return Number.isFinite(parsed) ? parsed : NaN;
};

const shouldAutoFillForm = (form: FoodForm) =>
  [form.protein, form.fat, form.carbs, form.energyPer100g]
    .every((value) => (parseFloat(value || '0') || 0) <= 0);

const useAutoNutritionFill = ({
  form,
  onFill,
  useCategoryHint = true,
}: {
  form: FoodForm;
  onFill: (analysis: NutritionAnalysis) => void;
  useCategoryHint?: boolean;
}) => {
  useEffect(() => {
    if (!form.name.trim() || !shouldAutoFillForm(form)) {
      return;
    }

    let active = true;
    const timer = window.setTimeout(async () => {
      try {
        const res = await apiService.analyzeNutrition(
          form.name.trim(),
          useCategoryHint ? form.category : undefined
        );
        if (active && res.success) {
          onFill(res.data);
        }
      } catch {
        // Silent fallback: manual button and backend auto-estimation still work.
      }
    }, 700);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [form, onFill, useCategoryHint]);
};

// ─── Pie chart SVG ─────────────────────────────────────────────────────────────
const PieChart = ({ data }: { data: { category: string; percentage: number }[] }) => {
  const COLORS = [C.primary, C.warning, C.accent, C.energy, C.error, C.muted, C.primaryDark];
  const cumulative = 0;
  const total = data.reduce((s, d) => s + d.percentage, 0);
  const r = 50;
  const cx = 60;
  const cy = 60;
  const circumference = 2 * Math.PI * r;

  const slices = data.reduce<{ category: string; percentage: number; dash: number; offset: number; color: string }[]>((acc, d, i) => {
    const runningTotal = acc.reduce((s, x) => s + x.percentage, 0);
    const pct = total > 0 ? d.percentage / total : 0;
    const offset = circumference * (1 - runningTotal / 100);
    const dash = circumference * pct;
    acc.push({ ...d, dash, offset, color: COLORS[i % COLORS.length] });
    return acc;
  }, []);

  return (
    <svg viewBox="0 0 120 120" className="w-32 h-32 flex-shrink-0">
      {slices.length === 0 ? (
        <circle cx={cx} cy={cy} r={r} fill="none" stroke={C.border} strokeWidth={20} />
      ) : (
        slices.map((s, i) => (
          <circle
            key={i}
            cx={cx} cy={cy} r={r}
            fill="none"
            stroke={s.color}
            strokeWidth={20}
            strokeDasharray={`${s.dash} ${circumference - s.dash}`}
            strokeDashoffset={s.offset}
            transform={`rotate(-90 ${cx} ${cy})`}
          />
        ))
      )}
      <circle cx={cx} cy={cy} r={35} fill={C.surface} />
      <text x={cx} y={cy - 5} textAnchor="middle" fill={C.text} fontSize={10} fontWeight="bold">能量</text>
      <text x={cx} y={cy + 8} textAnchor="middle" fill={C.muted} fontSize={8}>占比</text>
    </svg>
  );
};

// ─── Bar chart ─────────────────────────────────────────────────────────────────
const BarChart = ({ data }: { data: { name: string; energy: number; category: string }[] }) => {
  const max = Math.max(...data.map(d => d.energy), 1);
  return (
    <div className="flex items-end gap-2 h-40 px-2">
      {data.map((d, i) => (
        <div key={i} className="flex flex-col items-center gap-1 flex-1 min-w-0">
          <span className="text-xs font-mono" style={{ color: C.muted }}>{d.energy}</span>
          <div
            className="w-full rounded-t-md transition-all duration-500"
            style={{ height: `${(d.energy / max) * 100}%`, background: getCategoryColor(d.category), minHeight: 4 }}
          />
          <span className="text-xs text-center truncate w-full" style={{ color: C.muted }}>{d.name}</span>
        </div>
      ))}
      {data.length === 0 && (
        <div className="flex-1 flex items-center justify-center" style={{ color: C.muted }}>
          <span className="text-sm">暂无数据</span>
        </div>
      )}
    </div>
  );
};

const TrendChart = ({ data }: { data: TrendData['points'] }) => {
  const maxEnergy = Math.max(...data.map((item) => item.totalEnergy), 1);

  return (
    <div className="space-y-4">
      <div className="flex items-end gap-2 h-52">
        {data.map((item) => (
          <div key={item.label} className="flex-1 flex flex-col items-center gap-2 min-w-0">
            <span className="text-[11px] font-mono" style={{ color: C.muted }}>
              {item.totalEnergy}
            </span>
            <div className="w-full rounded-t-lg transition-all duration-500" style={{ height: `${(item.totalEnergy / maxEnergy) * 100}%`, minHeight: 4, background: 'linear-gradient(180deg, #8FAE92 0%, #6F8F72 100%)' }} />
            <span className="text-[11px] truncate w-full text-center" style={{ color: C.muted }}>
              {item.label}
            </span>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {data.slice(-4).map((item) => (
          <div key={`${item.label}-detail`} className="rounded-lg p-3 border" style={{ background: C.bg, borderColor: C.border }}>
            <div className="text-xs mb-2" style={{ color: C.muted }}>{item.label}</div>
            <div className="text-sm font-mono" style={{ color: C.text }}>{item.totalEnergy} kcal</div>
            <div className="text-[11px] mt-1" style={{ color: C.muted }}>
              P {item.protein} / F {item.fat} / C {item.carbs}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

const MacroRatioChart = ({ protein, fat, carbs }: { protein: number; fat: number; carbs: number }) => {
  const macroEnergy = [
    { label: '蛋白质', value: protein * 4, color: C.primary },
    { label: '脂肪', value: fat * 9, color: C.warning },
    { label: '碳水', value: carbs * 4, color: C.accent },
  ];
  const total = macroEnergy.reduce((sum, item) => sum + item.value, 0) || 1;

  return (
    <div className="space-y-3">
      {macroEnergy.map((item) => {
        const percentage = Math.round((item.value / total) * 100);
        return (
          <div key={item.label}>
            <div className="flex items-center justify-between text-sm mb-1">
              <span style={{ color: C.text }}>{item.label}</span>
              <span className="font-mono" style={{ color: item.color }}>{percentage}%</span>
            </div>
            <div className="h-2 rounded-full overflow-hidden" style={{ background: C.border }}>
              <div className="h-full rounded-full" style={{ width: `${percentage}%`, background: item.color }} />
            </div>
          </div>
        );
      })}
    </div>
  );
};

// ─── Food form modal ───────────────────────────────────────────────────────────
const FoodModal = ({
  open, onClose, onSave, editFood,
}: {
  open: boolean;
  onClose: () => void;
  onSave: (form: FoodForm) => Promise<void>;
  editFood: Food | null;
}) => {
  const [form, setForm] = useState<FoodForm>(emptyForm());
  const [saving, setSaving] = useState(false);
  const [nutritionAnalysis, setNutritionAnalysis] = useState<NutritionAnalysis | null>(null);

  useEffect(() => {
    if (editFood) {
      setForm({
        name: editFood.name,
        category: editFood.category,
        weight: String(editFood.weight),
        protein: String(editFood.protein),
        fat: String(editFood.fat),
        carbs: String(editFood.carbs),
        energyPer100g: editFood.energyPer100g == null ? '' : String(editFood.energyPer100g),
      });
    } else {
      setForm(emptyForm());
    }
    setNutritionAnalysis(null);
  }, [editFood, open]);

  if (!open) return null;

  const energy = calcEnergy(form);

  const handleSave = async () => {
    if (!form.name.trim()) { toast.error('请输入食品名称'); return; }
    if (nutritionAnalysis?.reviewRequired && !window.confirm('该识别结果存在不确定因素。请确认你已核对食品标签、烹饪方式或实际配方，再继续保存。')) {
      return;
    }
    setSaving(true);
    try {
      await onSave(form);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleAIFill = useCallback((analysis: NutritionAnalysis) => {
    setForm(prev => ({
      ...prev,
      category: analysis.category,
      protein: String(analysis.protein),
      fat: String(analysis.fat),
      carbs: String(analysis.carbs),
      energyPer100g: String(analysis.energyPer100g),
    }));
    setNutritionAnalysis(analysis);
  }, []);

  useAutoNutritionFill({
    form,
    onFill: handleAIFill,
  });

  const inp = (field: keyof FoodForm, label: string, type = 'text', placeholder = '') => (
    <div>
      <label className="block text-xs font-medium uppercase tracking-wider mb-1.5" style={{ color: C.muted }}>{label}</label>
      <input
        type={type}
        value={form[field]}
        onChange={e => setForm(prev => ({ ...prev, [field]: e.target.value }))}
        placeholder={placeholder}
        step={type === 'number' ? '0.1' : undefined}
        min={type === 'number' ? '0' : undefined}
        className="w-full rounded-lg px-3 py-2.5 text-sm outline-none transition-all duration-200"
        style={{ background: C.bg, border: `1px solid ${C.border}`, color: C.text }}
        onFocus={e => (e.target.style.borderColor = C.primary)}
        onBlur={e => (e.target.style.borderColor = C.border)}
      />
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.7)' }}>
      <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-xl border p-6" style={{ background: C.surface, borderColor: C.border }}>
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-semibold" style={{ color: C.text }}>
            {editFood ? '编辑食品' : '添加食品'}
          </h2>
          <button onClick={onClose} className="p-1.5 rounded-md transition-colors" style={{ color: C.muted }}
            onMouseEnter={e => (e.currentTarget.style.color = C.text)}
            onMouseLeave={e => (e.currentTarget.style.color = C.muted)}>
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="space-y-4">
          {/* Name field with AI button */}
          <div>
            <label className="block text-xs font-medium uppercase tracking-wider mb-1.5" style={{ color: C.muted }}>食品名称</label>
            <div className="flex gap-2">
              <input
                type="text"
                value={form.name}
                onChange={e => {
                  setForm(prev => ({ ...prev, name: e.target.value, protein: '0', fat: '0', carbs: '0', energyPer100g: '' }));
                  setNutritionAnalysis(null);
                }}
                placeholder="例：全麦面包"
                className="flex-1 rounded-lg px-3 py-2.5 text-sm outline-none transition-all duration-200"
                style={{ background: C.bg, border: `1px solid ${C.border}`, color: C.text }}
                onFocus={e => (e.target.style.borderColor = C.primary)}
                onBlur={e => (e.target.style.borderColor = C.border)}
              />
              <AIFillButton name={form.name} category={form.category} onFill={handleAIFill} />
            </div>
            <p className="text-xs mt-1" style={{ color: C.muted }}>先查本地库，再按配置调用 USDA 与模型 API；复杂食品请核对结果</p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium uppercase tracking-wider mb-1.5" style={{ color: C.muted }}>食品类别</label>
              <select
                value={form.category}
                onChange={e => {
                  setForm(prev => ({ ...prev, category: e.target.value, protein: '0', fat: '0', carbs: '0', energyPer100g: '' }));
                  setNutritionAnalysis(null);
                }}
                className="w-full rounded-lg px-3 py-2.5 text-sm outline-none transition-all duration-200"
                style={{ background: C.bg, border: `1px solid ${C.border}`, color: C.text }}
              >
                {CATEGORY_OPTIONS.map(o => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>
            {inp('weight', '重量 (g)', 'number', '100')}
          </div>

          <div className="rounded-lg p-4 border" style={{ background: C.bg, borderColor: C.border }}>
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs uppercase tracking-wider" style={{ color: C.muted }}>营养成分 (g/100g)</p>
              {nutritionAnalysis !== null && (
                <span className="text-xs px-2 py-0.5 rounded-full font-medium" style={{ background: nutritionAnalysis.reviewRequired ? 'rgba(217,140,69,0.15)' : 'rgba(111,143,114,0.15)', color: nutritionAnalysis.reviewRequired ? C.warning : C.primary }}>
                  {nutritionAnalysis.sourceLabel} {Math.round(nutritionAnalysis.confidence * 100)}%
                </span>
              )}
            </div>
            <div className="space-y-3">
              {[
                { field: 'protein' as keyof FoodForm, label: '蛋白质', color: C.primary, mult: '×4' },
                { field: 'fat' as keyof FoodForm, label: '脂肪', color: C.warning, mult: '×9' },
                { field: 'carbs' as keyof FoodForm, label: '碳水化合物', color: C.accent, mult: '×4' },
              ].map(({ field, label, color, mult }) => (
                <div key={field} className="flex items-center gap-3">
                  <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: color }} />
                  <label className="text-sm w-20 flex-shrink-0" style={{ color: C.muted }}>{label}</label>
                  <input
                    type="number"
                    value={form[field]}
                    onChange={e => {
                      setForm(prev => ({ ...prev, [field]: e.target.value, energyPer100g: '' }));
                      setNutritionAnalysis(null);
                    }}
                    placeholder="0.0"
                    step="0.1"
                    min="0"
                    className="flex-1 rounded-md px-2.5 py-1.5 text-sm outline-none transition-all duration-200"
                    style={{ background: C.surface, border: `1px solid ${C.border}`, color: C.text }}
                    onFocus={e => (e.target.style.borderColor = C.primary)}
                    onBlur={e => (e.target.style.borderColor = C.border)}
                  />
                  <span className="text-xs font-mono" style={{ color: C.muted }}>{mult}</span>
                </div>
              ))}
              <div className="flex items-center gap-3 pt-2 border-t" style={{ borderColor: C.border }}>
                <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: C.error }} />
                <label className="text-sm w-20 flex-shrink-0" style={{ color: C.muted }}>标准热量</label>
                <input
                  type="number"
                  value={form.energyPer100g}
                  onChange={e => { setForm(prev => ({ ...prev, energyPer100g: e.target.value })); setNutritionAnalysis(null); }}
                  placeholder="留空则按公式计算"
                  step="1"
                  min="0"
                  max="1000"
                  className="flex-1 min-w-0 rounded-md px-2.5 py-1.5 text-sm outline-none transition-all duration-200"
                  style={{ background: C.surface, border: `1px solid ${C.border}`, color: C.text }}
                />
                <span className="text-xs font-mono" style={{ color: C.muted }}>kcal</span>
              </div>
            </div>
          </div>
          {nutritionAnalysis && (
            <div className="rounded-lg p-3 text-xs leading-5 border" style={{ background: nutritionAnalysis.reviewRequired ? 'rgba(217,140,69,0.08)' : 'rgba(111,143,114,0.08)', borderColor: nutritionAnalysis.reviewRequired ? 'rgba(217,140,69,0.35)' : 'rgba(111,143,114,0.3)', color: nutritionAnalysis.reviewRequired ? C.warning : C.primary }}>
              <p className="font-medium">{nutritionAnalysis.reviewRequired ? '结果需要确认' : '已匹配参考数据'}</p>
              <p className="mt-1" style={{ color: C.muted }}>{nutritionAnalysis.notice}</p>
            </div>
          )}

          {/* Energy preview */}
          <div className="rounded-lg p-4 flex items-center justify-between" style={{ background: 'rgba(111,143,114,0.1)', border: `1px solid rgba(111,143,114,0.3)` }}>
            <div>
              <p className="text-xs uppercase tracking-wider font-medium" style={{ color: C.primary }}>计算能量值</p>
              <p className="text-3xl font-bold font-mono mt-1" style={{ color: C.energy }}>
                {energy} <span className="text-base font-normal" style={{ color: C.muted }}>kcal</span>
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs" style={{ color: C.muted }}>计算口径</p>
              <p className="text-xs font-mono mt-0.5 max-w-40" style={{ color: C.muted }}>标准热量优先，缺失时使用 4P + 9F + 4C</p>
            </div>
          </div>
        </div>

        <div className="flex gap-3 mt-6">
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex-1 py-2.5 rounded-lg font-semibold text-sm transition-all duration-200 hover:-translate-y-0.5 disabled:opacity-60"
            style={{ background: C.primary, color: '#FFFFFF' }}
          >
            {saving ? '保存中...' : (editFood ? '保存修改' : '计算并保存')}
          </button>
          <button
            onClick={onClose}
            className="px-4 py-2.5 rounded-lg text-sm transition-all duration-200"
            style={{ border: `1px solid ${C.border}`, color: C.muted }}
          >
            取消
          </button>
        </div>
      </div>
    </div>
  );
};

// ─── Delete confirm modal ──────────────────────────────────────────────────────
const DeleteModal = ({ food, onConfirm, onCancel }: { food: Food | null; onConfirm: () => void; onCancel: () => void }) => {
  if (!food) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.7)' }}>
      <div className="w-full max-w-sm rounded-xl border p-6" style={{ background: C.surface, borderColor: C.border }}>
        <h2 className="text-lg font-semibold mb-2" style={{ color: C.text }}>确认删除</h2>
        <p className="text-sm mb-6" style={{ color: C.muted }}>确定要删除「{food.name}」的检测记录吗？此操作不可撤销。</p>
        <div className="flex gap-3">
          <button
            onClick={onConfirm}
            className="flex-1 py-2.5 rounded-lg font-semibold text-sm transition-all duration-200"
            style={{ background: C.error, color: '#fff' }}
          >
            确认删除
          </button>
          <button
            onClick={onCancel}
            className="flex-1 py-2.5 rounded-lg text-sm transition-all duration-200"
            style={{ border: `1px solid ${C.border}`, color: C.muted }}
          >
            取消
          </button>
        </div>
      </div>
    </div>
  );
};

// ─── Main Index component ──────────────────────────────────────────────────────
const Index = () => {
  const { logout, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [view, setView] = useState<ViewType>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Data state
  const [foods, setFoods] = useState<Food[]>([]);
  const [stats, setStats] = useState<FoodStats>({ totalCount: 0, avgEnergy: 0, monthlyCount: 0, categoryCount: 0 });
  const [chartData, setChartData] = useState<ChartData>({ topFoods: [], categoryData: [] });
  const [trendData, setTrendData] = useState<TrendData>({ period: 'month', points: [], summary: { totalEnergy: 0, totalProtein: 0, totalFat: 0, totalCarbs: 0, totalRecords: 0 } });
  const [dailySummary, setDailySummary] = useState<DailySummary>({
    date: '',
    totalEnergy: 0,
    totalProtein: 0,
    totalFat: 0,
    totalCarbs: 0,
    totalRecords: 0,
    foods: [],
  });
  const [dailyGoal, setDailyGoal] = useLocalStorage('nutrition-daily-goal', 2000);
  const [nutritionInsight, setNutritionInsight] = useState<NutritionInsight | null>(null);
  const [nutritionApiStatus, setNutritionApiStatus] = useState<NutritionApiStatus>({
    localDatabase: true,
    foodDataCentral: false,
    model: false,
    recipeTemplates: true,
    storage: 'local-json',
  });
  const [insightLoading, setInsightLoading] = useState(false);
  const [trendPeriod, setTrendPeriod] = useState<'week' | 'month' | 'year'>('month');
  const [loading, setLoading] = useState(false);

  // Search/filter
  const [search, setSearch] = useState('');
  const [filterCategory, setFilterCategory] = useState('all');

  // Pagination
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 10;

  // Modals
  const [modalOpen, setModalOpen] = useState(false);
  const [editFood, setEditFood] = useState<Food | null>(null);
  const [deleteFood, setDeleteFood] = useState<Food | null>(null);

  // Calculator (dashboard quick calc)
  const [calcForm, setCalcForm] = useState<FoodForm>(emptyForm());
  const [calcNutritionAnalysis, setCalcNutritionAnalysis] = useState<NutritionAnalysis | null>(null);
  const calcEnergy_ = calcEnergy(calcForm);

  // Chart tab
  const [chartTab, setChartTab] = useState<'bar' | 'pie'>('bar');

  // User info from token
  const [userName, setUserName] = useState('');
  useEffect(() => {
    const token = localStorage.getItem('token');
    if (token) {
      try {
        const payload = JSON.parse(atob(token.split('.')[1]));
        setUserName(payload.email?.split('@')[0] || '用户');
      } catch { setUserName('用户'); }
    }
  }, []);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [foodsRes, statsRes, chartRes, trendRes, dailyRes, nutritionStatusRes] = await Promise.all([
        apiService.getFoods(),
        apiService.getFoodStats(),
        apiService.getChartData(),
        apiService.getTrendData(trendPeriod),
        apiService.getDailySummary(),
        apiService.getNutritionApiStatus(),
      ]);
      if (foodsRes.success) setFoods(foodsRes.data);
      if (statsRes.success) setStats(statsRes.data);
      if (chartRes.success) setChartData(chartRes.data);
      if (trendRes.success) setTrendData(trendRes.data);
      if (dailyRes.success) setDailySummary(dailyRes.data);
      if (nutritionStatusRes.success) setNutritionApiStatus(nutritionStatusRes.data);
    } catch {
      toast.error('数据加载失败');
    } finally {
      setLoading(false);
    }
  }, [trendPeriod]);

  useEffect(() => {
    if (isAuthenticated === true) fetchAll();
  }, [isAuthenticated, fetchAll]);

  const macroTotals = useMemo(() => {
    return foods.reduce(
      (acc, food) => {
        const macros = getServingMacros(food);
        acc.protein += macros.protein;
        acc.fat += macros.fat;
        acc.carbs += macros.carbs;
        return acc;
      },
      { protein: 0, fat: 0, carbs: 0 }
    );
  }, [foods]);

  const dailyGoalValue = Math.max(800, Math.min(6000, Number(dailyGoal) || 2000));
  const dailyProgress = Math.min(100, Math.round((dailySummary.totalEnergy / dailyGoalValue) * 100));
  const dailyRemaining = dailyGoalValue - dailySummary.totalEnergy;

  // Filtered foods
  const filteredFoods = useMemo(() => {
    return foods.filter(f => {
      const normalizedSearch = search.trim().toLowerCase();
      const aliases = SEARCH_ALIASES[f.category] || [];
      const matchSearch =
        !normalizedSearch ||
        f.name.toLowerCase().includes(normalizedSearch) ||
        getCategoryLabel(f.category).toLowerCase().includes(normalizedSearch) ||
        aliases.some((alias) => alias.toLowerCase().includes(normalizedSearch));
      const matchCat = filterCategory === 'all' || f.category === filterCategory;
      return matchSearch && matchCat;
    });
  }, [foods, search, filterCategory]);

  const totalPages = Math.max(1, Math.ceil(filteredFoods.length / PAGE_SIZE));
  const pagedFoods = filteredFoods.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  useEffect(() => { setPage(1); }, [search, filterCategory]);

  const handleSaveFood = async (form: FoodForm) => {
    const weight = parsePositiveNumber(form.weight);
    const protein = parsePositiveNumber(form.protein);
    const fat = parsePositiveNumber(form.fat);
    const carbs = parsePositiveNumber(form.carbs);
    const energyPer100g = form.energyPer100g.trim() === ''
      ? undefined
      : parsePositiveNumber(form.energyPer100g);

    if (!form.name.trim()) {
      toast.error('请输入食品名称');
      throw new Error('食品名称不能为空');
    }

    if (!Number.isFinite(weight) || weight <= 0) {
      toast.error('请输入正确的重量，且必须大于 0');
      throw new Error('重量不合法');
    }

    if ([protein, fat, carbs].some((value) => !Number.isFinite(value) || value < 0)) {
      toast.error('营养成分必须是大于等于 0 的数字');
      throw new Error('营养成分不合法');
    }

    if (energyPer100g !== undefined && (!Number.isFinite(energyPer100g) || energyPer100g < 0 || energyPer100g > 1000)) {
      toast.error('标准热量必须是 0 到 1000 之间的数字');
      throw new Error('标准热量不合法');
    }

    if (editFood) {
      const res = await apiService.updateFood(editFood.id, {
        name: form.name,
        category: form.category,
        weight,
        protein,
        fat,
        carbs,
        energyPer100g,
      });
      if (res.success) {
        toast.success('修改成功');
        await fetchAll();
      } else {
        toast.error(res.message || '修改失败');
        throw new Error(res.message);
      }
    } else {
      const res = await apiService.createFood({
        name: form.name,
        category: form.category,
        weight,
        protein,
        fat,
        carbs,
        energyPer100g,
      });
      if (res.success) {
        toast.success('添加成功', { description: `能量: ${res.data.energy} kcal` });
        await fetchAll();
      } else {
        toast.error(res.message || '添加失败');
        throw new Error(res.message);
      }
    }
  };

  const handleSaveCalc = async () => {
    if (!calcForm.name.trim()) { toast.error('请输入食品名称'); return; }
    if (calcNutritionAnalysis?.reviewRequired && !window.confirm('该识别结果存在不确定因素。请确认你已核对食品标签、烹饪方式或实际配方，再继续保存。')) {
      return;
    }
    const weight = parsePositiveNumber(calcForm.weight);
    if (!Number.isFinite(weight) || weight <= 0) {
      toast.error('请输入正确的重量，且必须大于 0');
      return;
    }
    const res = await apiService.createFood({
      name: calcForm.name,
      category: calcForm.category,
      weight,
      protein: Math.max(0, parseFloat(calcForm.protein) || 0),
      fat: Math.max(0, parseFloat(calcForm.fat) || 0),
      carbs: Math.max(0, parseFloat(calcForm.carbs) || 0),
      energyPer100g: calcForm.energyPer100g.trim() === ''
        ? undefined
        : Math.max(0, parseFloat(calcForm.energyPer100g) || 0),
    });
    if (res.success) {
      toast.success('保存成功', { description: `${calcForm.name} · ${res.data.energy} kcal` });
      setCalcForm(emptyForm());
      setCalcNutritionAnalysis(null);
      await fetchAll();
    } else {
      toast.error(res.message || '保存失败');
    }
  };

  const handleCalcAIFill = useCallback((analysis: NutritionAnalysis) => {
    setCalcForm((prev) => ({ ...prev, category: analysis.category, protein: String(analysis.protein), fat: String(analysis.fat), carbs: String(analysis.carbs), energyPer100g: String(analysis.energyPer100g) }));
    setCalcNutritionAnalysis(analysis);
  }, []);

  useAutoNutritionFill({
    form: calcForm,
    onFill: handleCalcAIFill,
    useCategoryHint: false,
  });

  const handleDelete = async () => {
    if (!deleteFood) return;
    const res = await apiService.deleteFood(deleteFood.id);
    if (res.success) {
      toast.success('删除成功');
      setDeleteFood(null);
      await fetchAll();
    } else {
      toast.error('删除失败');
    }
  };

  const handleGenerateInsight = async () => {
    setInsightLoading(true);
    try {
      const res = await apiService.getNutritionInsight(dailySummary, dailyGoalValue);
      if (res.success) {
        setNutritionInsight(res.data);
      } else {
        toast.error(res.message || '智能建议生成失败');
      }
    } catch {
      toast.error('智能建议暂时不可用');
    } finally {
      setInsightLoading(false);
    }
  };

  const handleExportCsv = () => {
    if (filteredFoods.length === 0) {
      toast.error('暂无可导出的记录');
      return;
    }

    const header = ['食品名称', '类别', '重量(g)', '蛋白质(g)', '脂肪(g)', '碳水(g)', '能量(kcal)', '检测时间'];
    const rows = filteredFoods.map((food) => [
      food.name,
      getCategoryLabel(food.category),
      food.weight,
      food.protein,
      food.fat,
      food.carbs,
      food.energy,
      formatDate(food.detectedAt),
    ]);
    const csv = [header, ...rows]
      .map((row) =>
        row
          .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
          .join(',')
      )
      .join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `nutrition-records-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success('CSV 导出成功');
  };

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const navItems: { key: ViewType; label: string }[] = [
    { key: 'dashboard', label: '仪表盘' },
    { key: 'foods', label: '食品管理' },
    { key: 'records', label: '检测记录' },
    { key: 'analytics', label: '数据分析' },
  ];

  const formatDate = (d: string) => {
    const dt = new Date(d);
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')} ${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
  };

  // ─── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen" style={{ background: C.bg, color: C.text, fontFamily: 'system-ui, sans-serif' }}>
      {/* ── Navbar ── */}
      <nav className="sticky top-0 z-40 border-b" style={{ background: C.surface, borderColor: C.border }}>
        <div className="max-w-screen-xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            {/* Logo */}
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: C.primary }}>
                <svg className="w-5 h-5" style={{ color: '#FFFFFF' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 3H5a2 2 0 00-2 2v4m6-6h10a2 2 0 012 2v4M9 3v18m0 0h10a2 2 0 002-2V9M9 21H5a2 2 0 01-2-2V9m0 0h18" />
                </svg>
              </div>
              <div>
                <span className="font-bold text-lg tracking-tight" style={{ color: C.text }}>食品能量检测</span>
                <span className="text-xs ml-1 font-mono tracking-widest uppercase" style={{ color: C.primary }}>Lab System</span>
              </div>
            </div>

            {/* Desktop nav */}
            <div className="hidden md:flex items-center gap-1">
              {navItems.map(n => (
                <button
                  key={n.key}
                  onClick={() => setView(n.key)}
                  className="px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200"
                  style={{
                    color: view === n.key ? C.primary : C.muted,
                    background: view === n.key ? 'rgba(111,143,114,0.1)' : 'transparent',
                  }}
                >
                  {n.label}
                </button>
              ))}
            </div>

            {/* User + logout */}
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full flex items-center justify-center" style={{ background: 'rgba(111,143,114,0.2)', border: `1px solid rgba(111,143,114,0.4)` }}>
                <span className="text-xs font-bold" style={{ color: C.primary }}>{userName.slice(0, 1).toUpperCase()}</span>
              </div>
              <div className="hidden sm:block">
                <p className="text-sm font-medium" style={{ color: C.text }}>{userName}</p>
              </div>
              <button
                onClick={handleLogout}
                className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-200"
                style={{ border: `1px solid ${C.border}`, color: C.muted }}
                onMouseEnter={e => { e.currentTarget.style.borderColor = C.error; e.currentTarget.style.color = C.error; }}
                onMouseLeave={e => { e.currentTarget.style.borderColor = C.border; e.currentTarget.style.color = C.muted; }}
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                </svg>
                退出
              </button>
              {/* Mobile hamburger */}
              <button
                className="md:hidden p-2 rounded-lg"
                style={{ color: C.muted }}
                onClick={() => setMobileMenuOpen(o => !o)}
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  {mobileMenuOpen
                    ? <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    : <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />}
                </svg>
              </button>
            </div>
          </div>

          {/* Mobile menu */}
          {mobileMenuOpen && (
            <div className="md:hidden border-t pb-3 pt-2" style={{ borderColor: C.border }}>
              {navItems.map(n => (
                <button
                  key={n.key}
                  onClick={() => { setView(n.key); setMobileMenuOpen(false); }}
                  className="w-full text-left px-4 py-2.5 text-sm font-medium transition-all duration-200"
                  style={{ color: view === n.key ? C.primary : C.muted }}
                >
                  {n.label}
                </button>
              ))}
              <button
                onClick={handleLogout}
                className="w-full text-left px-4 py-2.5 text-sm font-medium"
                style={{ color: C.error }}
              >
                退出登录
              </button>
            </div>
          )}
        </div>
      </nav>

      {/* ── Main content ── */}
      <div className="max-w-screen-xl mx-auto px-4 sm:px-6 lg:px-8 py-8">

        {/* Page header */}
        <div className="mb-8">
          <div className="flex items-center gap-2 mb-2">
            <span className="text-xs font-mono tracking-widest uppercase" style={{ color: C.primary }}>
              Dashboard / {navItems.find(n => n.key === view)?.label}
            </span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight" style={{ color: C.text }}>食品能量检测管理</h1>
          <p className="mt-1" style={{ color: C.muted }}>实时监控食品营养数据，自动计算能量值，高效管理检测记录</p>
        </div>

        {/* ══════════════════════════════════════════════════════════════════════ */}
        {/* DASHBOARD VIEW */}
        {/* ══════════════════════════════════════════════════════════════════════ */}
        {view === 'dashboard' && (
          <>
            {/* Stats cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
              {[
                { icon: '📦', label: '食品记录总数', value: stats.totalCount, badge: '+12%', badgeColor: C.primary, iconBg: 'rgba(111,143,114,0.15)' },
                { icon: '⚡', label: '平均能量 (kcal)', value: stats.avgEnergy.toLocaleString(), badge: '今日', badgeColor: C.warning, iconBg: 'rgba(217,140,69,0.15)' },
                { icon: '📋', label: '本月检测次数', value: stats.monthlyCount, badge: `+${Math.max(0, stats.monthlyCount - 1)}`, badgeColor: C.primary, iconBg: 'rgba(143,174,146,0.15)' },
                { icon: '🏷️', label: '食品类别数量', value: stats.categoryCount, badge: '分类', badgeColor: C.muted, iconBg: 'rgba(200,92,92,0.15)' },
              ].map((s, i) => (
                <div key={i} className="rounded-xl p-5 border transition-all duration-300 group" style={{ background: C.surface, borderColor: C.border }}
                  onMouseEnter={e => (e.currentTarget.style.borderColor = 'rgba(111,143,114,0.4)')}
                  onMouseLeave={e => (e.currentTarget.style.borderColor = C.border)}>
                  <div className="flex items-start justify-between mb-3">
                    <div className="w-10 h-10 rounded-lg flex items-center justify-center text-lg" style={{ background: s.iconBg }}>
                      {s.icon}
                    </div>
                    <span className="text-xs font-medium px-2 py-0.5 rounded-full" style={{ color: s.badgeColor, background: `${s.badgeColor}18` }}>
                      {s.badge}
                    </span>
                  </div>
                  <p className="text-2xl font-bold font-mono" style={{ color: C.text }}>{s.value}</p>
                  <p className="text-sm mt-1" style={{ color: C.muted }}>{s.label}</p>
                </div>
              ))}
            </div>

            {/* Daily monitoring */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
              <div className="lg:col-span-2 rounded-xl border p-6" style={{ background: C.surface, borderColor: C.border }}>
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-5">
                  <div>
                    <div className="flex items-center gap-2">
                      <div className="w-2 h-5 rounded-full" style={{ background: C.primary }} />
                      <h2 className="font-semibold text-lg" style={{ color: C.text }}>今日摄入监控</h2>
                    </div>
                    <p className="text-xs mt-2" style={{ color: C.muted }}>按实际食用重量统计，不再局限于每 100g 参考值</p>
                  </div>
                  <label className="flex items-center gap-2 text-xs" style={{ color: C.muted }}>
                    每日目标
                    <input
                      type="number"
                      value={dailyGoal}
                      min="800"
                      max="6000"
                      step="50"
                      onChange={(event) => setDailyGoal(Math.max(800, Math.min(6000, Number(event.target.value) || 2000)))}
                      className="w-24 rounded-md px-2 py-1.5 text-right font-mono outline-none"
                      style={{ background: C.bg, border: `1px solid ${C.border}`, color: C.text }}
                    />
                    kcal
                  </label>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-3">
                  <div>
                    <p className="text-xs uppercase tracking-wider" style={{ color: C.muted }}>今日已记录</p>
                    <p className="text-4xl font-bold font-mono mt-1" style={{ color: dailyRemaining >= 0 ? C.energy : C.error }}>
                      {dailySummary.totalEnergy}
                      <span className="text-base font-normal ml-1" style={{ color: C.muted }}>/ {dailyGoalValue} kcal</span>
                    </p>
                  </div>
                  <p className="text-sm font-medium" style={{ color: dailyRemaining >= 0 ? C.primary : C.error }}>
                    {dailyRemaining >= 0 ? `还可摄入 ${dailyRemaining} kcal` : `已超出 ${Math.abs(dailyRemaining)} kcal`}
                  </p>
                </div>
                <div className="h-3 rounded-full overflow-hidden" style={{ background: C.border }}>
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${dailyProgress}%`,
                      background: dailyRemaining >= 0 ? 'linear-gradient(90deg, #6F8F72 0%, #8FAE92 100%)' : C.error,
                    }}
                  />
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5">
                  {[
                    { label: '今日记录', value: dailySummary.totalRecords, unit: '份', color: C.text },
                    { label: '蛋白质', value: dailySummary.totalProtein, unit: 'g', color: C.primary },
                    { label: '脂肪', value: dailySummary.totalFat, unit: 'g', color: C.warning },
                    { label: '碳水', value: dailySummary.totalCarbs, unit: 'g', color: C.accent },
                  ].map((item) => (
                    <div key={item.label} className="rounded-lg p-3 border" style={{ background: C.bg, borderColor: C.border }}>
                      <p className="text-xs" style={{ color: C.muted }}>{item.label}</p>
                      <p className="text-lg font-mono mt-1" style={{ color: item.color }}>{item.value}{item.unit}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border p-6" style={{ background: C.surface, borderColor: C.border }}>
                <div className="flex items-center justify-between gap-3 mb-4">
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-5 rounded-full" style={{ background: C.warning }} />
                    <h2 className="font-semibold text-lg" style={{ color: C.text }}>智能饮食建议</h2>
                  </div>
                  {nutritionInsight && (
                    <span className="text-[10px] px-2 py-0.5 rounded-full font-medium" style={{ background: 'rgba(111,143,114,0.15)', color: C.primary }}>
                      {nutritionInsight.source === 'ai' ? 'AI 生成' : '本地规则'}
                    </span>
                  )}
                </div>
                {nutritionInsight ? (
                  <div>
                    <p className="font-semibold" style={{ color: C.text }}>{nutritionInsight.headline}</p>
                    <p className="text-xs leading-5 mt-2" style={{ color: C.muted }}>{nutritionInsight.summary}</p>
                    <div className="space-y-2 mt-4">
                      {nutritionInsight.tips.map((tip) => (
                        <div key={tip} className="flex gap-2 text-xs leading-5">
                          <span style={{ color: C.primary }}>•</span>
                          <span style={{ color: C.text }}>{tip}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <p className="text-sm leading-6" style={{ color: C.muted }}>
                    根据今日热量和三大营养素生成简洁建议。未配置模型时会自动使用本地规则。
                  </p>
                )}
                <button
                  onClick={handleGenerateInsight}
                  disabled={insightLoading}
                  className="w-full mt-5 py-2.5 rounded-lg text-sm font-semibold transition-all duration-200 disabled:opacity-60"
                  style={{ background: 'rgba(217,140,69,0.15)', border: '1px solid rgba(217,140,69,0.35)', color: C.warning }}
                >
                  {insightLoading ? '正在分析...' : nutritionInsight ? '重新生成建议' : '生成今日建议'}
                </button>
              </div>
            </div>

            <RecipeCalculator
              apiStatus={nutritionApiStatus}
              onSaved={fetchAll}
            />

            {/* Main grid: calculator + charts */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
              {/* Energy calculator */}
              <div className="lg:col-span-1 rounded-xl border p-6" style={{ background: C.surface, borderColor: C.border }}>
                <div className="flex items-center gap-2 mb-6">
                  <div className="w-2 h-5 rounded-full" style={{ background: C.primary }} />
                  <h2 className="font-semibold text-lg" style={{ color: C.text }}>能量快速计算</h2>
                </div>
                <div className="flex flex-wrap gap-1.5 mb-4">
                  {[
                    { label: '本地库', enabled: nutritionApiStatus.localDatabase },
                    { label: 'USDA', enabled: nutritionApiStatus.foodDataCentral },
                    { label: '模型 API', enabled: nutritionApiStatus.model },
                  ].map((item) => (
                    <span key={item.label} className="text-[10px] px-2 py-0.5 rounded-full" style={{ background: item.enabled ? 'rgba(111,143,114,0.12)' : 'rgba(122,143,166,0.1)', color: item.enabled ? C.primary : C.muted }}>
                      {item.label} {item.enabled ? '已启用' : '未配置'}
                    </span>
                  ))}
                  <span className="text-[10px] px-2 py-0.5 rounded-full" style={{ background: nutritionApiStatus.storage === 'mysql' ? 'rgba(111,143,114,0.12)' : 'rgba(122,143,166,0.1)', color: nutritionApiStatus.storage === 'mysql' ? C.primary : C.muted }}>
                    存储 {nutritionApiStatus.storage === 'mysql' ? 'MySQL' : '本地 JSON'}
                  </span>
                </div>
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium uppercase tracking-wider mb-1.5" style={{ color: C.muted }}>食品名称</label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={calcForm.name}
                        onChange={e => {
                          setCalcForm(p => ({ ...p, name: e.target.value, protein: '0', fat: '0', carbs: '0', energyPer100g: '' }));
                          setCalcNutritionAnalysis(null);
                        }}
                        placeholder="例：全麦面包"
                        className="flex-1 rounded-lg px-3 py-2.5 text-sm outline-none transition-all duration-200"
                        style={{ background: C.bg, border: `1px solid ${C.border}`, color: C.text }}
                        onFocus={e => (e.target.style.borderColor = C.primary)}
                        onBlur={e => (e.target.style.borderColor = C.border)}
                      />
                      <AIFillButton
                        name={calcForm.name}
                        onFill={handleCalcAIFill}
                      />
                    </div>
                    <p className="text-xs mt-1" style={{ color: C.muted }}>输入名称后自动识别类别和营养数据；此处只需要再填写实际食用重量</p>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium uppercase tracking-wider mb-1.5" style={{ color: C.muted }}>重量 (g)</label>
                      <input
                        type="number"
                        value={calcForm.weight}
                        onChange={e => setCalcForm(p => ({ ...p, weight: e.target.value }))}
                        placeholder="100"
                        min="0"
                        className="w-full rounded-lg px-3 py-2.5 text-sm outline-none transition-all duration-200"
                        style={{ background: C.bg, border: `1px solid ${C.border}`, color: C.text }}
                        onFocus={e => (e.target.style.borderColor = C.primary)}
                        onBlur={e => (e.target.style.borderColor = C.border)}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium uppercase tracking-wider mb-1.5" style={{ color: C.muted }}>自动识别类别</label>
                      <div
                        className="w-full rounded-lg px-3 py-2.5 text-sm"
                        style={{ background: C.secondary, border: `1px solid ${C.border}`, color: calcNutritionAnalysis ? C.primaryDark : C.muted }}
                      >
                        {calcNutritionAnalysis ? getCategoryLabel(calcNutritionAnalysis.category) : '等待识别'}
                      </div>
                    </div>
                  </div>

                  <div className="rounded-lg p-4 border" style={{ background: C.bg, borderColor: C.border }}>
                    <div className="flex items-center justify-between mb-3">
                      <p className="text-xs uppercase tracking-wider" style={{ color: C.muted }}>营养成分 (g/100g)</p>
                      {calcNutritionAnalysis !== null && (
                        <span className="text-xs px-2 py-0.5 rounded-full font-medium" style={{ background: calcNutritionAnalysis.reviewRequired ? 'rgba(217,140,69,0.15)' : 'rgba(111,143,114,0.15)', color: calcNutritionAnalysis.reviewRequired ? C.warning : C.primary }}>
                          {calcNutritionAnalysis.sourceLabel} {Math.round(calcNutritionAnalysis.confidence * 100)}%
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { label: '蛋白质', value: calcForm.protein, color: C.primary, unit: 'g' },
                        { label: '脂肪', value: calcForm.fat, color: C.warning, unit: 'g' },
                        { label: '碳水化合物', value: calcForm.carbs, color: C.accent, unit: 'g' },
                        { label: '标准热量', value: calcForm.energyPer100g || '0', color: C.energy, unit: 'kcal' },
                      ].map(({ label, value, color, unit }) => (
                        <div key={label} className="rounded-md border px-3 py-2" style={{ background: C.surface, borderColor: C.border }}>
                          <p className="text-xs" style={{ color: C.muted }}>{label}</p>
                          <p className="text-sm font-mono font-semibold mt-1" style={{ color }}>
                            {value} <span className="text-xs font-normal" style={{ color: C.muted }}>{unit}</span>
                          </p>
                        </div>
                      ))}
                    </div>
                    <p className="text-[11px] mt-3" style={{ color: C.muted }}>识别结果为只读参考值；包装标签或配方需要校正时，可保存后在食品管理中编辑。</p>
                  </div>
                  {calcNutritionAnalysis && (
                    <div className="rounded-lg p-3 text-xs leading-5 border" style={{ background: calcNutritionAnalysis.reviewRequired ? 'rgba(217,140,69,0.08)' : 'rgba(111,143,114,0.08)', borderColor: calcNutritionAnalysis.reviewRequired ? 'rgba(217,140,69,0.35)' : 'rgba(111,143,114,0.3)' }}>
                      <p className="font-medium" style={{ color: calcNutritionAnalysis.reviewRequired ? C.warning : C.primary }}>
                        {calcNutritionAnalysis.reviewRequired ? '结果需要确认' : '已匹配参考数据'}
                      </p>
                      <p className="mt-1" style={{ color: C.muted }}>{calcNutritionAnalysis.notice}</p>
                    </div>
                  )}

                  <div className="rounded-lg p-4 flex items-center justify-between" style={{ background: 'rgba(111,143,114,0.1)', border: '1px solid rgba(111,143,114,0.3)' }}>
                    <div>
                      <p className="text-xs uppercase tracking-wider font-medium" style={{ color: C.primary }}>计算能量值</p>
                      <p className="text-3xl font-bold font-mono mt-1" style={{ color: C.energy }}>
                        {calcEnergy_} <span className="text-base font-normal" style={{ color: C.muted }}>kcal</span>
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs" style={{ color: C.muted }}>计算口径</p>
                      <p className="text-xs font-mono mt-0.5 max-w-32" style={{ color: C.muted }}>标准热量优先，公式兜底</p>
                    </div>
                  </div>

                  <div className="flex gap-3">
                    <button
                      onClick={handleSaveCalc}
                      className="flex-1 py-2.5 rounded-lg font-semibold text-sm transition-all duration-200 hover:-translate-y-0.5"
                      style={{ background: C.primary, color: '#FFFFFF' }}
                    >
                      计算并保存
                    </button>
                    <button
                      onClick={() => { setCalcForm(emptyForm()); setCalcNutritionAnalysis(null); }}
                      className="px-4 py-2.5 rounded-lg text-sm transition-all duration-200"
                      style={{ border: `1px solid ${C.border}`, color: C.muted }}
                    >
                      重置
                    </button>
                  </div>
                </div>
              </div>

              {/* Charts */}
              <div className="lg:col-span-2 space-y-6">
                {/* Bar chart */}
                <div className="rounded-xl border p-6" style={{ background: C.surface, borderColor: C.border }}>
                  <div className="flex items-center justify-between mb-6">
                    <div className="flex items-center gap-2">
                      <div className="w-2 h-5 rounded-full" style={{ background: C.warning }} />
                      <h2 className="font-semibold text-lg" style={{ color: C.text }}>食品能量分布</h2>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => setChartTab('bar')}
                        className="px-3 py-1.5 text-xs font-medium rounded-md transition-all"
                        style={{ background: chartTab === 'bar' ? 'rgba(111,143,114,0.15)' : 'transparent', color: chartTab === 'bar' ? C.primary : C.muted }}
                      >柱状图</button>
                      <button
                        onClick={() => setChartTab('pie')}
                        className="px-3 py-1.5 text-xs font-medium rounded-md transition-all"
                        style={{ background: chartTab === 'pie' ? 'rgba(111,143,114,0.15)' : 'transparent', color: chartTab === 'pie' ? C.primary : C.muted }}
                      >饼图</button>
                    </div>
                  </div>

                  {chartTab === 'bar' ? (
                    <>
                      <BarChart data={chartData.topFoods} />
                      <div className="flex flex-wrap gap-4 mt-4 pt-4 border-t" style={{ borderColor: C.border }}>
                        {Object.entries(FOOD_CATEGORIES).slice(0, 4).map(([key, val]) => (
                          <div key={key} className="flex items-center gap-1.5">
                            <div className="w-3 h-3 rounded-sm" style={{ background: val.color }} />
                            <span className="text-xs" style={{ color: C.muted }}>{val.label}</span>
                          </div>
                        ))}
                      </div>
                    </>
                  ) : (
                    <div className="flex items-center gap-8">
                      <PieChart data={chartData.categoryData} />
                      <div className="flex-1 space-y-3">
                        {chartData.categoryData.slice(0, 5).map((d, i) => (
                          <div key={i} className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <div className="w-3 h-3 rounded-sm" style={{ background: [C.primary, C.warning, C.accent, C.error, C.muted][i % 5] }} />
                              <span className="text-sm" style={{ color: C.muted }}>{getCategoryLabel(d.category)}</span>
                            </div>
                            <div className="flex items-center gap-3">
                              <div className="w-24 h-1.5 rounded-full overflow-hidden" style={{ background: C.border }}>
                                <div className="h-full rounded-full" style={{ width: `${d.percentage}%`, background: [C.primary, C.warning, C.accent, C.error, C.muted][i % 5] }} />
                              </div>
                              <span className="text-sm font-mono" style={{ color: C.text }}>{d.percentage}%</span>
                            </div>
                          </div>
                        ))}
                        {chartData.categoryData.length === 0 && (
                          <p className="text-sm" style={{ color: C.muted }}>暂无数据，请先添加食品记录</p>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Recent records preview */}
                <div className="rounded-xl border p-6" style={{ background: C.surface, borderColor: C.border }}>
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2">
                      <div className="w-2 h-5 rounded-full" style={{ background: C.accent }} />
                      <h2 className="font-semibold text-lg" style={{ color: C.text }}>最近检测记录</h2>
                    </div>
                    <button
                      onClick={() => setView('records')}
                      className="text-xs font-medium transition-colors"
                      style={{ color: C.primary }}
                    >查看全部 →</button>
                  </div>
                  <div className="space-y-2">
                    {foods.slice(0, 4).map(f => (
                      <div key={f.id} className="flex items-center justify-between py-2 border-b" style={{ borderColor: C.border }}>
                        <div className="flex items-center gap-3">
                          <div className="w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold" style={{ background: `${getCategoryColor(f.category)}20`, color: getCategoryColor(f.category) }}>
                            {getCategoryAbbr(f.category)}
                          </div>
                          <div>
                            <p className="text-sm font-medium" style={{ color: C.text }}>{f.name}</p>
                            <p className="text-xs" style={{ color: C.muted }}>{getCategoryLabel(f.category)}</p>
                          </div>
                        </div>
                        <span className="text-sm font-bold font-mono" style={{ color: C.energy }}>{f.energy} kcal</span>
                      </div>
                    ))}
                    {foods.length === 0 && (
                      <p className="text-sm py-4 text-center" style={{ color: C.muted }}>暂无记录，点击「能量快速计算」添加第一条数据</p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </>
        )}

        {/* ══════════════════════════════════════════════════════════════════════ */}
        {/* FOODS MANAGEMENT VIEW */}
        {/* ══════════════════════════════════════════════════════════════════════ */}
        {view === 'foods' && (
          <div className="rounded-xl border overflow-hidden" style={{ background: C.surface, borderColor: C.border }}>
            <div className="p-6 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-4" style={{ borderColor: C.border }}>
              <div className="flex items-center gap-2">
                <div className="w-2 h-5 rounded-full" style={{ background: C.primary }} />
                <h2 className="font-semibold text-lg" style={{ color: C.text }}>食品管理</h2>
                <span className="text-xs px-2 py-0.5 rounded-full font-mono" style={{ color: C.muted, background: C.border }}>{foods.length} 条</span>
              </div>
              <button
                onClick={() => { setEditFood(null); setModalOpen(true); }}
                className="flex items-center gap-2 px-4 py-2 rounded-lg font-semibold text-sm transition-all duration-200 hover:-translate-y-0.5"
                style={{ background: C.primary, color: '#FFFFFF' }}
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                添加食品
              </button>
            </div>

            {/* Grid of food cards */}
            {loading ? (
              <div className="p-12 text-center" style={{ color: C.muted }}>加载中...</div>
            ) : foods.length === 0 ? (
              <div className="p-12 text-center">
                <p className="text-lg font-medium mb-2" style={{ color: C.text }}>暂无食品记录</p>
                <p className="text-sm mb-4" style={{ color: C.muted }}>点击「添加食品」开始录入营养数据</p>
                <button
                  onClick={() => { setEditFood(null); setModalOpen(true); }}
                  className="px-6 py-2.5 rounded-lg font-semibold text-sm"
                  style={{ background: C.primary, color: '#FFFFFF' }}
                >
                  添加第一条记录
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 p-6">
                {foods.map(f => (
                  <div key={f.id} className="rounded-xl border p-5 transition-all duration-200 group" style={{ background: C.bg, borderColor: C.border }}
                    onMouseEnter={e => (e.currentTarget.style.borderColor = 'rgba(111,143,114,0.4)')}
                    onMouseLeave={e => (e.currentTarget.style.borderColor = C.border)}>
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg flex items-center justify-center font-bold" style={{ background: `${getCategoryColor(f.category)}20`, color: getCategoryColor(f.category) }}>
                          {getCategoryAbbr(f.category)}
                        </div>
                        <div>
                          <p className="font-medium" style={{ color: C.text }}>{f.name}</p>
                          <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: `${getCategoryColor(f.category)}18`, color: getCategoryColor(f.category) }}>
                            {getCategoryLabel(f.category)}
                          </span>
                        </div>
                      </div>
                      <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={() => { setEditFood(f); setModalOpen(true); }}
                          className="p-1.5 rounded-md transition-all"
                          style={{ color: C.muted }}
                          onMouseEnter={e => { e.currentTarget.style.background = 'rgba(111,143,114,0.15)'; e.currentTarget.style.color = C.primary; }}
                          onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = C.muted; }}
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                          </svg>
                        </button>
                        <button
                          onClick={() => setDeleteFood(f)}
                          className="p-1.5 rounded-md transition-all"
                          style={{ color: C.muted }}
                          onMouseEnter={e => { e.currentTarget.style.background = 'rgba(200,92,92,0.15)'; e.currentTarget.style.color = C.error; }}
                          onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = C.muted; }}
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        </button>
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-2 mt-3">
                      {[
                        { label: '蛋白质', value: f.protein, unit: 'g', color: C.primary },
                        { label: '脂肪', value: f.fat, unit: 'g', color: C.warning },
                        { label: '碳水', value: f.carbs, unit: 'g', color: C.accent },
                      ].map(n => (
                        <div key={n.label} className="rounded-lg p-2 text-center" style={{ background: C.surface }}>
                          <p className="text-xs font-mono font-bold" style={{ color: n.color }}>{n.value}{n.unit}</p>
                          <p className="text-xs" style={{ color: C.muted }}>{n.label}</p>
                        </div>
                      ))}
                    </div>
                    <div className="mt-3 pt-3 border-t flex items-center justify-between" style={{ borderColor: C.border }}>
                      <span className="text-xs" style={{ color: C.muted }}>{f.weight}g</span>
                      <span className="text-lg font-bold font-mono" style={{ color: C.energy }}>{f.energy} kcal</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ══════════════════════════════════════════════════════════════════════ */}
        {/* RECORDS VIEW */}
        {/* ══════════════════════════════════════════════════════════════════════ */}
        {view === 'records' && (
          <div className="rounded-xl border overflow-hidden" style={{ background: C.surface, borderColor: C.border }}>
            {/* Header */}
            <div className="p-6 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-4" style={{ borderColor: C.border }}>
              <div className="flex items-center gap-2">
                <div className="w-2 h-5 rounded-full" style={{ background: C.error }} />
                <h2 className="font-semibold text-lg" style={{ color: C.text }}>食品检测记录</h2>
                <span className="text-xs px-2 py-0.5 rounded-full font-mono" style={{ color: C.muted, background: C.border }}>{filteredFoods.length} 条</span>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                {/* Search */}
                <div className="relative">
                  <input
                    type="search"
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                    placeholder="搜索食品名称或类别..."
                    className="rounded-lg pl-9 pr-4 py-2 text-sm outline-none transition-all duration-200"
                    style={{ background: C.bg, border: `1px solid ${C.border}`, color: C.text, width: 220 }}
                    onFocus={e => (e.target.style.borderColor = C.primary)}
                    onBlur={e => (e.target.style.borderColor = C.border)}
                  />
                  <svg className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2" style={{ color: C.muted }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                </div>
                {/* Category filter */}
                <select
                  value={filterCategory}
                  onChange={e => setFilterCategory(e.target.value)}
                  className="rounded-lg px-3 py-2 text-sm outline-none transition-all duration-200"
                  style={{ background: C.bg, border: `1px solid ${C.border}`, color: C.text }}
                >
                  <option value="all">全部类别</option>
                  {CATEGORY_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
                <button
                  onClick={handleExportCsv}
                  className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm transition-all duration-200"
                  style={{ border: `1px solid ${C.border}`, color: C.muted }}
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v10m0 0l-4-4m4 4l4-4M4 20h16" />
                  </svg>
                  导出 CSV
                </button>
                <button
                  onClick={() => { setEditFood(null); setModalOpen(true); }}
                  className="flex items-center gap-2 px-4 py-2 rounded-lg font-semibold text-sm transition-all duration-200 hover:-translate-y-0.5"
                  style={{ background: C.primary, color: '#FFFFFF' }}
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                  添加食品
                </button>
              </div>
            </div>

            {/* Table */}
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b" style={{ borderColor: C.border }}>
                    {['食品名称', '类别', '重量(g)', '蛋白质', '脂肪', '碳水', '能量(kcal)', '检测时间', '操作'].map((h, i) => (
                      <th key={h} className={`px-4 py-3 text-xs font-medium uppercase tracking-wider ${i >= 2 && i <= 6 ? 'text-right' : i === 8 ? 'text-center' : 'text-left'}`}
                        style={{ color: i === 6 ? C.energy : C.muted }}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: C.border }}>
                  {loading ? (
                    <tr><td colSpan={9} className="px-6 py-12 text-center" style={{ color: C.muted }}>加载中...</td></tr>
                  ) : pagedFoods.length === 0 ? (
                    <tr><td colSpan={9} className="px-6 py-12 text-center" style={{ color: C.muted }}>暂无记录</td></tr>
                  ) : pagedFoods.map(f => (
                    <tr key={f.id} className="group transition-colors duration-150" style={{ borderColor: C.border }}
                      onMouseEnter={e => (e.currentTarget.style.background = C.bg)}
                      onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 text-xs font-bold" style={{ background: `${getCategoryColor(f.category)}20`, color: getCategoryColor(f.category) }}>
                            {getCategoryAbbr(f.category)}
                          </div>
                          <span className="text-sm font-medium" style={{ color: C.text }}>{f.name}</span>
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <span className="text-xs px-2 py-1 rounded-full" style={{ background: `${getCategoryColor(f.category)}18`, color: getCategoryColor(f.category) }}>
                          {getCategoryLabel(f.category)}
                        </span>
                      </td>
                      <td className="px-4 py-4 text-right text-sm font-mono" style={{ color: C.muted }}>{f.weight}</td>
                      <td className="px-4 py-4 text-right text-sm font-mono" style={{ color: C.muted }}>{f.protein}g</td>
                      <td className="px-4 py-4 text-right text-sm font-mono" style={{ color: C.muted }}>{f.fat}g</td>
                      <td className="px-4 py-4 text-right text-sm font-mono" style={{ color: C.muted }}>{f.carbs}g</td>
                      <td className="px-4 py-4 text-right">
                        <span className="text-sm font-bold font-mono" style={{ color: C.energy }}>{f.energy}</span>
                      </td>
                      <td className="px-4 py-4 text-sm font-mono" style={{ color: C.muted }}>{formatDate(f.detectedAt)}</td>
                      <td className="px-4 py-4">
                        <div className="flex items-center justify-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                          <button
                            onClick={() => { setEditFood(f); setModalOpen(true); }}
                            className="p-1.5 rounded-md transition-all"
                            style={{ color: C.muted }}
                            onMouseEnter={e => { e.currentTarget.style.background = 'rgba(111,143,114,0.15)'; e.currentTarget.style.color = C.primary; }}
                            onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = C.muted; }}
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                            </svg>
                          </button>
                          <button
                            onClick={() => setDeleteFood(f)}
                            className="p-1.5 rounded-md transition-all"
                            style={{ color: C.muted }}
                            onMouseEnter={e => { e.currentTarget.style.background = 'rgba(200,92,92,0.15)'; e.currentTarget.style.color = C.error; }}
                            onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = C.muted; }}
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="px-6 py-4 border-t flex flex-col sm:flex-row items-center justify-between gap-3" style={{ borderColor: C.border }}>
              <p className="text-sm" style={{ color: C.muted }}>
                显示 <span style={{ color: C.text }}>{Math.min((page - 1) * PAGE_SIZE + 1, filteredFoods.length)}-{Math.min(page * PAGE_SIZE, filteredFoods.length)}</span> 条，
                共 <span style={{ color: C.text }}>{filteredFoods.length}</span> 条记录
              </p>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="px-3 py-1.5 text-sm rounded-md transition-all disabled:opacity-40"
                  style={{ border: `1px solid ${C.border}`, color: C.muted }}
                >上一页</button>
                {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => i + 1).map(p => (
                  <button
                    key={p}
                    onClick={() => setPage(p)}
                    className="px-3 py-1.5 text-sm rounded-md transition-all"
                    style={{
                      background: page === p ? C.primary : 'transparent',
                      color: page === p ? C.bg : C.muted,
                      border: page === p ? 'none' : `1px solid ${C.border}`,
                    }}
                  >{p}</button>
                ))}
                <button
                  onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                  disabled={page === totalPages}
                  className="px-3 py-1.5 text-sm rounded-md transition-all disabled:opacity-40"
                  style={{ border: `1px solid ${C.border}`, color: C.muted }}
                >下一页</button>
              </div>
            </div>
          </div>
        )}

        {/* ══════════════════════════════════════════════════════════════════════ */}
        {/* ANALYTICS VIEW */}
        {/* ══════════════════════════════════════════════════════════════════════ */}
        {view === 'analytics' && (
          <div className="space-y-6">
            {/* Summary stats */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { label: '总食品记录', value: stats.totalCount, unit: '条', color: C.primary },
                { label: '平均能量', value: stats.avgEnergy, unit: 'kcal', color: C.warning },
                { label: '本月检测', value: stats.monthlyCount, unit: '次', color: C.accent },
                { label: '食品类别', value: stats.categoryCount, unit: '种', color: C.error },
              ].map((s, i) => (
                <div key={i} className="rounded-xl border p-5" style={{ background: C.surface, borderColor: C.border }}>
                  <p className="text-3xl font-bold font-mono" style={{ color: s.color }}>{s.value}</p>
                  <p className="text-sm mt-1" style={{ color: C.muted }}>{s.label} <span className="font-mono text-xs">{s.unit}</span></p>
                </div>
              ))}
            </div>

            {/* Bar chart full */}
            <div className="rounded-xl border p-6" style={{ background: C.surface, borderColor: C.border }}>
              <div className="flex items-center gap-2 mb-6">
                <div className="w-2 h-5 rounded-full" style={{ background: C.warning }} />
                <h2 className="font-semibold text-lg" style={{ color: C.text }}>食品能量柱状图</h2>
                <span className="text-xs" style={{ color: C.muted }}>（最近 8 条记录）</span>
              </div>
              <BarChart data={chartData.topFoods} />
              <div className="flex flex-wrap gap-4 mt-4 pt-4 border-t" style={{ borderColor: C.border }}>
                {Object.entries(FOOD_CATEGORIES).map(([key, val]) => (
                  <div key={key} className="flex items-center gap-1.5">
                    <div className="w-3 h-3 rounded-sm" style={{ background: val.color }} />
                    <span className="text-xs" style={{ color: C.muted }}>{val.label}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Pie chart full */}
            <div className="rounded-xl border p-6" style={{ background: C.surface, borderColor: C.border }}>
              <div className="flex items-center gap-2 mb-6">
                <div className="w-2 h-5 rounded-full" style={{ background: C.accent }} />
                <h2 className="font-semibold text-lg" style={{ color: C.text }}>类别能量占比饼图</h2>
              </div>
              <div className="flex flex-col sm:flex-row items-center gap-8">
                <PieChart data={chartData.categoryData} />
                <div className="flex-1 w-full space-y-3">
                  {chartData.categoryData.length === 0 ? (
                    <p className="text-sm" style={{ color: C.muted }}>暂无数据，请先添加食品记录</p>
                  ) : chartData.categoryData.map((d, i) => (
                    <div key={i} className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded-sm" style={{ background: [C.primary, C.warning, C.accent, C.energy, C.error, C.muted, C.primaryDark][i % 7] }} />
                        <span className="text-sm" style={{ color: C.muted }}>{getCategoryLabel(d.category)}</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="w-32 h-1.5 rounded-full overflow-hidden" style={{ background: C.border }}>
                          <div className="h-full rounded-full" style={{ width: `${d.percentage}%`, background: [C.primary, C.warning, C.accent, C.energy, C.error, C.muted, C.primaryDark][i % 7] }} />
                        </div>
                        <span className="text-sm font-mono w-10 text-right" style={{ color: C.text }}>{d.percentage}%</span>
                        <span className="text-xs font-mono" style={{ color: C.muted }}>{d.energy} kcal</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
              <div className="rounded-xl border p-6" style={{ background: C.surface, borderColor: C.border }}>
                <div className="flex items-center justify-between mb-6">
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-5 rounded-full" style={{ background: C.primary }} />
                    <h2 className="font-semibold text-lg" style={{ color: C.text }}>营养摄入趋势</h2>
                  </div>
                  <div className="flex gap-2">
                    {(['week', 'month', 'year'] as const).map((period) => (
                      <button
                        key={period}
                        onClick={() => setTrendPeriod(period)}
                        className="px-3 py-1.5 text-xs font-medium rounded-md transition-all"
                        style={{
                          background: trendPeriod === period ? 'rgba(111,143,114,0.15)' : 'transparent',
                          color: trendPeriod === period ? C.primary : C.muted,
                        }}
                      >
                        {period === 'week' ? '近7天' : period === 'month' ? '近30天' : '近1年'}
                      </button>
                    ))}
                  </div>
                </div>
                {trendData.points.length === 0 ? (
                  <p className="text-sm" style={{ color: C.muted }}>暂无趋势数据，请先添加食品记录</p>
                ) : (
                  <TrendChart data={trendData.points} />
                )}
              </div>

              <div className="rounded-xl border p-6" style={{ background: C.surface, borderColor: C.border }}>
                <div className="flex items-center gap-2 mb-6">
                  <div className="w-2 h-5 rounded-full" style={{ background: C.warning }} />
                  <h2 className="font-semibold text-lg" style={{ color: C.text }}>三大营养素能量占比</h2>
                </div>
                <MacroRatioChart
                  protein={trendData.summary.totalProtein || macroTotals.protein}
                  fat={trendData.summary.totalFat || macroTotals.fat}
                  carbs={trendData.summary.totalCarbs || macroTotals.carbs}
                />
                <div className="grid grid-cols-2 gap-3 mt-6">
                  {[
                    { label: '蛋白质总量', value: trendData.summary.totalProtein || macroTotals.protein, unit: 'g', color: C.primary },
                    { label: '脂肪总量', value: trendData.summary.totalFat || macroTotals.fat, unit: 'g', color: C.warning },
                    { label: '碳水总量', value: trendData.summary.totalCarbs || macroTotals.carbs, unit: 'g', color: C.accent },
                    { label: '统计记录数', value: trendData.summary.totalRecords, unit: '条', color: C.text },
                  ].map((item) => (
                    <div key={item.label} className="rounded-lg p-3 border" style={{ background: C.bg, borderColor: C.border }}>
                      <div className="text-xs" style={{ color: C.muted }}>{item.label}</div>
                      <div className="text-lg font-mono mt-1" style={{ color: item.color }}>{item.value}{item.unit}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Nutrient breakdown table */}
            <div className="rounded-xl border overflow-hidden" style={{ background: C.surface, borderColor: C.border }}>
              <div className="p-6 border-b" style={{ borderColor: C.border }}>
                <div className="flex items-center gap-2">
                  <div className="w-2 h-5 rounded-full" style={{ background: C.primary }} />
                  <h2 className="font-semibold text-lg" style={{ color: C.text }}>营养成分汇总</h2>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b" style={{ borderColor: C.border }}>
                      {['食品名称', '类别', '蛋白质(g)', '脂肪(g)', '碳水(g)', '能量(kcal)'].map((h, i) => (
                        <th key={h} className={`px-4 py-3 text-xs font-medium uppercase tracking-wider ${i >= 2 ? 'text-right' : 'text-left'}`}
                          style={{ color: i === 5 ? C.primary : C.muted }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {foods.slice(0, 10).map(f => (
                      <tr key={f.id} className="border-b transition-colors" style={{ borderColor: C.border }}
                        onMouseEnter={e => (e.currentTarget.style.background = C.bg)}
                        onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}>
                        <td className="px-4 py-3 text-sm font-medium" style={{ color: C.text }}>{f.name}</td>
                        <td className="px-4 py-3">
                          <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: `${getCategoryColor(f.category)}18`, color: getCategoryColor(f.category) }}>
                            {getCategoryLabel(f.category)}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right text-sm font-mono" style={{ color: C.primary }}>{f.protein}</td>
                        <td className="px-4 py-3 text-right text-sm font-mono" style={{ color: C.warning }}>{f.fat}</td>
                        <td className="px-4 py-3 text-right text-sm font-mono" style={{ color: C.accent }}>{f.carbs}</td>
                        <td className="px-4 py-3 text-right text-sm font-bold font-mono" style={{ color: C.energy }}>{f.energy}</td>
                      </tr>
                    ))}
                    {foods.length === 0 && (
                      <tr><td colSpan={6} className="px-4 py-8 text-center text-sm" style={{ color: C.muted }}>暂无数据</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Footer */}
        <footer className="mt-12 border-t pt-6 pb-4" style={{ borderColor: C.border }}>
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <div className="w-5 h-5 rounded flex items-center justify-center" style={{ background: C.primary }}>
                <svg className="w-3 h-3" style={{ color: '#FFFFFF' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 3H5a2 2 0 00-2 2v4m6-6h10a2 2 0 012 2v4M9 3v18m0 0h10a2 2 0 002-2V9M9 21H5a2 2 0 01-2-2V9m0 0h18" />
                </svg>
              </div>
              <span className="text-sm" style={{ color: C.muted }}>食品能量检测管理系统 <span className="font-mono text-xs">v1.0.0</span></span>
            </div>
            <p className="text-xs font-mono" style={{ color: C.muted }}>© 2026 天戈 黄 · 来源可追溯 · 不确定结果需确认</p>
          </div>
        </footer>
      </div>

      {/* Modals */}
      <FoodModal
        open={modalOpen}
        onClose={() => { setModalOpen(false); setEditFood(null); }}
        onSave={handleSaveFood}
        editFood={editFood}
      />
      <DeleteModal
        food={deleteFood}
        onConfirm={handleDelete}
        onCancel={() => setDeleteFood(null)}
      />

      <OmniflowBadge />
    </div>
  );
};

export default Index;
