import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import {
  ShoppingCart,
  Sparkles,
  Store,
  GitCompareArrows,
  Home,
  Database,
  User as UserIcon,
  LogOut,
  Wand2,
  Package,
} from 'lucide-react';
import { useCart } from '../context/CartContext';
import { AuthModal } from './AuthModal';
import { AiCopilotModal } from './AiCopilotModal';

export function Navbar() {
  const { cart, user, logout, setDrawerOpen } = useCart();
  const [authOpen, setAuthOpen] = useState(false);
  const [copilotOpen, setCopilotOpen] = useState(false);

  const navClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-semibold transition-all ${
      isActive
        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`;

  return (
    <>
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-md">
      {/* Subtle Sample Data Notice */}
      <div className="bg-slate-900 text-slate-200 text-xs py-1.5 px-4">
        <div className="max-w-7xl mx-auto flex items-center justify-center gap-2 text-center">
          <Database className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span>
            <strong className="text-amber-300">Sample Data:</strong>{' '}
            Prices, stock & fees across Blinkit, Zepto, Swiggy Instamart & BigBasket are sample figures for demonstration.
          </span>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-2.5 group">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-600 to-green-500 text-white flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <span className="text-xl font-extrabold tracking-tight text-slate-900">
              Smart<span className="text-emerald-600">Cart</span>
            </span>
            <p className="text-[11px] font-medium text-slate-500 -mt-1 hidden sm:block">
              Grocery Price Optimizer
            </p>
          </div>
        </Link>

        <nav className="hidden md:flex items-center gap-1.5">
          <NavLink to="/" end className={navClass}>
            <Home className="w-4 h-4" />
            Home
          </NavLink>
          <NavLink to="/catalogue" className={navClass}>
            <Store className="w-4 h-4" />
            Catalogue
          </NavLink>
          <NavLink to="/compare" className={navClass}>
            <GitCompareArrows className="w-4 h-4" />
            Compare Prices
          </NavLink>
          <NavLink to="/optimizer" className={navClass}>
            <Sparkles className="w-4 h-4" />
            Optimize Cart
          </NavLink>
          <NavLink to="/orders" className={navClass}>
            <Package className="w-4 h-4" />
            Orders
          </NavLink>
        </nav>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setCopilotOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 border border-amber-300 text-amber-950 text-xs font-extrabold cursor-pointer"
          >
            <Wand2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">AI Copilot</span>
          </button>
          {user ? (
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-800">
              <UserIcon className="w-3.5 h-3.5 text-emerald-600" />
              <span className="max-w-[110px] truncate">{user.name}</span>
              <button
                onClick={logout}
                className="p-1 rounded-md text-slate-500 hover:text-rose-600 hover:bg-white cursor-pointer"
                title="Sign out"
                aria-label="Sign out"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              onClick={() => setAuthOpen(true)}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer"
            >
              <UserIcon className="w-3.5 h-3.5 text-emerald-600" />
              Sign In
            </button>
          )}
          <button
            onClick={() => setDrawerOpen(true)}
            className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm shadow-sm transition-colors cursor-pointer"
          >
            <ShoppingCart className="w-4 h-4" />
            <span>{cart?.totalItems ?? 0} items</span>
            {cart && cart.estimatedMinSubtotal > 0 && (
              <span className="pl-2 border-l border-emerald-400/50 text-emerald-100">
                ~₹{Math.round(cart.estimatedMinSubtotal)}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Mobile Nav */}
      <div className="md:hidden border-t border-slate-100 px-3 py-2 flex items-center justify-around bg-white">
        <NavLink to="/" end className={navClass}>
          <Home className="w-4 h-4" />
          <span className="text-xs">Home</span>
        </NavLink>
        <NavLink to="/catalogue" className={navClass}>
          <Store className="w-4 h-4" />
          <span className="text-xs">Catalogue</span>
        </NavLink>
        <NavLink to="/compare" className={navClass}>
          <GitCompareArrows className="w-4 h-4" />
          <span className="text-xs">Compare</span>
        </NavLink>
        <NavLink to="/optimizer" className={navClass}>
          <Sparkles className="w-4 h-4" />
          <span className="text-xs">Optimize</span>
        </NavLink>
        <NavLink to="/orders" className={navClass}>
          <Package className="w-4 h-4" />
          <span className="text-xs">Orders</span>
        </NavLink>
      </div>
    </header>
    <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />
    <AiCopilotModal open={copilotOpen} onClose={() => setCopilotOpen(false)} />
    </>
  );
}
