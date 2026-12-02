import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  Loader2,
  MapPin,
  Package,
  RefreshCw,
  ShoppingBag,
  Sparkles,
  Truck,
} from 'lucide-react';
import { api } from '../api/client';
import { PlatformBadge } from '../components/PlatformBadge';
import { useCart } from '../context/CartContext';
import type { AutoReorderCadence, OrderStatus, UnifiedOrder } from '../types';

const STATUS_STEPS: Array<{ key: OrderStatus; label: string }> = [
  { key: 'PLACED', label: 'Order Placed' },
  { key: 'PACKING', label: 'Stores Packing' },
  { key: 'OUT_FOR_DELIVERY', label: 'Out for Delivery' },
  { key: 'DELIVERED', label: 'Delivered' },
];

const CADENCE_LABELS: Record<AutoReorderCadence, string> = {
  NONE: 'One-time order',
  WEEKLY: 'Every week',
  BIWEEKLY: 'Every 2 weeks',
  MONTHLY: 'Every month',
};

const PAYMENT_LABELS: Record<string, string> = {
  UPI_DEMO: 'UPI (Demo)',
  CARD_DEMO: 'Card (Demo)',
  COD_DEMO: 'Pay on Delivery (Demo)',
};

export function OrdersPage() {
  const { refreshCart } = useCart();
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as { newOrderId?: string } | null;

  const [orders, setOrders] = useState<UnifiedOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getOrders();
      setOrders(res.orders);
    } catch (err) {
      setFeedback({ type: 'err', text: (err as Error).message });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  const handleAdvanceStatus = async (orderId: string) => {
    setBusyId(orderId);
    setFeedback(null);
    try {
      const res = await api.advanceOrderStatus(orderId);
      setOrders((prev) => prev.map((o) => (o.id === orderId ? res.order : o)));
      setFeedback({
        type: 'ok',
        text: `Updated ${res.order.orderNumber} to "${res.order.status.replace(/_/g, ' ')}".`,
      });
    } catch (err) {
      setFeedback({ type: 'err', text: (err as Error).message });
    } finally {
      setBusyId(null);
    }
  };

  const handleCadenceChange = async (orderId: string, cadence: AutoReorderCadence) => {
    setBusyId(orderId);
    setFeedback(null);
    try {
      const res = await api.updateAutoReorder(orderId, cadence);
      setOrders((prev) => prev.map((o) => (o.id === orderId ? res.order : o)));
      setFeedback({
        type: 'ok',
        text:
          cadence === 'NONE'
            ? `Paused recurring auto-reorder for ${res.order.orderNumber}.`
            : `Scheduled ${res.order.orderNumber} for ${CADENCE_LABELS[cadence].toLowerCase()}.`,
      });
    } catch (err) {
      setFeedback({ type: 'err', text: (err as Error).message });
    } finally {
      setBusyId(null);
    }
  };

  const handleReorder = async (orderId: string, autoPlace: boolean) => {
    setBusyId(orderId);
    setFeedback(null);
    try {
      const res = await api.reorderOrder(orderId, autoPlace);
      await refreshCart();
      if (res.mode === 'auto_placed' && res.order) {
        setOrders((prev) => [res.order!, ...prev]);
        setFeedback({ type: 'ok', text: res.message });
      } else {
        setFeedback({ type: 'ok', text: res.message });
        navigate('/optimizer');
      }
    } catch (err) {
      setFeedback({ type: 'err', text: (err as Error).message });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6 pb-16">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full mb-2">
            <Package className="w-3.5 h-3.5" />
            Simulated In-App Unified Orders
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            My Unified Orders & Auto-Reorder
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Track combined multi-store orders placed inside SmartCart and trigger 1-click reorders at the best current prices.
          </p>
        </div>

        <Link
          to="/optimizer"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold shrink-0"
        >
          <Sparkles className="w-4 h-4" />
          Optimize New Cart
        </Link>
      </div>

      {feedback && (
        <div
          className={`px-4 py-3 rounded-2xl border text-xs font-semibold flex items-center justify-between gap-3 ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="underline cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-16 text-center space-y-3">
          <Loader2 className="w-8 h-8 animate-spin text-emerald-600 mx-auto" />
          <p className="text-sm font-semibold text-slate-600">Loading your unified orders...</p>
        </div>
      ) : orders.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center space-y-4">
          <div className="text-5xl">📦</div>
          <h2 className="text-xl font-extrabold text-slate-900">No unified orders yet</h2>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            Optimize your grocery cart and use One-Click Unified Checkout to place all split store orders together right here in SmartCart.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link
              to="/optimizer"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold"
            >
              Go to Optimize Cart
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/catalogue"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-bold"
            >
              Browse Catalogue
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {orders.map((order) => {
            const stepIndex = STATUS_STEPS.findIndex((s) => s.key === order.status);
            const isHighlighted = state?.newOrderId === order.id;
            const isBusy = busyId === order.id;

            return (
              <div
                key={order.id}
                className={`bg-white rounded-3xl border p-5 sm:p-6 shadow-xs space-y-5 ${
                  isHighlighted ? 'border-emerald-400 ring-2 ring-emerald-200' : 'border-slate-200'
                }`}
              >
                {/* Header Row */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-100">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-extrabold text-slate-900">
                        {order.orderNumber}
                      </span>
                      <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                        {order.platformsUsed} Store{order.platformsUsed > 1 ? 's' : ''} Combined
                      </span>
                      <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700">
                        {PAYMENT_LABELS[order.paymentMethod] || order.paymentMethod}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>
                        {order.deliveryName} ({order.deliveryPhone}) • {order.deliveryAddress}
                      </span>
                    </p>
                  </div>

                  <div className="flex items-center gap-4 shrink-0">
                    <div className="text-right">
                      <span className="text-[11px] text-slate-500 block">
                        Placed {new Date(order.createdAt).toLocaleDateString()}
                      </span>
                      <span className="text-xl font-extrabold text-emerald-700">
                        ₹{order.totalAmount.toFixed(0)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Delivery Stepper */}
                <div className="bg-slate-50 rounded-2xl border border-slate-200 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
                      <Truck className="w-4 h-4 text-emerald-600" />
                      Simulated Unified Delivery Status
                    </span>
                    {order.status !== 'DELIVERED' && order.status !== 'CANCELLED' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleAdvanceStatus(order.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                      >
                        {isBusy ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <RefreshCw className="w-3.5 h-3.5" />
                        )}
                        Simulate Next Step
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {STATUS_STEPS.map((st, idx) => {
                      const reached = stepIndex >= idx;
                      return (
                        <div
                          key={st.key}
                          className={`rounded-xl px-3 py-2 border text-xs font-bold flex items-center gap-2 ${
                            reached
                              ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                              : 'bg-white border-slate-200 text-slate-400'
                          }`}
                        >
                          <CheckCircle2
                            className={`w-4 h-4 shrink-0 ${
                              reached ? 'text-emerald-600' : 'text-slate-300'
                            }`}
                          />
                          <span>{st.label}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Per-Store Sub-Orders */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {order.subOrders.map((sub) => (
                    <div
                      key={sub.id}
                      className="rounded-2xl border border-slate-200 p-4 space-y-2.5 bg-white"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <PlatformBadge slug={sub.platformSlug} label={sub.platformName} size="sm" />
                        <div className="flex items-center gap-2 text-xs">
                          <span className="inline-flex items-center gap-1 text-slate-500 font-semibold">
                            <Clock className="w-3.5 h-3.5 text-emerald-600" />
                            {sub.etaMinutes}m
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-bold text-[11px]">
                            {sub.status}
                          </span>
                        </div>
                      </div>

                      <div className="divide-y divide-slate-100">
                        {(sub.items || []).map((item) => (
                          <div
                            key={`${sub.id}-${item.productId}`}
                            className="py-1.5 flex items-center justify-between gap-2 text-xs"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span>{item.imageEmoji}</span>
                              <span className="font-semibold text-slate-800 truncate">
                                {item.name}
                              </span>
                              <span className="text-slate-400 shrink-0">× {item.quantity}</span>
                            </div>
                            <span className="font-bold text-slate-900 shrink-0">
                              ₹{item.lineTotal.toFixed(0)}
                            </span>
                          </div>
                        ))}
                      </div>

                      <div className="pt-2 border-t border-slate-100 flex justify-between text-xs font-extrabold text-slate-900">
                        <span>Store Total (incl. fees/discounts)</span>
                        <span>₹{sub.platformTotal.toFixed(0)}</span>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Recurring Schedule & One-Click Auto-Reorder Footer */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-100">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <CalendarClock className="w-4 h-4 text-emerald-600" />
                    <span className="font-bold text-slate-700">Auto-Reorder Schedule:</span>
                    <select
                      aria-label={`Auto-reorder schedule for ${order.orderNumber}`}
                      disabled={isBusy}
                      value={order.autoReorderCadence}
                      onChange={(e) =>
                        handleCadenceChange(order.id, e.target.value as AutoReorderCadence)
                      }
                      className="px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-800"
                    >
                      <option value="NONE">One-time only</option>
                      <option value="WEEKLY">Every Week</option>
                      <option value="BIWEEKLY">Every 2 Weeks</option>
                      <option value="MONTHLY">Every Month</option>
                    </select>
                    {order.nextAutoOrderAt && order.autoReorderCadence !== 'NONE' && (
                      <span className="text-[11px] text-emerald-700 font-semibold">
                        Next: {new Date(order.nextAutoOrderAt).toLocaleDateString()}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleReorder(order.id, false)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
                    >
                      <ShoppingBag className="w-3.5 h-3.5" />
                      Load to Cart
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleReorder(order.id, true)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Auto-Reorder Now
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
