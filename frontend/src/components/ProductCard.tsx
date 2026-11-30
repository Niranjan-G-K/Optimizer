import { Link } from 'react-router-dom';
import { Minus, Plus, GitCompareArrows, AlertCircle } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { PlatformBadge } from './PlatformBadge';
import { ProductImage } from './ProductImage';
import type { Product } from '../types';

const SHORT_CODES: Record<string, string> = {
  blinkit: 'BL',
  zepto: 'ZP',
  instamart: 'IM',
  bigbasket: 'BB',
};

export function ProductCard({ product }: { product: Product }) {
  const { getQty, addItem, updateQty } = useCart();
  const qty = getQty(product.id);

  const inStockListings = product.listings.filter((l) => l.inStock);
  const minPrice = product.minPrice ?? inStockListings[0]?.price ?? product.listings[0]?.price ?? 0;
  const maxPrice = product.maxPrice ?? minPrice;
  const mrp = product.mrp ?? product.listings[0]?.mrp ?? minPrice;
  const isOOS = product.isGloballyOutOfStock ?? inStockListings.length === 0;

  return (
    <div className="group bg-white rounded-2xl border border-slate-200/90 hover:border-emerald-300 hover:shadow-md transition-all p-4 flex flex-col justify-between">
      <div>
        <div className="relative mb-3">
          <ProductImage
            name={product.name}
            category={product.category}
            brand={product.brand}
            emoji={product.imageEmoji}
          />
          <div className="absolute top-2 right-2 flex flex-col items-end gap-1">
            {isOOS ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-100 text-rose-700 border border-rose-200 shadow-xs">
                <AlertCircle className="w-3 h-3" />
                Out of Stock
              </span>
            ) : (
              <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-white/95 text-emerald-700 border border-emerald-200 shadow-xs">
                {inStockListings.length}/4 stores
              </span>
            )}
          </div>
          <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-slate-900/70 text-[9px] font-semibold text-white uppercase tracking-wider">
            Sample Price
          </span>
        </div>

        <div className="mb-1 flex items-center gap-1.5 flex-wrap">
          <span className="text-[11px] font-semibold text-slate-500">{product.brand}</span>
          <span className="text-slate-300">•</span>
          <span className="text-[11px] font-medium text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
            {product.unit}
          </span>
        </div>

        <h3 className="font-bold text-slate-900 text-sm leading-snug line-clamp-2 min-h-[2.5rem]">
          {product.name}
        </h3>

        {/* Per-platform sample availability & price chips */}
        <div className="mt-2.5 grid grid-cols-4 gap-1">
          {product.listings.map((l) => (
            <div
              key={l.id}
              title={`${l.platform.name}: ${l.inStock ? `₹${l.price} (Sample)` : 'Out of Stock'}`}
              className={`px-1 py-1 rounded-lg border text-center text-[10px] leading-tight ${
                l.inStock
                  ? 'bg-slate-50 border-slate-200 text-slate-700'
                  : 'bg-rose-50/70 border-rose-200 text-rose-500'
              }`}
            >
              <div className="font-bold">{SHORT_CODES[l.platform.slug] ?? l.platform.slug}</div>
              <div className="font-semibold">{l.inStock ? `₹${l.price}` : 'OOS'}</div>
            </div>
          ))}
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {product.cheapestPlatform && !isOOS && (
            <PlatformBadge slug={product.cheapestPlatform} size="xs" />
          )}
          {product.priceSpread && product.priceSpread > 0 && !isOOS ? (
            <span className="text-[11px] font-semibold text-emerald-700">
              Spread ₹{product.priceSpread.toFixed(0)}
            </span>
          ) : null}
        </div>
      </div>

      <div className="mt-4 pt-3 border-t border-slate-100">
        <div className="flex items-end justify-between gap-2">
          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-lg font-extrabold text-slate-900">₹{minPrice}</span>
              {maxPrice > minPrice && (
                <span className="text-xs font-medium text-slate-500">– ₹{maxPrice}</span>
              )}
            </div>
            {mrp > minPrice && (
              <span className="text-xs text-slate-400 line-through">MRP ₹{mrp}</span>
            )}
          </div>

          {qty === 0 ? (
            <button
              onClick={() => addItem(product.id, 1, product.name)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                isOOS
                  ? 'bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100'
                  : 'bg-emerald-50 text-emerald-700 border-emerald-600 hover:bg-emerald-600 hover:text-white'
              }`}
              title={isOOS ? 'Add to cart to test missing-item alternatives' : 'Add to SmartCart'}
            >
              {isOOS ? '+ Test Alt' : '+ ADD'}
            </button>
          ) : (
            <div className="flex items-center rounded-xl bg-emerald-600 text-white overflow-hidden shadow-sm">
              <button
                onClick={() => updateQty(product.id, qty - 1)}
                className="px-2.5 py-2 hover:bg-emerald-700 transition-colors cursor-pointer"
                aria-label="Decrease quantity"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="px-2.5 text-xs font-bold">{qty}</span>
              <button
                onClick={() => updateQty(product.id, qty + 1)}
                className="px-2.5 py-2 hover:bg-emerald-700 transition-colors cursor-pointer"
                aria-label="Increase quantity"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        <Link
          to={`/compare/${product.slug}`}
          className="mt-2.5 w-full flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-emerald-700 hover:bg-emerald-50/70 transition-colors"
        >
          <GitCompareArrows className="w-3.5 h-3.5" />
          Compare 4 platforms
        </Link>
      </div>
    </div>
  );
}
