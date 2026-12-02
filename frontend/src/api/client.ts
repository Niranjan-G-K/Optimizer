import type {
  AutoReorderCadence,
  Cart,
  CopilotPlanResponse,
  OptimizationResponse,
  PaymentMethod,
  Platform,
  Product,
  StrategyMode,
  SubstitutionResponse,
  UnifiedOrder,
} from '../types';

const SESSION_KEY = 'smartcart_session_id';
const TOKEN_KEY = 'smartcart_jwt_token';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
}

export function getAuthToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setAuthToken(token: string | null) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export function getSessionId(): string {
  let id = localStorage.getItem(SESSION_KEY);
  if (!id) {
    id = 'default-cart';
    localStorage.setItem(SESSION_KEY, id);
  }
  return id;
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getAuthToken();
  const res = await fetch(path, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      'x-session-id': getSessionId(),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(body.error || `Request failed (${res.status})`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  register: (name: string, email: string, password: string) =>
    apiFetch<{ token: string; user: AuthUser }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
    }),

  login: (email: string, password: string) =>
    apiFetch<{ token: string; user: AuthUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  getMe: () => apiFetch<{ user: AuthUser }>('/api/auth/me'),

  getPlatforms: () =>
    apiFetch<{ isSampleData: boolean; notice: string; platforms: Platform[] }>('/api/platforms'),

  getProducts: (params?: {
    search?: string;
    category?: string;
    brand?: string;
    inStockOnly?: boolean;
    sort?: string;
  }) => {
    const qs = new URLSearchParams();
    if (params?.search) qs.set('search', params.search);
    if (params?.category) qs.set('category', params.category);
    if (params?.brand) qs.set('brand', params.brand);
    if (params?.inStockOnly) qs.set('inStockOnly', 'true');
    if (params?.sort) qs.set('sort', params.sort);
    const query = qs.toString();
    return apiFetch<{
      isSampleData: boolean;
      total: number;
      facets: { categories: string[]; brands: string[] };
      products: Product[];
    }>(`/api/products${query ? `?${query}` : ''}`);
  },

  getProduct: (idOrSlug: string) =>
    apiFetch<{ isSampleData: boolean; product: Product }>(`/api/products/${idOrSlug}`),

  getCart: () => apiFetch<Cart>('/api/cart'),

  addToCart: (productId: string, quantity = 1) =>
    apiFetch<Cart>('/api/cart/items', {
      method: 'POST',
      body: JSON.stringify({ productId, quantity }),
    }),

  updateCartQty: (productId: string, quantity: number) =>
    apiFetch<Cart>(`/api/cart/items/${productId}`, {
      method: 'PATCH',
      body: JSON.stringify({ quantity }),
    }),

  removeFromCart: (productId: string) =>
    apiFetch<Cart>(`/api/cart/items/${productId}`, {
      method: 'DELETE',
    }),

  replaceCartItem: (oldProductId: string, newProductId: string, quantity?: number) =>
    apiFetch<Cart>('/api/cart/replace', {
      method: 'POST',
      body: JSON.stringify({ oldProductId, newProductId, quantity }),
    }),

  clearCart: () =>
    apiFetch<Cart>('/api/cart', {
      method: 'DELETE',
    }),

  optimizeCart: (mode: StrategyMode = 'cheapest') =>
    apiFetch<OptimizationResponse>('/api/optimize', {
      method: 'POST',
      body: JSON.stringify({ sessionId: getSessionId(), mode }),
    }),

  getSubstitutions: () =>
    apiFetch<SubstitutionResponse>('/api/substitutions', {
      method: 'POST',
      body: JSON.stringify({ sessionId: getSessionId() }),
    }),

  planCopilotCart: (prompt: string, budget?: number) =>
    apiFetch<CopilotPlanResponse>('/api/copilot/plan', {
      method: 'POST',
      body: JSON.stringify({ prompt, ...(budget ? { budget } : {}) }),
    }),

  bulkAddToCart: (items: Array<{ productId: string; quantity: number }>) =>
    apiFetch<Cart>('/api/cart/bulk-add', {
      method: 'POST',
      body: JSON.stringify({ items }),
    }),

  getOrders: () =>
    apiFetch<{ isSampleOrder: boolean; orders: UnifiedOrder[] }>('/api/orders'),

  checkoutOrder: (payload: {
    strategyMode: StrategyMode;
    deliveryName: string;
    deliveryPhone: string;
    deliveryAddress: string;
    paymentMethod: PaymentMethod;
    autoReorderCadence: AutoReorderCadence;
    clearCart?: boolean;
  }) =>
    apiFetch<{ isSampleOrder: boolean; message: string; order: UnifiedOrder }>(
      '/api/orders/checkout',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    ),

  advanceOrderStatus: (orderId: string) =>
    apiFetch<{ isSampleOrder: boolean; order: UnifiedOrder }>(`/api/orders/${orderId}/advance`, {
      method: 'POST',
    }),

  updateAutoReorder: (orderId: string, autoReorderCadence: AutoReorderCadence) =>
    apiFetch<{ isSampleOrder: boolean; order: UnifiedOrder }>(
      `/api/orders/${orderId}/auto-reorder`,
      {
        method: 'PATCH',
        body: JSON.stringify({ autoReorderCadence }),
      },
    ),

  reorderOrder: (orderId: string, autoPlace = true) =>
    apiFetch<{
      mode: 'loaded_to_cart' | 'needs_review' | 'auto_placed';
      message: string;
      order?: UnifiedOrder;
    }>(`/api/orders/${orderId}/reorder`, {
      method: 'POST',
      body: JSON.stringify({ autoPlace }),
    }),
};
