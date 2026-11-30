import type { SinglePlatformSummary } from '../types';

interface CostComparisonChartProps {
  multiTotal: number;
  multiItemsSubtotal: number;
  multiTotalFees: number;
  multiPromoDiscounts: number;
  platformsUsed: number;
  movEnforced: boolean;
  singlePlatforms: SinglePlatformSummary[];
  bestSingleSlug: string;
}

const BAR_COLORS: Record<string, string> = {
  smartcart: 'bg-emerald-600',
  blinkit: 'bg-amber-400',
  zepto: 'bg-purple-600',
  instamart: 'bg-orange-500',
  bigbasket: 'bg-lime-600',
};

export function CostComparisonChart({
  multiTotal,
  multiItemsSubtotal,
  multiTotalFees,
  multiPromoDiscounts,
  platformsUsed,
  movEnforced,
  singlePlatforms,
  bestSingleSlug,
}: CostComparisonChartProps) {
  const rows = [
    {
      key: 'smartcart',
      label: `SmartCart Optimal (${platformsUsed} ${platformsUsed === 1 ? 'store' : 'stores'})`,
      items: multiItemsSubtotal,
      fees: multiTotalFees,
      promo: multiPromoDiscounts,
      total: multiTotal,
      isBest: true,
      note: movEnforced ? 'Valid checkout plan' : 'MOV unmet',
      isIncomplete: false,
    },
    ...singlePlatforms.map((sp) => ({
      key: sp.platform_slug,
      label: `${sp.platform_name} (Single)`,
      items: sp.items_subtotal,
      fees: sp.delivery_fee + sp.handling_fee,
      promo: sp.promo_discount,
      total: sp.total_cost,
      isBest: false,
      note: !sp.is_complete
        ? `${sp.missing_count} missing`
        : !sp.mov_met
          ? `MOV short ₹${sp.mov_shortfall}`
          : sp.platform_slug === bestSingleSlug
            ? 'Cheapest single store'
            : 'Complete',
      isIncomplete: !sp.is_complete || !sp.mov_met,
    })),
  ];

  const maxCost = Math.max(...rows.map((r) => r.total), 1);

  return (
    <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-lg font-extrabold text-slate-900">
            Single-Platform vs. Multi-Platform Cost Chart
          </h3>
          <p className="text-xs text-slate-500">
            Visual comparison of final payable amounts (sample pricing: items + delivery & handling fees − promo discounts).
          </p>
        </div>
        <div className="flex items-center gap-3 text-[11px] font-semibold text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-emerald-600 inline-block" /> Items
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-slate-300 inline-block" /> Fees
          </span>
        </div>
      </div>

      <div className="space-y-3">
        {rows.map((row) => {
          const totalWidthPct = Math.max(6, Math.round((row.total / maxCost) * 100));
          const netItems = Math.max(0, row.items - row.promo);
          const itemSharePct =
            row.total > 0 ? Math.min(100, Math.round((netItems / row.total) * 100)) : 100;
          const barColor = BAR_COLORS[row.key] ?? 'bg-slate-600';

          return (
            <div key={row.key} className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`font-bold truncate ${
                      row.isBest ? 'text-emerald-800' : 'text-slate-800'
                    }`}
                  >
                    {row.label}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                      row.isBest
                        ? 'bg-emerald-100 text-emerald-800'
                        : row.isIncomplete
                          ? 'bg-rose-50 text-rose-700'
                          : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {row.note}
                  </span>
                </div>
                <span
                  className={`font-extrabold shrink-0 ${
                    row.isBest ? 'text-emerald-700 text-sm' : 'text-slate-900'
                  }`}
                >
                  ₹{row.total.toFixed(0)}
                </span>
              </div>

              <div className="w-full h-5 rounded-lg bg-slate-100 overflow-hidden p-0.5">
                <div
                  className={`h-full rounded-md flex overflow-hidden ${
                    row.isIncomplete ? 'opacity-65' : ''
                  }`}
                  style={{ width: `${totalWidthPct}%` }}
                  title={`Items: ₹${row.items}, Fees: ₹${row.fees}, Promo: -₹${row.promo}, Total: ₹${row.total}`}
                >
                  <div
                    className={`h-full ${barColor}`}
                    style={{ width: `${itemSharePct}%` }}
                  />
                  {row.fees > 0 && (
                    <div
                      className="h-full bg-slate-300"
                      style={{ width: `${100 - itemSharePct}%` }}
                    />
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
