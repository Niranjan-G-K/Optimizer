import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  X,
  Sparkles,
  Wand2,
  Check,
  Minus,
  Plus,
  AlertCircle,
  ShieldCheck,
} from 'lucide-react';
import { api } from '../api/client';
import { useCart } from '../context/CartContext';
import { PlatformBadge } from './PlatformBadge';
import type { CopilotPlanResponse } from '../types';

const EXAMPLE_PROMPTS = [
  'Ingredients for paneer butter masala for 4 people',
  'High-protein breakfast under 350',
  '2 milk, bread, butter, eggs and coffee',
  'Dal, rice, atta, oil and onions',
];

export function AiCopilotModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { bulkAddItems } = useCart();
  const navigate = useNavigate();

  const [prompt, setPrompt] = useState('');
  const [budget, setBudget] = useState('');
  const [plan, setPlan] = useState<CopilotPlanResponse | null>(null);
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(false);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const runPlan = async (text: string) => {
    setLoading(true);
    setError(null);
    try {
      const parsedBudget = budget.trim() ? Number(budget.trim()) : undefined;
      const res = await api.planCopilotCart(
        text,
        parsedBudget && parsedBudget > 0 ? parsedBudget : undefined,
      );
      setPlan(res);
      const sel: Record<string, boolean> = {};
      const qtyMap: Record<string, number> = {};
      for (const item of res.recommended_items) {
        sel[item.product_id] = true;
        qtyMap[item.product_id] = item.quantity;
      }
      setSelectedIds(sel);
      setQuantities(qtyMap);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate AI cart plan');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) return;
    runPlan(prompt.trim());
  };

  const handleApproveAll = async () => {
    if (!plan) return;
    const toAdd = plan.recommended_items
      .filter((i) => selectedIds[i.product_id])
      .map((i) => ({
        productId: i.product_id,
        quantity: quantities[i.product_id] ?? i.quantity,
      }));
    if (toAdd.length === 0) return;

    setAdding(true);
    try {
      await bulkAddItems(toAdd);
      onClose();
      navigate('/optimizer');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add items');
    } finally {
      setAdding(false);
    }
  };

  const selectedFloorTotal = plan
    ? plan.recommended_items
        .filter((i) => selectedIds[i.product_id])
        .reduce(
          (sum, i) => sum + i.best_price * (quantities[i.product_id] ?? i.quantity),
          0,
        )
    : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-slate-900/55 backdrop-blur-xs" onClick={onClose} />
      <div className="relative z-10 w-full max-w-2xl bg-white rounded-3xl border border-slate-200 shadow-2xl flex flex-col max-h-[90vh] overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-gradient-to-r from-emerald-950 to-slate-900 text-white">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-amber-300">
              <Wand2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold">AI Meal & List-to-Cart Copilot</h2>
              <p className="text-[11px] text-emerald-200">
                Matches natural-language meals & lists via BGE semantic embeddings • Approval required
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-300 hover:bg-white/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5">
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <input
                type="text"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="e.g. Ingredients for paneer butter masala for 4 people under 400"
                className="sm:col-span-9 px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <input
                type="number"
                min={50}
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                placeholder="Budget ₹ (opt)"
                className="sm:col-span-3 px-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {EXAMPLE_PROMPTS.map((ex) => (
                  <button
                    type="button"
                    key={ex}
                    onClick={() => {
                      setPrompt(ex);
                      runPlan(ex);
                    }}
                    className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-slate-100 hover:bg-emerald-50 hover:text-emerald-800 text-slate-700 border border-slate-200 cursor-pointer"
                  >
                    {ex}
                  </button>
                ))}
              </div>
              <button
                type="submit"
                disabled={loading || !prompt.trim()}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {loading ? 'Matching...' : 'Generate Cart'}
              </button>
            </div>
          </form>

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-800">
              {error}
            </div>
          )}

          {plan && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 text-xs">
                <div>
                  {plan.detected_scenario && (
                    <span className="font-extrabold text-emerald-800 mr-2">
                      Scenario: {plan.detected_scenario}
                    </span>
                  )}
                  <span className="text-slate-600">
                    Model: <strong>{plan.embedding_model}</strong>
                  </span>
                </div>
                <span className="font-bold text-slate-900">
                  Selected floor: ₹{Math.round(selectedFloorTotal)}
                  {plan.budget ? ` / Budget ₹${plan.budget}` : ''}
                </span>
              </div>

              {plan.recommended_items.length === 0 ? (
                <div className="p-6 text-center bg-slate-50 rounded-2xl border border-slate-200 text-sm text-slate-600">
                  No catalog products matched your request closely enough. Try naming specific groceries or meal types.
                </div>
              ) : (
                <div className="space-y-2">
                  {plan.recommended_items.map((item) => {
                    const checked = Boolean(selectedIds[item.product_id]);
                    const qty = quantities[item.product_id] ?? item.quantity;
                    return (
                      <div
                        key={item.product_id}
                        className={`p-3 rounded-2xl border flex items-center justify-between gap-3 ${
                          checked
                            ? 'border-emerald-300 bg-emerald-50/40'
                            : 'border-slate-200 bg-slate-50 opacity-70'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedIds((prev) => ({
                                ...prev,
                                [item.product_id]: !checked,
                              }))
                            }
                            className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 cursor-pointer ${
                              checked
                                ? 'bg-emerald-600 border-emerald-600 text-white'
                                : 'bg-white border-slate-300'
                            }`}
                          >
                            {checked && <Check className="w-3.5 h-3.5" />}
                          </button>
                          <span className="text-2xl">{item.image_emoji}</span>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <p className="text-xs font-extrabold text-slate-900 truncate">
                                {item.name} ({item.unit})
                              </p>
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-900 text-white">
                                {item.confidence_score}%
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-600 mt-0.5">
                              <span>{item.reason}</span>
                              <span>•</span>
                              <PlatformBadge
                                slug={item.best_platform}
                                label={item.best_platform_name}
                                size="xs"
                              />
                              <span className="font-bold text-slate-900">
                                ₹{item.best_price}/unit
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center rounded-lg bg-white border border-slate-200 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              setQuantities((prev) => ({
                                ...prev,
                                [item.product_id]: Math.max(1, qty - 1),
                              }))
                            }
                            className="p-1.5 hover:bg-slate-100 cursor-pointer"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="px-2 text-xs font-bold">{qty}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setQuantities((prev) => ({
                                ...prev,
                                [item.product_id]: Math.min(20, qty + 1),
                              }))
                            }
                            className="p-1.5 hover:bg-slate-100 cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {plan.budget_trimmed_items.length > 0 && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                  <strong>Skipped to stay under ₹{plan.budget} budget:</strong>{' '}
                  {plan.budget_trimmed_items
                    .map((i) => `${i.name} (₹${i.estimated_line_total})`)
                    .join(', ')}
                </div>
              )}

              {plan.unmatched_terms.length > 0 && (
                <div className="p-3 rounded-xl bg-slate-100 border border-slate-200 text-xs text-slate-700 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-slate-500 shrink-0" />
                  <span>
                    Not found in sample catalog: <strong>{plan.unmatched_terms.join(', ')}</strong>
                  </span>
                </div>
              )}
            </div>
          )}
        </div>

        {plan && plan.recommended_items.length > 0 && (
          <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
            <span className="text-xs text-slate-600">
              Review selections above — nothing is added until you approve.
            </span>
            <button
              type="button"
              onClick={handleApproveAll}
              disabled={adding || selectedFloorTotal === 0}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <ShieldCheck className="w-4 h-4" />
              {adding ? 'Adding...' : 'Approve & Optimize Cart'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
