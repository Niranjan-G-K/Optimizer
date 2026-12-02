import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CalendarClock,
  CheckCircle2,
  CreditCard,
  Loader2,
  MapPin,
  PackageCheck,
  ShieldCheck,
  Smartphone,
  Wallet,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import { useCart } from '../context/CartContext';
import type {
  AutoReorderCadence,
  OptimizationResponse,
  PaymentMethod,
  StrategyMode,
  UnifiedOrder,
} from '../types';
import { PlatformBadge } from './PlatformBadge';

interface UnifiedCheckoutModalProps {
  open: boolean;
  onClose: () => void;
  optimization: OptimizationResponse;
  strategyMode: StrategyMode;
  onOrderPlaced: (order: UnifiedOrder) => void;
}

const DELIVERY_PROFILE_KEY = 'smartcart_delivery_profile';

export function UnifiedCheckoutModal({
  open,
  onClose,
  optimization,
  strategyMode,
  onOrderPlaced,
}: UnifiedCheckoutModalProps) {
  const { user, refreshCart } = useCart();

  const [deliveryName, setDeliveryName] = useState('');
  const [deliveryPhone, setDeliveryPhone] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI_DEMO');
  const [autoReorderCadence, setAutoReorderCadence] = useState<AutoReorderCadence>('NONE');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    try {
      const saved = localStorage.getItem(DELIVERY_PROFILE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as {
          deliveryName?: string;
          deliveryPhone?: string;
          deliveryAddress?: string;
        };
        if (parsed.deliveryName) setDeliveryName(parsed.deliveryName);
        if (parsed.deliveryPhone) setDeliveryPhone(parsed.deliveryPhone);
        if (parsed.deliveryAddress) setDeliveryAddress(parsed.deliveryAddress);
      }
    } catch {
      // ignore malformed saved profile
    }
    if (!deliveryName && user?.name) {
      setDeliveryName(user.name);
    }
    setError(null);
  }, [open, user?.name]);

  if (!open || typeof document === 'undefined') return null;

  const multi = optimization.multi_platform;
  if (!multi) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      localStorage.setItem(
        DELIVERY_PROFILE_KEY,
        JSON.stringify({ deliveryName, deliveryPhone, deliveryAddress }),
      );

      const res = await api.checkoutOrder({
        strategyMode,
        deliveryName,
        deliveryPhone,
        deliveryAddress,
        paymentMethod,
        autoReorderCadence,
        clearCart: true,
      });

      await refreshCart();
      onOrderPlaced(res.order);
    } catch (err) {
      setError((err as Error).message || 'Unable to place unified order.');
    } finally {
      setSubmitting(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-4">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 bg-slate-50 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center">
              <PackageCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-slate-900">
                One-Click Unified Checkout
              </h3>
              <p className="text-xs text-slate-500">
                Places all {multi.platforms_used} store sub-order{multi.platforms_used > 1 ? 's' : ''} together inside SmartCart
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200 cursor-pointer"
            aria-label="Close checkout"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Split Summary */}
          <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200 p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-emerald-900">
                Auto-Split Order Summary
              </span>
              <span className="text-base font-extrabold text-emerald-700">
                ₹{multi.total_cost.toFixed(0)}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {multi.allocations.map((alloc) => (
                <div
                  key={alloc.platform_slug}
                  className="inline-flex items-center gap-2 bg-white border border-emerald-200 rounded-xl px-2.5 py-1.5 text-xs"
                >
                  <PlatformBadge slug={alloc.platform_slug} label={alloc.platform_name} size="sm" />
                  <span className="font-bold text-slate-800">
                    {alloc.items.reduce((s, i) => s + i.quantity, 0)} items • ₹{alloc.platform_total.toFixed(0)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {error && (
            <div className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5">
              {error}
            </div>
          )}

          {/* Delivery Details */}
          <div className="space-y-3">
            <label className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-emerald-600" />
              Delivery Details
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <span className="block text-[11px] font-semibold text-slate-600 mb-1">Full Name</span>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={deliveryName}
                  onChange={(e) => setDeliveryName(e.target.value)}
                  placeholder="Aarav Sharma"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <span className="block text-[11px] font-semibold text-slate-600 mb-1">Phone Number</span>
                <input
                  type="tel"
                  required
                  minLength={8}
                  value={deliveryPhone}
                  onChange={(e) => setDeliveryPhone(e.target.value)}
                  placeholder="9876543210"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>
            <div>
              <span className="block text-[11px] font-semibold text-slate-600 mb-1">Delivery Address</span>
              <textarea
                required
                minLength={5}
                rows={2}
                value={deliveryAddress}
                onChange={(e) => setDeliveryAddress(e.target.value)}
                placeholder="Flat 402, Green Park Residency, Indiranagar, Bengaluru 560038"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          {/* Payment Method (Simulated) */}
          <div className="space-y-2">
            <span className="text-xs font-extrabold text-slate-800 block">
              Payment Method (Demo Simulation)
            </span>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'UPI_DEMO', label: 'UPI Pay', icon: Smartphone },
                  { id: 'CARD_DEMO', label: 'Card', icon: CreditCard },
                  { id: 'COD_DEMO', label: 'Cash / Pay Later', icon: Wallet },
                ] as const
              ).map(({ id, label, icon: Icon }) => {
                const active = paymentMethod === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setPaymentMethod(id)}
                    className={`flex flex-col items-center gap-1 py-2.5 px-2 rounded-xl border text-xs font-bold cursor-pointer transition-all ${
                      active
                        ? 'border-emerald-500 bg-emerald-50 text-emerald-800'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Recurring Auto-Reorder */}
          <div className="space-y-2">
            <label className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
              <CalendarClock className="w-3.5 h-3.5 text-emerald-600" />
              Repeat Automatically
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(
                [
                  { id: 'NONE', label: 'One-time' },
                  { id: 'WEEKLY', label: 'Every Week' },
                  { id: 'BIWEEKLY', label: 'Every 2 Weeks' },
                  { id: 'MONTHLY', label: 'Monthly' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setAutoReorderCadence(opt.id)}
                  className={`py-2 px-2.5 rounded-xl border text-xs font-bold cursor-pointer transition-all ${
                    autoReorderCadence === opt.id
                      ? 'border-emerald-500 bg-emerald-50 text-emerald-800'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <p className="text-[11px] text-slate-500 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <span>
              Simulated in-app checkout: stores your unified split order in SmartCart so you can track and reorder without checking out separately on each platform. No real payment is charged.
            </span>
          </p>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-extrabold flex items-center justify-center gap-2 shadow-sm cursor-pointer"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Placing Unified Order...
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4" />
                Auto-Order All Stores (₹{multi.total_cost.toFixed(0)})
              </>
            )}
          </button>
        </form>
      </div>
    </div>,
    document.body,
  );
}
