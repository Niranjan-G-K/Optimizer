import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, getAuthToken, setAuthToken, type AuthUser } from '../api/client';
import type { Cart, Platform } from '../types';

interface ToastMessage {
  id: number;
  text: string;
  tone?: 'success' | 'info' | 'warning';
}

interface CartContextValue {
  cart: Cart | null;
  platforms: Platform[];
  user: AuthUser | null;
  loading: boolean;
  drawerOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
  refreshCart: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  addItem: (productId: string, quantity?: number, label?: string) => Promise<void>;
  bulkAddItems: (items: Array<{ productId: string; quantity: number }>) => Promise<void>;
  updateQty: (productId: string, quantity: number) => Promise<void>;
  removeItem: (productId: string) => Promise<void>;
  replaceItem: (
    oldProductId: string,
    newProductId: string,
    label?: string,
    quantity?: number,
  ) => Promise<void>;
  clearCart: () => Promise<void>;
  getQty: (productId: string) => number;
  toasts: ToastMessage[];
  pushToast: (text: string, tone?: 'success' | 'info' | 'warning') => void;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [cart, setCart] = useState<Cart | null>(null);
  const [platforms, setPlatforms] = useState<Platform[]>([]);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback(
    (text: string, tone: 'success' | 'info' | 'warning' = 'success') => {
      const id = Date.now() + Math.random();
      setToasts((prev) => [...prev.slice(-2), { id, text, tone }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3200);
    },
    [],
  );

  const refreshCart = useCallback(async () => {
    try {
      const data = await api.getCart();
      setCart(data);
    } catch (err) {
      console.error('Failed to load cart', err);
    }
  }, []);

  useEffect(() => {
    const token = getAuthToken();
    Promise.all([
      api.getCart(),
      api.getPlatforms(),
      token ? api.getMe().catch(() => null) : Promise.resolve(null),
    ])
      .then(([cartData, platData, meData]) => {
        setCart(cartData);
        setPlatforms(platData.platforms);
        if (meData?.user) setUser(meData.user);
        else if (token) setAuthToken(null);
      })
      .catch((err) => console.error('Initial load error:', err))
      .finally(() => setLoading(false));
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await api.login(email, password);
      setAuthToken(res.token);
      setUser(res.user);
      await refreshCart();
      pushToast(`Signed in as ${res.user.name}`);
    },
    [pushToast, refreshCart],
  );

  const register = useCallback(
    async (name: string, email: string, password: string) => {
      const res = await api.register(name, email, password);
      setAuthToken(res.token);
      setUser(res.user);
      await refreshCart();
      pushToast(`Welcome to SmartCart, ${res.user.name}!`);
    },
    [pushToast, refreshCart],
  );

  const logout = useCallback(async () => {
    setAuthToken(null);
    setUser(null);
    await refreshCart();
    pushToast('Signed out (using guest demo cart)', 'info');
  }, [pushToast, refreshCart]);

  const addItem = useCallback(
    async (productId: string, quantity = 1, label?: string) => {
      const updated = await api.addToCart(productId, quantity);
      setCart(updated);
      pushToast(label ? `Added ${label} to SmartCart` : 'Added item to SmartCart');
    },
    [pushToast],
  );

  const bulkAddItems = useCallback(
    async (items: Array<{ productId: string; quantity: number }>) => {
      const updated = await api.bulkAddToCart(items);
      setCart(updated);
      const totalAdded = items.reduce((s, i) => s + i.quantity, 0);
      pushToast(`Added ${totalAdded} AI-matched units to SmartCart`);
    },
    [pushToast],
  );

  const updateQty = useCallback(async (productId: string, quantity: number) => {
    const updated = await api.updateCartQty(productId, quantity);
    setCart(updated);
  }, []);

  const removeItem = useCallback(
    async (productId: string) => {
      const updated = await api.removeFromCart(productId);
      setCart(updated);
      pushToast('Removed item from cart', 'info');
    },
    [pushToast],
  );

  const replaceItem = useCallback(
    async (oldProductId: string, newProductId: string, label?: string, quantity?: number) => {
      const updated = await api.replaceCartItem(oldProductId, newProductId, quantity);
      setCart(updated);
      pushToast(label ? `Approved replacement: ${label}` : 'Product replaced in cart');
    },
    [pushToast],
  );

  const clearCart = useCallback(async () => {
    const updated = await api.clearCart();
    setCart(updated);
    pushToast('Cart cleared', 'info');
  }, [pushToast]);

  const getQty = useCallback(
    (productId: string) => {
      return cart?.items.find((i) => i.productId === productId)?.quantity ?? 0;
    },
    [cart],
  );

  return (
    <CartContext.Provider
      value={{
        cart,
        platforms,
        user,
        loading,
        drawerOpen,
        setDrawerOpen,
        refreshCart,
        login,
        register,
        logout,
        addItem,
        bulkAddItems,
        updateQty,
        removeItem,
        replaceItem,
        clearCart,
        getQty,
        toasts,
        pushToast,
      }}
    >
      {children}
      {/* Toast stack */}
      <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`px-4 py-2.5 rounded-xl shadow-lg text-sm font-medium text-white transition-all ${
              t.tone === 'warning'
                ? 'bg-amber-600'
                : t.tone === 'info'
                  ? 'bg-slate-800'
                  : 'bg-emerald-700'
            }`}
          >
            {t.text}
          </div>
        ))}
      </div>
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
}
