import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Sparkles,
  ArrowRight,
  Clock,
  ShieldCheck,
  TrendingDown,
  Layers,
  AlertTriangle,
} from 'lucide-react';
import { api } from '../api/client';
import { useCart } from '../context/CartContext';
import { ProductCard } from '../components/ProductCard';
import { PlatformBadge } from '../components/PlatformBadge';
import type { Product } from '../types';

export function HomePage() {
  const { platforms } = useCart();
  const [popular, setPopular] = useState<Product[]>([]);

  useEffect(() => {
    api
      .getProducts({ sort: 'popular' })
      .then((res) => setPopular(res.products.filter((p) => p.isPopular).slice(0, 8)))
      .catch((err) => console.error(err));
  }, []);

  return (
    <div className="space-y-12 pb-16">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-950 via-emerald-900 to-teal-900 text-white p-8 sm:p-12 shadow-xl">
        <div className="relative z-10 max-w-3xl space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-800/80 border border-emerald-500/40 text-emerald-200 text-xs font-semibold">
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            Google OR-Tools Mathematical Cart Optimization
          </div>

          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight">
            One Unified Grocery Cart.{' '}
            <span className="text-amber-300">Four Stores Compared.</span> Lowest Total Bill.
          </h1>

          <p className="text-emerald-100/90 text-base sm:text-lg leading-relaxed">
            Stop guessing whether Blinkit, Zepto, Swiggy Instamart, or BigBasket is cheaper. Add your groceries once — SmartCart solves the exact lowest-cost split including delivery fees, handling charges, discounts, and minimum order values.
          </p>

          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              to="/optimizer"
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm shadow-lg transition-all cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              Optimize Demo Cart Now
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/catalogue"
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-bold text-sm transition-all"
            >
              Browse Sample Catalogue
            </Link>
          </div>
        </div>

        {/* Decorative circles */}
        <div className="absolute -right-20 -top-20 w-80 h-80 rounded-full bg-emerald-500/20 blur-3xl pointer-events-none" />
        <div className="absolute right-16 -bottom-24 w-64 h-64 rounded-full bg-amber-400/15 blur-3xl pointer-events-none" />
      </section>

      {/* Platform Rules Strip */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xl font-extrabold text-slate-900">
              Platform Fee & Minimum Order Rules
            </h2>
            <p className="text-sm text-slate-500">
              Every optimization accounts for real-world checkout rules across all 4 platforms (sample configuration).
            </p>
          </div>
          <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600">
            Sample Fee Schedule
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {platforms.map((p) => (
            <div
              key={p.id}
              className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-3"
            >
              <div className="flex items-center justify-between">
                <PlatformBadge slug={p.slug} label={p.name} size="md" />
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600">
                  <Clock className="w-3.5 h-3.5 text-emerald-600" />
                  {p.etaMinutes}m
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs pt-1">
                <div className="bg-slate-50 p-2 rounded-xl">
                  <span className="text-slate-500 block">Min Order (MOV)</span>
                  <span className="font-bold text-slate-900 text-sm">₹{p.minOrderValue}</span>
                </div>
                <div className="bg-slate-50 p-2 rounded-xl">
                  <span className="text-slate-500 block">Delivery Fee</span>
                  <span className="font-bold text-slate-900 text-sm">₹{p.deliveryFee}</span>
                </div>
                <div className="bg-slate-50 p-2 rounded-xl">
                  <span className="text-slate-500 block">Free Delivery ≥</span>
                  <span className="font-bold text-emerald-700 text-sm">
                    ₹{p.freeDeliveryThreshold}
                  </span>
                </div>
                <div className="bg-slate-50 p-2 rounded-xl">
                  <span className="text-slate-500 block">Handling Fee</span>
                  <span className="font-bold text-slate-900 text-sm">₹{p.handlingFee}</span>
                </div>
              </div>
              {p.promoDiscount > 0 && (
                <p className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg">
                  Extra ₹{p.promoDiscount} off above ₹{p.promoThreshold}
                </p>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Feature Highlights */}
      <section className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
          <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
            <TrendingDown className="w-5 h-5" />
          </div>
          <h3 className="font-bold text-slate-900 text-sm">Single vs. Split Proof</h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            Compares the cheapest single-platform cart against the optimal multi-platform split so you only split when savings beat extra fees.
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
          <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
            <Layers className="w-5 h-5" />
          </div>
          <h3 className="font-bold text-slate-900 text-sm">Smart MOV Fillers</h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            Detects Minimum Order Value shortfalls and recommends useful everyday staples with exact net-cost math before you add anything.
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
          <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <h3 className="font-bold text-slate-900 text-sm">2-Level Alternatives</h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            Flags unavailable items and surfaces Exact 1:1 alternatives first, followed by Similar category substitutes.
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
          <div className="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <h3 className="font-bold text-slate-900 text-sm">Explicit User Approval</h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            Nothing is added or swapped silently. Every MOV suggestion or out-of-stock replacement waits for your click to approve.
          </p>
        </div>
      </section>

      {/* Popular Staples */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-extrabold text-slate-900">Popular Everyday Staples</h2>
            <p className="text-sm text-slate-500">
              Quick-add staples to your unified cart or compare across 4 stores
            </p>
          </div>
          <Link
            to="/catalogue"
            className="text-sm font-bold text-emerald-700 hover:text-emerald-800 inline-flex items-center gap-1"
          >
            View all products <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {popular.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      </section>
    </div>
  );
}
