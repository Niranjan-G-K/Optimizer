import { Link } from 'react-router-dom';
import { X, Minus, Plus, Trash2, Sparkles, ShoppingBag, ArrowRight } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { ProductImage } from './ProductImage';

export function CartDrawer() {
  const { cart, drawerOpen, setDrawerOpen, updateQty, removeItem, clearCart } = useCart();

  if (!drawerOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs"
        onClick={() => setDrawerOpen(false)}
      />

      <aside className="relative z-10 w-full max-w-md bg-white h-full shadow-2xl flex flex-col">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-emerald-600" />
            <div>
              <h2 className="font-bold text-slate-900 text-base">Unified SmartCart</h2>
              <p className="text-xs text-slate-500">
                {cart?.totalItems ?? 0} units across {cart?.uniqueProducts ?? 0} products
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {cart && cart.items.length > 0 && (
              <button
                onClick={clearCart}
                className="text-xs font-semibold text-rose-600 hover:bg-rose-50 px-2.5 py-1.5 rounded-lg cursor-pointer"
              >
                Clear
              </button>
            )}
            <button
              onClick={() => setDrawerOpen(false)}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              aria-label="Close cart drawer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {!cart || cart.items.length === 0 ? (
            <div className="text-center py-16 px-4">
              <div className="text-5xl mb-3">🛒</div>
              <h3 className="font-bold text-slate-800 text-base">Your SmartCart is empty</h3>
              <p className="text-sm text-slate-500 mt-1">
                Add groceries from the catalogue and let OR-Tools find the cheapest platform split.
              </p>
              <Link
                to="/catalogue"
                onClick={() => setDrawerOpen(false)}
                className="inline-flex items-center gap-1.5 mt-5 px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700"
              >
                Browse Catalogue
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          ) : (
            cart.items.map((item) => {
              const inStock = item.product.listings.filter((l) => l.inStock);
              const minP = inStock.length
                ? Math.min(...inStock.map((l) => l.price))
                : item.product.listings[0]?.price ?? 0;

              return (
                <div
                  key={item.id}
                  className="p-3 rounded-xl border border-slate-200 bg-slate-50/60 flex items-center gap-3"
                >
                  <div className="shrink-0">
                    <ProductImage
                      name={item.product.name}
                      category={item.product.category}
                      brand={item.product.brand}
                      emoji={item.product.imageEmoji}
                      size="sm"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-slate-900 truncate">{item.product.name}</p>
                    <p className="text-xs text-slate-500">
                      {item.product.unit} • Best ₹{minP}/unit
                    </p>
                    {inStock.length === 0 && (
                      <span className="inline-block mt-1 text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-100 text-rose-700">
                        Out of stock everywhere — alternatives ready
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex items-center rounded-lg bg-white border border-slate-200 overflow-hidden">
                      <button
                        onClick={() => updateQty(item.productId, item.quantity - 1)}
                        className="p-1.5 hover:bg-slate-100 text-slate-700 cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="px-2 text-xs font-bold text-slate-900">
                        {item.quantity}
                      </span>
                      <button
                        onClick={() => updateQty(item.productId, item.quantity + 1)}
                        className="p-1.5 hover:bg-slate-100 text-slate-700 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <button
                      onClick={() => removeItem(item.productId)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                      aria-label="Remove item"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="p-4 border-t border-slate-200 bg-slate-50 space-y-3">
          <div className="flex items-center justify-between text-sm">
            <span className="text-slate-600 font-medium">Estimated item floor (pre-fees)</span>
            <span className="font-extrabold text-slate-900 text-base">
              ₹{Math.round(cart?.estimatedMinSubtotal ?? 0)}
            </span>
          </div>
          <Link
            to="/optimizer"
            onClick={() => setDrawerOpen(false)}
            className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm transition-colors"
          >
            <Sparkles className="w-4 h-4" />
            Optimize Cart Across 4 Platforms
          </Link>
        </div>
      </aside>
    </div>
  );
}
