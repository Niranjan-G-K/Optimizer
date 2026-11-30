import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  XCircle,
  Clock,
  Plus,
  Minus,
  Sparkles,
  ArrowRightLeft,
} from 'lucide-react';
import { api } from '../api/client';
import { useCart } from '../context/CartContext';
import { PlatformBadge } from '../components/PlatformBadge';
import { ProductImage } from '../components/ProductImage';
import type { Product } from '../types';

export function ComparePage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { getQty, addItem, updateQty } = useCart();

  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [selected, setSelected] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .getProducts({ sort: 'popular' })
      .then((res) => {
        setAllProducts(res.products);
        const target = slug
          ? res.products.find((p) => p.slug === slug) ?? res.products[0]
          : res.products[0];
        if (target) {
          return api.getProduct(target.slug).then((detail) => setSelected(detail.product));
        }
      })
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  }, [slug]);

  const handleSelectSlug = (newSlug: string) => {
    navigate(`/compare/${newSlug}`);
  };

  if (loading) {
    return (
      <div className="h-96 rounded-3xl bg-white border border-slate-200 animate-pulse p-8" />
    );
  }

  if (!selected) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center">
        No products available to compare.
      </div>
    );
  }

  const inStockListings = selected.listings.filter((l) => l.inStock);
  const lowestPrice = inStockListings.length
    ? Math.min(...inStockListings.map((l) => l.price))
    : null;
  const qty = getQty(selected.id);

  const exactAlts =
    selected.alternatives?.filter((a) => a.matchLevel === 'EXACT') ?? [];
  const similarAlts =
    selected.alternatives?.filter((a) => a.matchLevel === 'SIMILAR') ?? [];

  return (
    <div className="space-y-8 pb-16">
      {/* Selector Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Cross-Platform Price Comparison
          </h1>
          <p className="text-sm text-slate-500">
            Inspect live-style sample prices, stock availability, and delivery rules across all 4 platforms.
          </p>
        </div>

        <div className="w-full md:w-80">
          <select
            value={selected.slug}
            onChange={(e) => handleSelectSlug(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            aria-label="Choose product to compare"
          >
            {allProducts.map((p) => (
              <option key={p.id} value={p.slug}>
                {p.imageEmoji} {p.name} ({p.unit})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Selected Product Summary */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="flex items-start gap-5">
          <div className="shrink-0">
            <ProductImage
              name={selected.name}
              category={selected.category}
              brand={selected.brand}
              emoji={selected.imageEmoji}
              size="lg"
            />
          </div>
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-700">
                {selected.category}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700">
                {selected.brand} • {selected.unit}
              </span>
              <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                Sample Data
              </span>
            </div>
            <h2 className="text-2xl font-extrabold text-slate-900">{selected.name}</h2>
            <p className="text-sm text-slate-600 max-w-2xl">{selected.description}</p>
          </div>
        </div>

        <div className="flex items-center gap-3 self-end md:self-center">
          {qty === 0 ? (
            <button
              onClick={() => addItem(selected.id, 1, selected.name)}
              className="px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-sm cursor-pointer flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              Add to SmartCart
            </button>
          ) : (
            <div className="flex items-center rounded-xl bg-emerald-600 text-white overflow-hidden shadow-sm">
              <button
                onClick={() => updateQty(selected.id, qty - 1)}
                className="px-3.5 py-3 hover:bg-emerald-700 cursor-pointer"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="px-4 text-sm font-extrabold">{qty} in cart</span>
              <button
                onClick={() => updateQty(selected.id, qty + 1)}
                className="px-3.5 py-3 hover:bg-emerald-700 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 4-Platform Comparison Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {selected.listings.map((listing) => {
          const isBest = listing.inStock && lowestPrice !== null && listing.price === lowestPrice;
          return (
            <div
              key={listing.id}
              className={`rounded-2xl border p-5 bg-white flex flex-col justify-between transition-all ${
                isBest
                  ? 'border-emerald-500 ring-2 ring-emerald-500/20 shadow-md'
                  : !listing.inStock
                    ? 'border-rose-200 bg-rose-50/30 opacity-85'
                    : 'border-slate-200'
              }`}
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <PlatformBadge
                    slug={listing.platform.slug}
                    label={listing.platform.name}
                    size="md"
                  />
                  {isBest && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-emerald-600 text-white">
                      <Sparkles className="w-3 h-3" />
                      Best Price
                    </span>
                  )}
                </div>

                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-extrabold text-slate-900">
                    ₹{listing.price}
                  </span>
                  {listing.mrp > listing.price && (
                    <span className="text-sm text-slate-400 line-through">
                      ₹{listing.mrp}
                    </span>
                  )}
                  {listing.discountPercent > 0 && (
                    <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                      {listing.discountPercent}% OFF
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2 text-xs font-semibold">
                  {listing.inStock ? (
                    <span className="inline-flex items-center gap-1 text-emerald-700">
                      <CheckCircle2 className="w-4 h-4" />
                      In Stock ({listing.stockQty} left)
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-rose-600">
                      <XCircle className="w-4 h-4" />
                      Currently Out of Stock
                    </span>
                  )}
                </div>
              </div>

              <div className="mt-5 pt-3 border-t border-slate-100 text-xs text-slate-500 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" /> ETA
                  </span>
                  <span className="font-semibold text-slate-700">
                    {listing.platform.etaMinutes} mins
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Min Order (MOV)</span>
                  <span className="font-semibold text-slate-700">
                    ₹{listing.platform.minOrderValue}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Delivery / Handling</span>
                  <span className="font-semibold text-slate-700">
                    ₹{listing.platform.deliveryFee} / ₹{listing.platform.handlingFee}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Two-Level Alternatives */}
      {(exactAlts.length > 0 || similarAlts.length > 0) && (
        <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-5">
          <div className="flex items-center gap-2">
            <ArrowRightLeft className="w-5 h-5 text-emerald-600" />
            <div>
              <h3 className="text-lg font-extrabold text-slate-900">
                Two-Level Product Alternatives
              </h3>
              <p className="text-xs text-slate-500">
                Exact 1:1 equivalents are prioritized before broader similar substitutes.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-3">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-emerald-700">
                Level 1 • Exact Alternatives
              </h4>
              {exactAlts.length === 0 ? (
                <p className="text-xs text-slate-500 italic">No exact 1:1 substitute mapped.</p>
              ) : (
                exactAlts.map((alt) => {
                  const altInStock = alt.alternative.listings.filter((l) => l.inStock);
                  const minAltPrice = altInStock.length
                    ? Math.min(...altInStock.map((l) => l.price))
                    : null;
                  return (
                    <div
                      key={alt.id}
                      className="p-4 rounded-2xl border border-emerald-200 bg-emerald-50/40 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="text-2xl">{alt.alternative.imageEmoji}</span>
                        <div className="min-w-0">
                          <p className="font-bold text-sm text-slate-900 truncate">
                            {alt.alternative.name} ({alt.alternative.unit})
                          </p>
                          <p className="text-xs text-slate-600">{alt.reason}</p>
                          {minAltPrice !== null && (
                            <p className="text-xs font-bold text-emerald-700 mt-0.5">
                              From ₹{minAltPrice}
                            </p>
                          )}
                        </div>
                      </div>
                      <button
                        onClick={() =>
                          addItem(alt.alternative.id, 1, alt.alternative.name)
                        }
                        className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shrink-0 cursor-pointer"
                      >
                        + Add
                      </button>
                    </div>
                  );
                })
              )}
            </div>

            <div className="space-y-3">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-amber-700">
                Level 2 • Similar Products
              </h4>
              {similarAlts.length === 0 ? (
                <p className="text-xs text-slate-500 italic">No similar alternatives mapped.</p>
              ) : (
                similarAlts.map((alt) => {
                  const altInStock = alt.alternative.listings.filter((l) => l.inStock);
                  const minAltPrice = altInStock.length
                    ? Math.min(...altInStock.map((l) => l.price))
                    : null;
                  return (
                    <div
                      key={alt.id}
                      className="p-4 rounded-2xl border border-amber-200 bg-amber-50/40 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="text-2xl">{alt.alternative.imageEmoji}</span>
                        <div className="min-w-0">
                          <p className="font-bold text-sm text-slate-900 truncate">
                            {alt.alternative.name} ({alt.alternative.unit})
                          </p>
                          <p className="text-xs text-slate-600">{alt.reason}</p>
                          {minAltPrice !== null && (
                            <p className="text-xs font-bold text-amber-800 mt-0.5">
                              From ₹{minAltPrice}
                            </p>
                          )}
                        </div>
                      </div>
                      <button
                        onClick={() =>
                          addItem(alt.alternative.id, 1, alt.alternative.name)
                        }
                        className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shrink-0 cursor-pointer"
                      >
                        + Add
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
