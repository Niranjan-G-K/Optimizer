import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Sparkles,
  RefreshCw,
  Minus,
  Plus,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  ShieldCheck,
  TrendingDown,
  Clock,
  Layers,
  ShoppingBag,
  ArrowRight,
} from 'lucide-react';
import { api } from '../api/client';
import { useCart } from '../context/CartContext';
import { PlatformBadge } from '../components/PlatformBadge';
import { CostComparisonChart } from '../components/CostComparisonChart';
import type {
  OptimizationResponse,
  Product,
  StrategyMode,
  SubstitutionCandidate,
  SubstitutionResponse,
} from '../types';

export function OptimizerPage() {
  const {
    cart,
    updateQty,
    removeItem,
    addItem,
    replaceItem,
    clearCart,
    pushToast,
  } = useCart();

  const [strategyMode, setStrategyMode] = useState<StrategyMode>('cheapest');
  const [opt, setOpt] = useState<OptimizationResponse | null>(null);
  const [subs, setSubs] = useState<SubstitutionResponse | null>(null);
  const [rejectedSubs, setRejectedSubs] = useState<Record<string, boolean>>({});
  const [approvedActions, setApprovedActions] = useState<string[]>([]);
  const [optimizing, setOptimizing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sampleCatalog, setSampleCatalog] = useState<Product[]>([]);

  const runOptimize = useCallback(async () => {
    setOptimizing(true);
    setError(null);
    try {
      const [optResult, subResult] = await Promise.all([
        api.optimizeCart(strategyMode),
        api.getSubstitutions().catch(() => null),
      ]);
      setOpt(optResult);
      setSubs(subResult);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Optimization failed');
    } finally {
      setOptimizing(false);
    }
  }, [strategyMode]);

  useEffect(() => {
    api
      .getProducts()
      .then((res) => setSampleCatalog(res.products))
      .catch(() => {});
  }, []);

  // Re-run optimization automatically whenever cart items/quantities change
  useEffect(() => {
    runOptimize();
  }, [cart, runOptimize]);

  const handleTestOutOfStock = async () => {
    const oos = sampleCatalog.find((p) => p.isGloballyOutOfStock);
    if (!oos) return;
    await addItem(oos.id, 1, `${oos.name} (OOS test)`);
  };

  const handleTestSmallCartMov = async () => {
    const milk = sampleCatalog.find((p) => p.slug === 'amul-taaza-toned-milk-500ml');
    if (!milk) return;
    await clearCart();
    await addItem(milk.id, 1, '1x Milk (MOV test)');
    pushToast('Created ₹27 mini-cart to demonstrate MOV shortfall recommendations', 'info');
  };

  const handleApproveReplace = async (
    oldId: string,
    newId: string,
    newName: string,
    quantity?: number,
  ) => {
    await replaceItem(oldId, newId, newName, quantity);
    setApprovedActions((prev) => [
      `Replaced unavailable item with ${newName}${quantity && quantity > 1 ? ` (×${quantity})` : ''}`,
      ...prev.slice(0, 4),
    ]);
  };

  const handleRejectSub = (targetId: string, candidateId: string, tier: string) => {
    setRejectedSubs((prev) => ({
      ...prev,
      [`${targetId}:${candidateId}:${tier}`]: true,
    }));
    pushToast('Dismissed substitution suggestion', 'info');
  };

  const handleAcceptSubstitution = async (
    targetId: string,
    cand: SubstitutionCandidate,
  ) => {
    if (cand.is_cross_platform_same_sku) {
      setRejectedSubs((prev) => ({
        ...prev,
        [`${targetId}:resolved`]: true,
      }));
      setApprovedActions((prev) => [
        `Kept ${cand.name} on ${cand.best_platform_name}`,
        ...prev.slice(0, 4),
      ]);
      pushToast(
        `Keeping ${cand.name} — available in stock on ${cand.best_platform_name}`,
      );
      return;
    }
    await handleApproveReplace(
      targetId,
      cand.product_id,
      cand.name,
      cand.suggested_quantity > 1 ? cand.suggested_quantity : undefined,
    );
  };

  const handleApproveFiller = async (productId: string, name: string) => {
    await addItem(productId, 1, `Approved add-on: ${name}`);
    setApprovedActions((prev) => [`Added MOV/threshold item: ${name}`, ...prev.slice(0, 4)]);
  };

  const multi = opt?.multi_platform;
  const summary = opt?.comparison_summary;

  const totalDeliveryCharges =
    multi?.allocations.reduce((sum, a) => sum + a.delivery_fee, 0) ?? 0;
  const totalHandlingFees =
    multi?.allocations.reduce((sum, a) => sum + a.handling_fee, 0) ?? 0;
  const itemDiscounts =
    multi?.item_discounts ??
    (multi ? Math.max(0, Math.round((multi.mrp_total - multi.items_subtotal) * 100) / 100) : 0);

  const strategyExplanation = (() => {
    if (!multi || !summary) return null;
    if (!multi.mov_enforced) {
      return `Your current cart subtotal is below minimum order values across platforms. Approve a suggested staple add-on above to unlock a valid checkout plan.`;
    }
    const unlockedFreeDelivery = multi.allocations
      .filter((a) => a.free_delivery_unlocked)
      .map((a) => a.platform_name);
    const unlockedPromos = multi.allocations
      .filter((a) => a.promo_discount > 0)
      .map((a) => `${a.platform_name} (-₹${a.promo_discount})`);

    const parts: string[] = [];
    if (multi.platforms_used > 1) {
      parts.push(
        `Google OR-Tools split your cart across ${multi.platforms_used} platforms (${multi.allocations.map((a) => a.platform_name).join(' + ')}) because item-level price savings outweigh the combined ₹${multi.total_fees.toFixed(0)} in delivery and handling charges.`,
      );
    } else if (multi.allocations.length === 1) {
      const only = multi.allocations[0];
      parts.push(
        `Google OR-Tools consolidated all items onto ${only.platform_name} because splitting across additional platforms would add extra delivery/handling fees or violate minimum order thresholds.`,
      );
    }
    if (unlockedFreeDelivery.length > 0) {
      parts.push(`Free delivery threshold unlocked on ${unlockedFreeDelivery.join(', ')}.`);
    }
    if (unlockedPromos.length > 0) {
      parts.push(`Platform promo discounts applied: ${unlockedPromos.join(', ')}.`);
    }
    if (!summary.best_single_is_complete) {
      parts.push(`No single platform carries all available items in stock.`);
    }
    return parts.join(' ');
  })();

  return (
    <div className="space-y-8 pb-16">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full mb-2">
            <Sparkles className="w-3.5 h-3.5" />
            Google OR-Tools CP-SAT Solver
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            SmartCart Optimization Dashboard
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Minimizes total bill across Blinkit, Zepto, Swiggy Instamart & BigBasket including delivery, handling, promos & MOV.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleTestOutOfStock}
            className="px-3 py-2 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-bold cursor-pointer"
          >
            + Test Unavailable Product
          </button>
          <button
            onClick={handleTestSmallCartMov}
            className="px-3 py-2 rounded-xl border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-900 text-xs font-bold cursor-pointer"
          >
            Test MOV Shortfall
          </button>
          <button
            onClick={runOptimize}
            disabled={optimizing}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${optimizing ? 'animate-spin' : ''}`} />
            Recalculate
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm font-medium">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Unified Cart */}
        <section className="lg:col-span-4 bg-white rounded-3xl border border-slate-200 p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShoppingBag className="w-5 h-5 text-emerald-600" />
              <h2 className="font-extrabold text-slate-900 text-lg">
                Your Cart ({cart?.totalItems ?? 0})
              </h2>
            </div>
            {cart && cart.items.length > 0 && (
              <button
                onClick={clearCart}
                className="text-xs font-semibold text-rose-600 hover:underline cursor-pointer"
              >
                Clear all
              </button>
            )}
          </div>

          {!cart || cart.items.length === 0 ? (
            <div className="py-10 text-center space-y-3">
              <div className="text-4xl">🛒</div>
              <p className="text-sm font-semibold text-slate-700">Your cart is empty</p>
              <Link
                to="/catalogue"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700"
              >
                Add Groceries <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
              {cart.items.map((item) => {
                const inStock = item.product.listings.filter((l) => l.inStock);
                const minP = inStock.length
                  ? Math.min(...inStock.map((l) => l.price))
                  : null;
                return (
                  <div
                    key={item.id}
                    className={`p-3 rounded-2xl border flex items-center gap-3 ${
                      inStock.length === 0
                        ? 'border-rose-300 bg-rose-50/50'
                        : 'border-slate-200 bg-slate-50/60'
                    }`}
                  >
                    <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-xl shrink-0">
                      {item.product.imageEmoji}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold text-slate-900 truncate">
                        {item.product.name}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {item.product.unit} •{' '}
                        {minP !== null ? `From ₹${minP}` : 'Out of stock'}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <div className="flex items-center rounded-lg bg-white border border-slate-200">
                        <button
                          onClick={() => updateQty(item.productId, item.quantity - 1)}
                          className="p-1 hover:bg-slate-100 cursor-pointer"
                          aria-label="Decrease"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="px-1.5 text-xs font-bold">{item.quantity}</span>
                        <button
                          onClick={() => updateQty(item.productId, item.quantity + 1)}
                          className="p-1 hover:bg-slate-100 cursor-pointer"
                          aria-label="Increase"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                      <button
                        onClick={() => removeItem(item.productId)}
                        className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                        aria-label="Remove"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <Link
            to="/catalogue"
            className="w-full py-2.5 rounded-xl border border-dashed border-emerald-400 text-emerald-700 hover:bg-emerald-50 text-xs font-bold flex items-center justify-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            Add more items from catalogue
          </Link>
        </section>

        {/* Right Column: Optimization Results & Approval Workflows */}
        <section className="lg:col-span-8 space-y-6">
          {/* Loading State (initial load) */}
          {optimizing && !opt && (
            <div className="bg-white rounded-3xl border border-slate-200 p-8 space-y-4">
              <div className="h-6 w-56 bg-slate-200 rounded animate-pulse" />
              <div className="h-24 w-full bg-slate-100 rounded-2xl animate-pulse" />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="h-36 bg-slate-100 rounded-2xl animate-pulse" />
                <div className="h-36 bg-slate-100 rounded-2xl animate-pulse" />
              </div>
            </div>
          )}

          {/* Empty Cart State */}
          {opt && opt.status === 'EMPTY_CART' && (
            <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center space-y-3">
              <div className="text-5xl">🛒</div>
              <h2 className="text-xl font-extrabold text-slate-900">
                Your SmartCart Strategy Dashboard is Ready
              </h2>
              <p className="text-sm text-slate-500 max-w-md mx-auto">
                Add grocery items from the sample catalogue to compare single-platform vs. multi-platform plans and calculate minimum-cost allocations.
              </p>
              <Link
                to="/catalogue"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold"
              >
                Browse Grocery Catalogue <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          )}

          {/* Approved Substitutions & Add-Ons Log */}
          {approvedActions.length > 0 && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 flex flex-wrap items-center gap-2">
              <span className="text-xs font-extrabold text-emerald-900 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                User-Approved Updates:
              </span>
              {approvedActions.map((act, idx) => (
                <span
                  key={idx}
                  className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-white border border-emerald-200 text-emerald-800"
                >
                  {act}
                </span>
              ))}
            </div>
          )}

          {/* 0. No Valid Purchasing Plan Notice */}
          {opt && opt.has_valid_plan === false && opt.status !== 'EMPTY_CART' && opt.no_valid_plan_reason && (
            <div className="rounded-3xl border-2 border-rose-400 bg-rose-50 p-5 flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-rose-700 shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-extrabold text-rose-950">
                  No Valid Purchasing Plan Exists Yet
                </h2>
                <p className="text-xs text-rose-800 mt-1">{opt.no_valid_plan_reason}</p>
              </div>
            </div>
          )}

          {/* 1A. AI-Powered Semantic + Attribute Substitution Assistant */}
          {subs && subs.substitutions.length > 0 && (
            <div className="rounded-3xl border-2 border-indigo-200 bg-indigo-50/50 p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-extrabold text-indigo-950">
                      AI Product Substitution Assistant (Approval Required)
                    </h2>
                    <p className="text-xs text-indigo-900 mt-0.5">
                      Combines semantic embeddings with brand, quantity & specification rules. Never replaces items automatically.
                    </p>
                  </div>
                </div>
                <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-white border border-indigo-200 text-indigo-800">
                  Model: {subs.embedding_model}
                </span>
              </div>

              {subs.substitutions.map((group) => {
                if (rejectedSubs[`${group.product_id}:resolved`]) return null;
                const visibleAlts = group.alternatives.filter(
                  (a) => !rejectedSubs[`${group.product_id}:${a.product_id}:${a.tier}`],
                );
                return (
                  <div
                    key={group.product_id}
                    className="bg-white rounded-2xl border border-indigo-200 p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="text-2xl">{group.image_emoji}</span>
                        <div>
                          <p className="font-bold text-sm text-slate-900">
                            {group.name} ({group.unit})
                          </p>
                          <p className="text-xs text-rose-700">
                            {group.availability_status === 'GLOBALLY_UNAVAILABLE'
                              ? 'Out of stock on all 4 platforms'
                              : `Out of stock on ${group.out_of_stock_on.join(', ')} • In stock on ${group.in_stock_on.join(', ')}`}
                          </p>
                        </div>
                      </div>
                      <span className="text-xs font-semibold text-slate-500">
                        Ref ₹{group.reference_price}
                      </span>
                    </div>

                    {!group.has_alternatives || visibleAlts.length === 0 ? (
                      <p className="text-xs text-slate-500 italic">
                        {group.no_alternatives_reason ??
                          'All suggested substitutes were dismissed. You can keep or remove the item from your cart.'}
                      </p>
                    ) : (
                      <div className="space-y-2.5">
                        {visibleAlts.map((cand) => {
                          const priceDelta = cand.price_difference;
                          const deltaText =
                            priceDelta === 0
                              ? 'Same price'
                              : priceDelta > 0
                                ? `+₹${priceDelta}`
                                : `-₹${Math.abs(priceDelta)}`;
                          return (
                            <div
                              key={`${group.product_id}-${cand.product_id}-${cand.tier}`}
                              className={`p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                                cand.tier_rank === 1
                                  ? 'border-emerald-300 bg-emerald-50/40'
                                  : cand.tier_rank <= 3
                                    ? 'border-indigo-200 bg-indigo-50/30'
                                    : 'border-amber-200 bg-amber-50/30'
                              }`}
                            >
                              <div className="space-y-1 min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-lg">{cand.image_emoji}</span>
                                  <span className="text-xs font-extrabold text-slate-900">
                                    {cand.name} ({cand.unit})
                                    {cand.suggested_quantity > 1 &&
                                      ` × ${cand.suggested_quantity}`}
                                  </span>
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-slate-900 text-white">
                                    {cand.match_score}% match
                                  </span>
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white border border-slate-200 text-slate-700">
                                    P{cand.tier_rank}: {cand.tier_label}
                                  </span>
                                </div>

                                <p className="text-[11px] text-slate-700">{cand.reason}</p>

                                {cand.spec_warning && (
                                  <p className="text-[11px] font-bold text-rose-700">
                                    ⚠ {cand.spec_warning}
                                  </p>
                                )}

                                <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[11px]">
                                  <PlatformBadge
                                    slug={cand.best_platform}
                                    label={cand.best_platform_name}
                                    size="xs"
                                  />
                                  <span className="font-bold text-slate-900">
                                    ₹{cand.effective_price ?? cand.best_price}
                                  </span>
                                  <span
                                    className={`font-bold ${
                                      priceDelta <= 0
                                        ? 'text-emerald-700'
                                        : 'text-amber-700'
                                    }`}
                                  >
                                    ({deltaText} vs original)
                                  </span>
                                  <span className="text-slate-500">
                                    Available on: {cand.available_platforms.join(', ')}
                                  </span>
                                </div>
                              </div>

                              <div className="flex items-center gap-2 shrink-0">
                                <button
                                  onClick={() =>
                                    handleRejectSub(
                                      group.product_id,
                                      cand.product_id,
                                      cand.tier,
                                    )
                                  }
                                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-[11px] font-bold cursor-pointer"
                                >
                                  Reject
                                </button>
                                <button
                                  onClick={() =>
                                    handleAcceptSubstitution(group.product_id, cand)
                                  }
                                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer"
                                >
                                  {cand.is_cross_platform_same_sku
                                    ? 'Keep & Use Store'
                                    : 'Accept & Replace'}
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* 1. Missing Product Detection + Two-Level Alternatives (User Approval Required) */}
          {opt && opt.missing_items.length > 0 && (
            <div className="rounded-3xl border-2 border-rose-300 bg-rose-50/60 p-5 sm:p-6 space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-extrabold text-rose-950">
                    Missing Product Detected — User Approval Required
                  </h2>
                  <p className="text-xs text-rose-800 mt-0.5">
                    These items are unavailable across all 4 platforms. Approve an Exact alternative (Level 1) or Similar substitute (Level 2) to replace them.
                  </p>
                </div>
              </div>

              {opt.missing_items.map((missing) => (
                <div
                  key={missing.product_id}
                  className="bg-white rounded-2xl border border-rose-200 p-4 space-y-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <span className="text-2xl">{missing.image_emoji}</span>
                      <div>
                        <p className="font-bold text-sm text-slate-900">
                          {missing.name} ({missing.unit}) × {missing.quantity}
                        </p>
                        <p className="text-xs text-rose-600">{missing.reason}</p>
                      </div>
                    </div>
                    <button
                      onClick={() => removeItem(missing.product_id)}
                      className="text-xs font-semibold text-slate-500 hover:text-rose-700 cursor-pointer"
                    >
                      Remove instead
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Level 1: Exact */}
                    <div className="space-y-2">
                      <p className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-700">
                        Level 1 • Exact Alternatives
                      </p>
                      {missing.exact_alternatives.length === 0 ? (
                        <p className="text-xs text-slate-400 italic">None available</p>
                      ) : (
                        missing.exact_alternatives.map((alt) => (
                          <div
                            key={alt.product_id}
                            className="p-3 rounded-xl border border-emerald-200 bg-emerald-50/40 flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-slate-900 truncate">
                                {alt.image_emoji} {alt.name} ({alt.unit})
                              </p>
                              <p className="text-[11px] text-slate-600">{alt.reason}</p>
                              <p className="text-[11px] font-bold text-emerald-700 mt-0.5">
                                From ₹{alt.best_price}
                              </p>
                            </div>
                            <button
                              onClick={() =>
                                handleApproveReplace(
                                  missing.product_id,
                                  alt.product_id,
                                  alt.name,
                                )
                              }
                              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold shrink-0 cursor-pointer"
                            >
                              Approve & Replace
                            </button>
                          </div>
                        ))
                      )}
                    </div>

                    {/* Level 2: Similar */}
                    <div className="space-y-2">
                      <p className="text-[11px] font-extrabold uppercase tracking-wider text-amber-700">
                        Level 2 • Similar Products
                      </p>
                      {missing.similar_alternatives.length === 0 ? (
                        <p className="text-xs text-slate-400 italic">None available</p>
                      ) : (
                        missing.similar_alternatives.map((alt) => (
                          <div
                            key={alt.product_id}
                            className="p-3 rounded-xl border border-amber-200 bg-amber-50/40 flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-slate-900 truncate">
                                {alt.image_emoji} {alt.name} ({alt.unit})
                              </p>
                              <p className="text-[11px] text-slate-600">{alt.reason}</p>
                              <p className="text-[11px] font-bold text-amber-800 mt-0.5">
                                From ₹{alt.best_price}
                              </p>
                            </div>
                            <button
                              onClick={() =>
                                handleApproveReplace(
                                  missing.product_id,
                                  alt.product_id,
                                  alt.name,
                                )
                              }
                              className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold shrink-0 cursor-pointer"
                            >
                              Approve & Replace
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* 2. Minimum Order Intelligence (Shortfall, Before/After & Platform-Switch Comparison) */}
          {opt?.mov_intelligence && opt.mov_intelligence.shortfall_alerts.length > 0 && (
            <div className="rounded-3xl border-2 border-amber-300 bg-amber-50/70 p-5 sm:p-6 space-y-5">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                  <Layers className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-extrabold text-amber-950">
                    Minimum Order Intelligence — Shortfall & Cost Comparison
                  </h2>
                  <p className="text-xs text-amber-900 mt-0.5">
                    Compares adding a cart-relevant staple against switching platforms so you pay the lowest total. Nothing is added without your approval.
                  </p>
                </div>
              </div>

              {opt.mov_intelligence.shortfall_alerts.map((alert) => (
                <div
                  key={alert.platform_slug}
                  className="bg-white rounded-2xl border border-amber-200 p-4 sm:p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <PlatformBadge
                        slug={alert.platform_slug}
                        label={alert.platform_name}
                        size="sm"
                      />
                      <span className="text-xs font-extrabold text-rose-700 bg-rose-50 border border-rose-200 px-2.5 py-0.5 rounded-full">
                        Shortfall ₹{alert.shortfall} (Subtotal ₹{alert.current_subtotal} / MOV ₹
                        {alert.min_order_value})
                      </span>
                    </div>
                    <span
                      className={`text-[11px] font-extrabold px-2.5 py-1 rounded-full ${
                        alert.recommended_action === 'ADD_ON'
                          ? 'bg-emerald-100 text-emerald-800'
                          : alert.recommended_action === 'SWITCH_PLATFORM'
                            ? 'bg-indigo-100 text-indigo-800'
                            : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {alert.recommended_action === 'ADD_ON'
                        ? 'Cheapest: Approve Add-On'
                        : alert.recommended_action === 'SWITCH_PLATFORM'
                          ? 'Cheapest: Switch Platform'
                          : 'No Suitable Add-On'}
                    </span>
                  </div>

                  <p className="text-xs font-semibold text-slate-800 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5">
                    {alert.recommendation_summary}
                  </p>

                  {/* Before vs After Add-On vs Switch Platform Breakdown */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                    <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 space-y-1">
                      <span className="text-[11px] font-bold uppercase text-slate-500 block">
                        Before (Unmet MOV)
                      </span>
                      <p className="text-lg font-extrabold text-slate-900">
                        ₹{alert.before_breakdown.total_cost}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Items ₹{alert.before_breakdown.items_subtotal} + Fees ₹
                        {alert.before_breakdown.handling_fee + alert.before_breakdown.delivery_fee}
                      </p>
                    </div>

                    <div
                      className={`p-3 rounded-xl border space-y-1 ${
                        alert.recommended_action === 'ADD_ON'
                          ? 'border-emerald-400 bg-emerald-50/60'
                          : 'border-slate-200 bg-white'
                      }`}
                    >
                      <span className="text-[11px] font-bold uppercase text-emerald-700 block">
                        After Top Add-On (OR-Tools)
                      </span>
                      {alert.best_addon_comparison ? (
                        <>
                          <p className="text-lg font-extrabold text-slate-900">
                            ₹{alert.best_addon_comparison.after_breakdown.final_payable}
                          </p>
                          <p className="text-[11px] text-slate-600">
                            + {alert.best_addon_comparison.name} (₹
                            {alert.best_addon_comparison.price}) • Fees ₹
                            {alert.best_addon_comparison.after_breakdown.total_fees}
                          </p>
                        </>
                      ) : (
                        <p className="text-xs text-slate-500 italic">
                          {alert.no_suitable_addon_reason ?? 'No suitable add-on within budget'}
                        </p>
                      )}
                    </div>

                    <div
                      className={`p-3 rounded-xl border space-y-1 ${
                        alert.recommended_action === 'SWITCH_PLATFORM'
                          ? 'border-indigo-400 bg-indigo-50/60'
                          : 'border-slate-200 bg-white'
                      }`}
                    >
                      <span className="text-[11px] font-bold uppercase text-indigo-700 block">
                        Switch Platform (No Add-On)
                      </span>
                      {alert.switch_option.available &&
                      alert.switch_option.final_payable !== null ? (
                        <>
                          <p className="text-lg font-extrabold text-slate-900">
                            ₹{alert.switch_option.final_payable}
                          </p>
                          <p className="text-[11px] text-slate-600">
                            Via {alert.switch_option.target_platforms.join(' + ')} • Fees ₹
                            {alert.switch_option.total_fees}
                          </p>
                        </>
                      ) : (
                        <p className="text-xs text-slate-500 italic">
                          No single/split platform meets MOV without adding items
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Ranked Add-On Suggestions Requiring Explicit User Approval */}
                  {alert.suggestions.length > 0 && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                      {alert.suggestions.map((rec) => (
                        <div
                          key={`${alert.platform_slug}-${rec.product_id}`}
                          className="rounded-xl border border-amber-200 bg-amber-50/30 p-3.5 flex items-center justify-between gap-3"
                        >
                          <div className="space-y-1 min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-lg">{rec.image_emoji}</span>
                              <p className="font-bold text-xs text-slate-900 truncate">
                                {rec.name} ({rec.unit})
                              </p>
                            </div>
                            <p className="text-[11px] text-emerald-800 font-medium">
                              {rec.relevance_reason}
                              {rec.usefulness_score !== undefined &&
                                ` • Score ${rec.usefulness_score}`}
                            </p>
                            <p className="text-[11px] text-slate-600">
                              Item ₹{rec.price} • Plan after add-on:{' '}
                              <strong className="text-slate-900">
                                ₹{rec.after_breakdown?.final_payable ?? rec.new_total_cost}
                              </strong>
                            </p>
                          </div>
                          <button
                            onClick={() => handleApproveFiller(rec.product_id, rec.name)}
                            className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shrink-0 cursor-pointer flex items-center gap-1"
                          >
                            <ShieldCheck className="w-3.5 h-3.5" />
                            Approve & Add
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Free-Delivery Threshold Opportunities (when MOV is already met) */}
          {opt &&
            opt.mov_recommendations.some((r) => r.purpose === 'FREE_DELIVERY') && (
              <div className="rounded-3xl border border-emerald-200 bg-emerald-50/60 p-5 space-y-3">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-emerald-700" />
                  <h2 className="text-sm font-extrabold text-emerald-950">
                    Free Delivery Unlock Opportunities (Approval Required)
                  </h2>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {opt.mov_recommendations
                    .filter((r) => r.purpose === 'FREE_DELIVERY')
                    .map((rec) => (
                      <div
                        key={`fd-${rec.platform_slug}-${rec.product_id}`}
                        className="bg-white rounded-2xl border border-emerald-200 p-3.5 flex items-center justify-between gap-3"
                      >
                        <div className="space-y-1 min-w-0">
                          <p className="font-bold text-xs text-slate-900 truncate">
                            {rec.image_emoji} {rec.name} ({rec.unit}) — ₹{rec.price}
                          </p>
                          <p className="text-[11px] text-slate-600">
                            On {rec.platform_name}: unlocks free delivery • Net extra cost{' '}
                            <strong>
                              {rec.net_extra_cost >= 0
                                ? `+₹${rec.net_extra_cost}`
                                : `-₹${Math.abs(rec.net_extra_cost)}`}
                            </strong>
                          </p>
                        </div>
                        <button
                          onClick={() => handleApproveFiller(rec.product_id, rec.name)}
                          className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shrink-0 cursor-pointer"
                        >
                          Approve & Add
                        </button>
                      </div>
                    ))}
                </div>
              </div>
            )}

          {/* 2B. Multi-Objective Strategy Modes (Cheapest vs Express vs Eco) */}
          {opt?.pareto_modes && opt.pareto_modes.length > 0 && (
            <div className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-extrabold text-slate-900">
                    Optimization Preference Mode (Pareto Trade-Off)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Switch between lowest cost, fastest delivery ETA, or fewest separate rider orders.
                  </p>
                </div>
                <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                  Active: {strategyMode.toUpperCase()}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {opt.pareto_modes.map((pm) => {
                  const active = pm.mode === strategyMode;
                  return (
                    <button
                      key={pm.mode}
                      onClick={() => setStrategyMode(pm.mode)}
                      className={`text-left p-3.5 rounded-2xl border transition-all cursor-pointer ${
                        active
                          ? 'border-emerald-500 bg-emerald-50/70 ring-2 ring-emerald-500/20'
                          : 'border-slate-200 bg-slate-50/50 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-slate-900">
                          {pm.label}
                        </span>
                        <span className="text-sm font-extrabold text-emerald-700">
                          ₹{pm.total_cost.toFixed(0)}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">{pm.description}</p>
                      <div className="flex items-center gap-2 mt-2 text-[11px] font-semibold text-slate-700">
                        <span>⏱ ≤{pm.max_eta_minutes}m</span>
                        <span>•</span>
                        <span>
                          {pm.platforms_used} order{pm.platforms_used > 1 ? 's' : ''}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 3. Single-Platform vs Multi-Platform Savings Summary */}
          {summary && multi && (
            <div className="rounded-3xl bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950 text-white p-6 sm:p-7 shadow-lg space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                    Optimization Result • {multi.solver_engine} • Sample Data Simulation
                  </span>
                  <h2 className="text-xl sm:text-2xl font-extrabold mt-1">
                    {summary.recommendation_headline}
                  </h2>
                  <p className="text-[11px] text-slate-300 mt-1">
                    SmartCart calculates the optimal plan only — orders are never placed automatically.
                  </p>
                </div>
                <div className="px-4 py-3 rounded-2xl bg-emerald-500/20 border border-emerald-400/30 text-right shrink-0">
                  <span className="text-[11px] font-semibold text-emerald-200 block">
                    {multi.mov_enforced ? 'Optimized Payable' : 'Draft Total (MOV Unmet)'}
                  </span>
                  <span className="text-3xl font-extrabold text-amber-300">
                    ₹{multi.total_cost.toFixed(0)}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-2xl bg-white/10 p-3.5">
                  <span className="text-[11px] text-slate-300 block">
                    Multi-Platform Plan
                  </span>
                  <span className="text-xl font-extrabold text-amber-300 mt-0.5 block">
                    ₹{multi.total_cost.toFixed(0)}
                  </span>
                  <span className="text-[11px] text-slate-300">
                    {multi.mov_enforced ? 'Valid checkout' : 'Draft (MOV unmet)'}
                  </span>
                </div>

                <div className="rounded-2xl bg-white/10 p-3.5">
                  <span className="text-[11px] text-slate-300 block">
                    Best Single ({summary.best_single_platform_name})
                  </span>
                  <span className="text-xl font-extrabold text-white mt-0.5 block">
                    ₹{summary.best_single_total.toFixed(0)}
                  </span>
                  <span className="text-[11px] text-slate-300">
                    {summary.best_single_is_complete
                      ? summary.best_single_mov_met
                        ? 'Complete & MOV met'
                        : 'MOV not met'
                      : 'Incomplete stock'}
                  </span>
                </div>

                <div className="rounded-2xl bg-emerald-500/20 border border-emerald-400/30 p-3.5">
                  <span className="text-[11px] text-emerald-200 flex items-center gap-1">
                    <TrendingDown className="w-3.5 h-3.5" />
                    Savings vs Single
                  </span>
                  <span className="text-xl font-extrabold text-emerald-300 mt-0.5 block">
                    ₹{summary.savings_vs_best_single.toFixed(0)} (
                    {summary.savings_vs_best_single_percent}%)
                  </span>
                  <span className="text-[11px] text-emerald-200">
                    ₹{summary.savings_vs_mrp.toFixed(0)} off MRP
                  </span>
                </div>

                <div className="rounded-2xl bg-white/10 p-3.5">
                  <span className="text-[11px] text-slate-300 block">
                    Platforms Required
                  </span>
                  <span className="text-xl font-extrabold text-white mt-0.5 block">
                    {multi.platforms_used}
                  </span>
                  <span className="text-[11px] text-slate-300">
                    {multi.platforms_used === 1 ? 'Single order' : 'Multi-store split'}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* 3B. Complete Cost Breakdown + Strategy Explanation */}
          {summary && multi && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <div className="md:col-span-6 bg-white rounded-3xl border border-slate-200 p-5 space-y-3">
                <h3 className="text-sm font-extrabold text-slate-900">
                  Complete Cost Breakdown (Sample Pricing)
                </h3>
                <div className="space-y-1.5 text-xs">
                  <div className="flex justify-between text-slate-600">
                    <span>Total MRP</span>
                    <span className="font-semibold">₹{multi.mrp_total.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-emerald-700 font-semibold">
                    <span>Item Discounts vs MRP</span>
                    <span>-₹{itemDiscounts.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-slate-800 font-semibold pt-1 border-t border-slate-100">
                    <span>Item Subtotal</span>
                    <span>₹{multi.items_subtotal.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Delivery Charges</span>
                    <span className="font-semibold">₹{totalDeliveryCharges.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Handling & Platform Fees</span>
                    <span className="font-semibold">₹{totalHandlingFees.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-emerald-700 font-semibold">
                    <span>Platform Promo Discounts</span>
                    <span>-₹{multi.total_promo_discounts.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-sm font-extrabold text-slate-900 pt-2 border-t border-slate-200">
                    <span>Final Payable Amount</span>
                    <span className="text-emerald-700">₹{multi.total_cost.toFixed(2)}</span>
                  </div>
                </div>
              </div>

              <div className="md:col-span-6 bg-white rounded-3xl border border-slate-200 p-5 flex flex-col justify-between space-y-3">
                <div className="space-y-2">
                  <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-700">
                    <Sparkles className="w-4 h-4" />
                    Why SmartCart Selected This Strategy
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    {strategyExplanation}
                  </p>
                </div>
                <p className="text-[11px] text-slate-500 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
                  All totals are computed from PostgreSQL sample listings by the FastAPI + Google OR-Tools solver. No automatic checkout is performed.
                </p>
              </div>
            </div>
          )}

          {/* 4. Platform-Wise Optimal Allocation Cards */}
          {multi && multi.allocations.length > 0 && (
            <div className="space-y-4">
              <h3 className="text-lg font-extrabold text-slate-900">
                Platform-Wise Optimal Split ({multi.allocations.length} order
                {multi.allocations.length > 1 ? 's' : ''})
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {multi.allocations.map((alloc) => (
                  <div
                    key={alloc.platform_slug}
                    className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between space-y-4"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <PlatformBadge
                          slug={alloc.platform_slug}
                          label={alloc.platform_name}
                          size="md"
                        />
                        <div className="flex items-center gap-2">
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500">
                            <Clock className="w-3.5 h-3.5 text-emerald-600" />
                            {alloc.eta_minutes}m
                          </span>
                          {alloc.mov_met ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                              <CheckCircle2 className="w-3 h-3" /> MOV Met
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-full">
                              Short ₹{alloc.mov_shortfall}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="divide-y divide-slate-100">
                        {alloc.items.map((item) => (
                          <div
                            key={item.product_id}
                            className="py-2 flex items-center justify-between gap-2 text-xs"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="text-base">{item.image_emoji}</span>
                              <div className="min-w-0">
                                <p className="font-bold text-slate-800 truncate">
                                  {item.name}
                                </p>
                                <p className="text-[11px] text-slate-500">
                                  {item.quantity} × ₹{item.unit_price} ({item.unit})
                                </p>
                              </div>
                            </div>
                            <span className="font-extrabold text-slate-900 shrink-0">
                              ₹{item.line_total}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-200 space-y-1.5 text-xs">
                      <div className="flex justify-between text-slate-600">
                        <span>Items Subtotal (MRP ₹{alloc.mrp_total})</span>
                        <span className="font-semibold">₹{alloc.items_subtotal}</span>
                      </div>
                      {(alloc.item_discount ?? 0) > 0 && (
                        <div className="flex justify-between text-emerald-700 font-semibold">
                          <span>Item Discounts vs MRP</span>
                          <span>-₹{alloc.item_discount}</span>
                        </div>
                      )}
                      <div className="flex justify-between text-slate-600">
                        <span>Handling Fee</span>
                        <span className="font-semibold">₹{alloc.handling_fee}</span>
                      </div>
                      <div className="flex justify-between text-slate-600">
                        <span>
                          Delivery Fee{' '}
                          {alloc.free_delivery_unlocked && (
                            <span className="ml-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
                              FREE UNLOCKED
                            </span>
                          )}
                        </span>
                        <span className="font-semibold">
                          {alloc.delivery_fee === 0 ? '₹0' : `₹${alloc.delivery_fee}`}
                        </span>
                      </div>
                      {alloc.promo_discount > 0 && (
                        <div className="flex justify-between text-emerald-700 font-semibold">
                          <span>Platform Promo Discount</span>
                          <span>-₹{alloc.promo_discount}</span>
                        </div>
                      )}
                      <div className="flex justify-between text-sm font-extrabold text-slate-900 pt-1.5 border-t border-slate-100">
                        <span>Platform Total</span>
                        <span>₹{alloc.platform_total}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 5. Single-Platform vs Multi-Platform Cost Chart */}
          {multi && summary && opt && opt.single_platform_comparison.length > 0 && (
            <CostComparisonChart
              multiTotal={multi.total_cost}
              multiItemsSubtotal={multi.items_subtotal}
              multiTotalFees={multi.total_fees}
              multiPromoDiscounts={multi.total_promo_discounts}
              platformsUsed={multi.platforms_used}
              movEnforced={multi.mov_enforced}
              singlePlatforms={opt.single_platform_comparison}
              bestSingleSlug={summary.best_single_platform_slug}
            />
          )}

          {/* 6. All 4 Single-Platform Comparison Table */}
          {opt && opt.single_platform_comparison.length > 0 && (
            <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 space-y-4 overflow-x-auto">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900">
                  Single-Platform Cart Benchmark
                </h3>
                <p className="text-xs text-slate-500">
                  What your entire cart would cost if ordered from any single platform alone.
                </p>
              </div>

              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 text-xs">
                    <th className="py-2.5 pr-3 font-bold">Platform</th>
                    <th className="py-2.5 px-3 font-bold">Availability</th>
                    <th className="py-2.5 px-3 font-bold">Items</th>
                    <th className="py-2.5 px-3 font-bold">Fees</th>
                    <th className="py-2.5 px-3 font-bold">MOV Status</th>
                    <th className="py-2.5 pl-3 font-bold text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {opt.single_platform_comparison.map((sp) => (
                    <tr key={sp.platform_slug} className="hover:bg-slate-50/70">
                      <td className="py-3 pr-3">
                        <PlatformBadge
                          slug={sp.platform_slug}
                          label={sp.platform_name}
                          size="sm"
                        />
                      </td>
                      <td className="py-3 px-3">
                        {sp.is_complete ? (
                          <span className="text-emerald-700 font-semibold">
                            All {sp.available_count} items
                          </span>
                        ) : (
                          <span className="text-rose-600 font-semibold">
                            {sp.missing_count} missing
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 font-medium">₹{sp.items_subtotal}</td>
                      <td className="py-3 px-3 text-slate-600">
                        ₹{sp.delivery_fee + sp.handling_fee}
                        {sp.promo_discount > 0 && (
                          <span className="text-emerald-700 ml-1">
                            (-₹{sp.promo_discount})
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        {sp.mov_met ? (
                          <span className="text-emerald-700 font-semibold">Met</span>
                        ) : (
                          <span className="text-amber-700 font-semibold">
                            Short ₹{sp.mov_shortfall}
                          </span>
                        )}
                      </td>
                      <td className="py-3 pl-3 text-right font-extrabold text-slate-900">
                        ₹{sp.total_cost}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
