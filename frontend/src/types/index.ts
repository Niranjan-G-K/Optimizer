export interface Platform {
  id: string;
  slug: 'blinkit' | 'zepto' | 'instamart' | 'bigbasket' | string;
  name: string;
  tagline: string;
  brandColor: string;
  accentColor: string;
  deliveryFee: number;
  freeDeliveryThreshold: number;
  handlingFee: number;
  minOrderValue: number;
  promoThreshold: number;
  promoDiscount: number;
  etaMinutes: number;
  isSampleData: boolean;
}

export interface PlatformListing {
  id: string;
  productId: string;
  platformId: string;
  price: number;
  mrp: number;
  discountPercent: number;
  inStock: boolean;
  stockQty: number;
  sourceLabel: string;
  platform: Platform;
}

export interface ProductAlternativeItem {
  id: string;
  productId: string;
  alternativeId: string;
  matchLevel: 'EXACT' | 'SIMILAR';
  reason: string;
  alternative: Product;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  brand: string;
  category: string;
  unit: string;
  description: string;
  imageEmoji: string;
  tags: string[];
  isPopular: boolean;
  isMovFiller: boolean;
  isSampleData: boolean;
  listings: PlatformListing[];
  alternatives?: ProductAlternativeItem[];
  minPrice?: number;
  maxPrice?: number;
  mrp?: number;
  priceSpread?: number;
  cheapestPlatform?: string | null;
  inStockCount?: number;
  isGloballyOutOfStock?: boolean;
}

export interface CartItem {
  id: string;
  cartId: string;
  productId: string;
  quantity: number;
  product: Product;
}

export interface Cart {
  id: string;
  sessionId: string;
  totalItems: number;
  uniqueProducts: number;
  estimatedMinSubtotal: number;
  items: CartItem[];
}

export interface AllocatedItem {
  product_id: string;
  slug: string;
  name: string;
  brand: string;
  unit: string;
  image_emoji: string;
  quantity: number;
  unit_price: number;
  mrp: number;
  line_total: number;
}

export interface PlatformAllocation {
  platform_slug: string;
  platform_name: string;
  brand_color: string;
  eta_minutes: number;
  items: AllocatedItem[];
  items_subtotal: number;
  mrp_total: number;
  item_discount?: number;
  handling_fee: number;
  delivery_fee: number;
  free_delivery_threshold: number;
  free_delivery_unlocked: boolean;
  free_delivery_shortfall: number;
  promo_discount: number;
  total_discount?: number;
  min_order_value: number;
  mov_met: boolean;
  mov_shortfall: number;
  platform_total: number;
}

export interface AlternativeSuggestion {
  product_id: string;
  slug: string;
  name: string;
  brand: string;
  category: string;
  unit: string;
  image_emoji: string;
  match_level: 'EXACT' | 'SIMILAR';
  reason: string;
  best_price: number | null;
  best_platform: string | null;
  available_platforms: string[];
  usefulness_score?: number;
  relevance_reason?: string;
  before_total?: number;
  after_breakdown?: {
    items_subtotal: number;
    total_fees: number;
    total_promo_discounts: number;
    final_payable: number;
    platforms_used: number;
    target_platforms: string[];
  };
  cheaper_than_switch?: boolean;
  diff_vs_switch?: number;
  requires_approval: boolean;
}

export interface MovShortfallAlert {
  platform_slug: string;
  platform_name: string;
  current_subtotal: number;
  min_order_value: number;
  shortfall: number;
  before_breakdown: {
    items_subtotal: number;
    handling_fee: number;
    delivery_fee: number;
    promo_discount: number;
    total_cost: number;
  };
  suitable_addons_found: boolean;
  no_suitable_addon_reason: string | null;
  recommended_action: 'ADD_ON' | 'SWITCH_PLATFORM' | 'NO_SUITABLE_ADDON';
  recommendation_summary: string;
  switch_option: {
    available: boolean;
    target_platforms: string[];
    items_subtotal: number;
    total_fees: number;
    total_discounts: number;
    final_payable: number | null;
  };
  best_addon_comparison: {
    product_id: string;
    name: string;
    unit: string;
    image_emoji: string;
    price: number;
    relevance_reason: string;
    usefulness_score: number;
    after_breakdown: {
      items_subtotal: number;
      total_fees: number;
      total_promo_discounts: number;
      final_payable: number;
      platforms_used: number;
      target_platforms: string[];
    };
    cheaper_than_switch: boolean;
    savings_vs_switch: number;
  } | null;
  suggestions: MovRecommendation[];
}

export interface MissingCartItem {
  product_id: string;
  slug: string;
  name: string;
  brand: string;
  category: string;
  unit: string;
  image_emoji: string;
  quantity: number;
  reason: string;
  exact_alternatives: AlternativeSuggestion[];
  similar_alternatives: AlternativeSuggestion[];
}

export interface MovRecommendation {
  product_id: string;
  slug: string;
  name: string;
  brand: string;
  category: string;
  unit: string;
  image_emoji: string;
  platform_slug: string;
  platform_name: string;
  price: number;
  mrp: number;
  purpose: 'MOV' | 'FREE_DELIVERY';
  shortfall_covered: number;
  unlocks_requirement: boolean;
  new_subtotal: number;
  new_total_cost: number;
  net_extra_cost: number;
  usefulness_score?: number;
  relevance_reason?: string;
  before_total?: number;
  after_breakdown?: {
    items_subtotal: number;
    total_fees: number;
    total_promo_discounts: number;
    final_payable: number;
    platforms_used: number;
    target_platforms: string[];
  };
  cheaper_than_switch?: boolean;
  diff_vs_switch?: number;
  requires_approval: boolean;
}

export interface MovShortfallAlert {
  platform_slug: string;
  platform_name: string;
  current_subtotal: number;
  min_order_value: number;
  shortfall: number;
  before_breakdown: {
    items_subtotal: number;
    handling_fee: number;
    delivery_fee: number;
    promo_discount: number;
    total_cost: number;
  };
  suitable_addons_found: boolean;
  no_suitable_addon_reason: string | null;
  recommended_action: 'ADD_ON' | 'SWITCH_PLATFORM' | 'NO_SUITABLE_ADDON';
  recommendation_summary: string;
  switch_option: {
    available: boolean;
    target_platforms: string[];
    items_subtotal: number;
    total_fees: number;
    total_discounts: number;
    final_payable: number | null;
  };
  best_addon_comparison: {
    product_id: string;
    name: string;
    unit: string;
    image_emoji: string;
    price: number;
    relevance_reason: string;
    usefulness_score: number;
    after_breakdown: {
      items_subtotal: number;
      total_fees: number;
      total_promo_discounts: number;
      final_payable: number;
      platforms_used: number;
      target_platforms: string[];
    };
    cheaper_than_switch: boolean;
    savings_vs_switch: number;
  } | null;
  suggestions: MovRecommendation[];
}

export interface SinglePlatformSummary {
  platform_slug: string;
  platform_name: string;
  brand_color: string;
  eta_minutes: number;
  is_complete: boolean;
  available_count: number;
  missing_count: number;
  items_subtotal: number;
  mrp_total: number;
  item_savings: number;
  handling_fee: number;
  delivery_fee: number;
  free_delivery_threshold: number;
  free_delivery_unlocked: boolean;
  promo_discount: number;
  min_order_value: number;
  mov_met: boolean;
  mov_shortfall: number;
  total_cost: number;
  missing_items: Array<{
    product_id: string;
    name: string;
    brand: string;
    unit: string;
    image_emoji: string;
    quantity: number;
    exact_alternatives: AlternativeSuggestion[];
    similar_alternatives: AlternativeSuggestion[];
  }>;
  mov_suggestions: MovRecommendation[];
}

export type StrategyMode = 'cheapest' | 'express' | 'eco';

export interface ParetoModeSummary {
  mode: StrategyMode;
  label: string;
  description: string;
  total_cost: number;
  platforms_used: number;
  max_eta_minutes: number;
  platform_names: string[];
  is_selected: boolean;
}

export interface OptimizationResponse {
  sessionId: string;
  isSampleData: boolean;
  itemCount: number;
  strategy_mode?: StrategyMode;
  status: 'EMPTY_CART' | 'OPTIMIZED' | 'MOV_NOT_MET' | 'PARTIAL_AVAILABILITY' | 'ALL_ITEMS_UNAVAILABLE';
  has_valid_plan?: boolean;
  no_valid_plan_reason?: string | null;
  multi_platform: {
    solver_status: string;
    solver_engine: string;
    strategy_mode?: StrategyMode;
    mov_enforced: boolean;
    platforms_used: number;
    max_eta_minutes?: number;
    items_subtotal: number;
    mrp_total: number;
    item_discounts?: number;
    total_fees: number;
    total_promo_discounts: number;
    total_discounts?: number;
    total_cost: number;
    allocations: PlatformAllocation[];
  } | null;
  pareto_modes?: ParetoModeSummary[];
  single_platform_comparison: SinglePlatformSummary[];
  comparison_summary: {
    best_single_platform_slug: string;
    best_single_platform_name: string;
    best_single_total: number;
    best_single_is_complete: boolean;
    best_single_mov_met: boolean;
    best_single_is_valid?: boolean;
    multi_platform_total: number;
    multi_platform_is_valid?: boolean;
    platforms_used: number;
    savings_vs_best_single: number;
    savings_vs_best_single_percent: number;
    savings_vs_mrp: number;
    recommendation_headline: string;
  } | null;
  missing_items: MissingCartItem[];
  mov_recommendations: MovRecommendation[];
  mov_intelligence?: {
    mov_satisfied: boolean;
    shortfall_alerts: MovShortfallAlert[];
  };
}

export interface SubstitutionCandidate {
  product_id: string;
  slug: string;
  name: string;
  brand: string;
  category: string;
  unit: string;
  image_emoji: string;
  tier:
    | 'CROSS_PLATFORM_EXACT'
    | 'SAME_BRAND_EQUIVALENT'
    | 'CROSS_BRAND_EQUIVALENT'
    | 'CATEGORY_SIMILAR';
  tier_rank: number;
  tier_label: string;
  match_score: number;
  semantic_similarity: number;
  attribute_score: number;
  suggested_quantity: number;
  best_price: number;
  effective_price?: number;
  price_difference: number;
  best_platform: string;
  best_platform_name: string;
  available_platforms: string[];
  reason: string;
  spec_warning: string | null;
  requires_approval: boolean;
  is_cross_platform_same_sku: boolean;
}

export interface UnavailableSubstitutionGroup {
  product_id: string;
  slug: string;
  name: string;
  brand: string;
  category: string;
  unit: string;
  image_emoji: string;
  reference_price: number;
  availability_status: 'GLOBALLY_UNAVAILABLE' | 'PARTIALLY_UNAVAILABLE' | 'IN_STOCK';
  out_of_stock_on: string[];
  in_stock_on: string[];
  embedding_model: string;
  alternatives: SubstitutionCandidate[];
  has_alternatives: boolean;
  no_alternatives_reason: string | null;
}

export interface SubstitutionResponse {
  sessionId: string;
  isSampleData: boolean;
  embedding_model: string;
  items_analyzed: number;
  substitutions: UnavailableSubstitutionGroup[];
}

export interface CopilotItem {
  product_id: string;
  slug: string;
  name: string;
  brand: string;
  category: string;
  unit: string;
  image_emoji: string;
  quantity: number;
  best_price: number;
  estimated_line_total: number;
  best_platform: string;
  best_platform_name: string;
  available_platforms: string[];
  confidence_score: number;
  reason: string;
  requires_approval: boolean;
}

export interface CopilotPlanResponse {
  isSampleData: boolean;
  prompt: string;
  embedding_model: string;
  detected_scenario: string | null;
  budget: number | null;
  servings: number;
  recommended_items: CopilotItem[];
  budget_trimmed_items: CopilotItem[];
  unmatched_terms: string[];
  estimated_floor_total: number;
  within_budget: boolean;
  requires_approval: boolean;
}

export type PaymentMethod = 'UPI_DEMO' | 'CARD_DEMO' | 'COD_DEMO';
export type AutoReorderCadence = 'NONE' | 'WEEKLY' | 'BIWEEKLY' | 'MONTHLY';
export type OrderStatus = 'PLACED' | 'PACKING' | 'OUT_FOR_DELIVERY' | 'DELIVERED' | 'CANCELLED';

export interface SubOrderItemSnapshot {
  productId: string;
  slug: string;
  name: string;
  brand: string;
  unit: string;
  imageEmoji: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export interface PlatformSubOrder {
  id: string;
  orderId: string;
  platformSlug: string;
  platformName: string;
  brandColor: string;
  etaMinutes: number;
  status: string;
  itemsSubtotal: number;
  deliveryFee: number;
  handlingFee: number;
  promoDiscount: number;
  platformTotal: number;
  items: SubOrderItemSnapshot[];
  createdAt: string;
}

export interface UnifiedOrder {
  id: string;
  orderNumber: string;
  strategyMode: StrategyMode;
  status: OrderStatus;
  deliveryName: string;
  deliveryPhone: string;
  deliveryAddress: string;
  paymentMethod: PaymentMethod;
  itemsSubtotal: number;
  totalFees: number;
  totalDiscounts: number;
  totalAmount: number;
  platformsUsed: number;
  isAutoOrder: boolean;
  autoReorderCadence: AutoReorderCadence;
  nextAutoOrderAt: string | null;
  isSampleOrder: boolean;
  subOrders: PlatformSubOrder[];
  createdAt: string;
}
