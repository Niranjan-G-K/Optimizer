import { PrismaClient, AlternativeMatchLevel } from '@prisma/client';

const prisma = new PrismaClient();

interface PlatformSeed {
  slug: string;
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
}

interface ListingPrice {
  price: number;
  mrp: number;
  inStock: boolean;
  stockQty?: number;
}

interface ProductSeed {
  slug: string;
  name: string;
  brand: string;
  category: string;
  unit: string;
  description: string;
  imageEmoji: string;
  tags: string[];
  isPopular?: boolean;
  isMovFiller?: boolean;
  listings: Record<'blinkit' | 'zepto' | 'instamart' | 'bigbasket', ListingPrice>;
}

const PLATFORMS: PlatformSeed[] = [
  {
    slug: 'blinkit',
    name: 'Blinkit',
    tagline: 'Groceries in 10 minutes',
    brandColor: '#F8CB46',
    accentColor: '#0C831F',
    deliveryFee: 25,
    freeDeliveryThreshold: 199,
    handlingFee: 4,
    minOrderValue: 99,
    promoThreshold: 599,
    promoDiscount: 30,
    etaMinutes: 10,
  },
  {
    slug: 'zepto',
    name: 'Zepto',
    tagline: '10-minute super-fast delivery',
    brandColor: '#3C006B',
    accentColor: '#FF3269',
    deliveryFee: 29,
    freeDeliveryThreshold: 199,
    handlingFee: 5,
    minOrderValue: 149,
    promoThreshold: 499,
    promoDiscount: 25,
    etaMinutes: 12,
  },
  {
    slug: 'instamart',
    name: 'Swiggy Instamart',
    tagline: 'Instant essentials at your door',
    brandColor: '#FC8019',
    accentColor: '#E46D11',
    deliveryFee: 30,
    freeDeliveryThreshold: 249,
    handlingFee: 6,
    minOrderValue: 149,
    promoThreshold: 549,
    promoDiscount: 35,
    etaMinutes: 15,
  },
  {
    slug: 'bigbasket',
    name: 'BigBasket',
    tagline: 'Daily supermarket & BBNow',
    brandColor: '#689F38',
    accentColor: '#84C225',
    deliveryFee: 35,
    freeDeliveryThreshold: 399,
    handlingFee: 0,
    minOrderValue: 199,
    promoThreshold: 699,
    promoDiscount: 50,
    etaMinutes: 25,
  },
];

const PRODUCTS: ProductSeed[] = [
  // Dairy & Eggs
  {
    slug: 'amul-taaza-toned-milk-500ml',
    name: 'Amul Taaza Toned Milk',
    brand: 'Amul',
    category: 'Dairy & Eggs',
    unit: '500 ml',
    description: 'Fresh homogenized toned milk pouch, ideal for daily tea, coffee, and cereals.',
    imageEmoji: '🥛',
    tags: ['milk', 'dairy', 'daily', 'breakfast'],
    isPopular: true,
    isMovFiller: true,
    listings: {
      blinkit: { price: 27, mrp: 28, inStock: true },
      zepto: { price: 28, mrp: 28, inStock: true },
      instamart: { price: 27, mrp: 28, inStock: true },
      bigbasket: { price: 26, mrp: 28, inStock: true },
    },
  },
  {
    slug: 'mother-dairy-full-cream-milk-500ml',
    name: 'Mother Dairy Full Cream Milk',
    brand: 'Mother Dairy',
    category: 'Dairy & Eggs',
    unit: '500 ml',
    description: 'Rich and creamy full cream milk for desserts, curd setting, and thick shakes.',
    imageEmoji: '🥛',
    tags: ['milk', 'full cream', 'dairy'],
    isPopular: true,
    listings: {
      blinkit: { price: 33, mrp: 34, inStock: true },
      zepto: { price: 34, mrp: 34, inStock: false, stockQty: 0 },
      instamart: { price: 33, mrp: 34, inStock: false, stockQty: 0 },
      bigbasket: { price: 32, mrp: 34, inStock: true },
    },
  },
  {
    slug: 'amul-gold-full-cream-milk-1l',
    name: 'Amul Gold Full Cream Milk (1L Tetra)',
    brand: 'Amul',
    category: 'Dairy & Eggs',
    unit: '1 L',
    description: 'UHT treated full cream milk in 1L tetra pack. Currently out of stock across stores (great for testing missing-item detection).',
    imageEmoji: '🧃',
    tags: ['milk', 'full cream', 'tetra', 'unavailable'],
    listings: {
      blinkit: { price: 72, mrp: 75, inStock: false, stockQty: 0 },
      zepto: { price: 73, mrp: 75, inStock: false, stockQty: 0 },
      instamart: { price: 74, mrp: 75, inStock: false, stockQty: 0 },
      bigbasket: { price: 71, mrp: 75, inStock: false, stockQty: 0 },
    },
  },
  {
    slug: 'amul-salted-butter-100g',
    name: 'Amul Pasteurised Salted Butter',
    brand: 'Amul',
    category: 'Dairy & Eggs',
    unit: '100 g',
    description: 'Classic creamy salted butter for toast, parathas, and baking.',
    imageEmoji: '🧈',
    tags: ['butter', 'dairy', 'breakfast'],
    isPopular: true,
    isMovFiller: true,
    listings: {
      blinkit: { price: 58, mrp: 60, inStock: true },
      zepto: { price: 55, mrp: 60, inStock: true },
      instamart: { price: 59, mrp: 60, inStock: true },
      bigbasket: { price: 56, mrp: 60, inStock: true },
    },
  },
  {
    slug: 'amul-malai-paneer-200g',
    name: 'Amul Fresh Malai Paneer',
    brand: 'Amul',
    category: 'Dairy & Eggs',
    unit: '200 g',
    description: 'Soft and protein-rich cottage cheese cubes, ready for curries and tikka.',
    imageEmoji: '🧀',
    tags: ['paneer', 'protein', 'dairy'],
    isPopular: true,
    listings: {
      blinkit: { price: 91, mrp: 95, inStock: true },
      zepto: { price: 88, mrp: 95, inStock: true },
      instamart: { price: 93, mrp: 95, inStock: true },
      bigbasket: { price: 86, mrp: 95, inStock: true },
    },
  },
  {
    slug: 'farm-fresh-brown-eggs-6pcs',
    name: 'Farm Fresh Brown Eggs',
    brand: 'Eggoz',
    category: 'Dairy & Eggs',
    unit: '6 pcs',
    description: 'UV-sanitized, nutrient-rich brown eggs from free-range hens.',
    imageEmoji: '🥚',
    tags: ['eggs', 'protein', 'breakfast'],
    isPopular: true,
    listings: {
      blinkit: { price: 74, mrp: 85, inStock: true },
      zepto: { price: 69, mrp: 85, inStock: true },
      instamart: { price: 78, mrp: 85, inStock: true },
      bigbasket: { price: 72, mrp: 85, inStock: false, stockQty: 0 },
    },
  },
  {
    slug: 'epigamia-greek-yogurt-85g',
    name: 'Epigamia Strawberry Greek Yogurt',
    brand: 'Epigamia',
    category: 'Dairy & Eggs',
    unit: '85 g',
    description: 'Thick, high-protein Greek yogurt blended with real strawberries.',
    imageEmoji: '🥣',
    tags: ['yogurt', 'curd', 'snack', 'protein'],
    isMovFiller: true,
    listings: {
      blinkit: { price: 48, mrp: 55, inStock: true },
      zepto: { price: 45, mrp: 55, inStock: true },
      instamart: { price: 50, mrp: 55, inStock: true },
      bigbasket: { price: 49, mrp: 55, inStock: true },
    },
  },

  // Fruits & Vegetables
  {
    slug: 'fresh-hybrid-tomatoes-500g',
    name: 'Fresh Hybrid Tomatoes',
    brand: 'Fresh Farms',
    category: 'Fruits & Vegetables',
    unit: '500 g',
    description: 'Juicy, vine-ripened red tomatoes sourced daily from local farms.',
    imageEmoji: '🍅',
    tags: ['tomato', 'vegetable', 'fresh'],
    isPopular: true,
    isMovFiller: true,
    listings: {
      blinkit: { price: 26, mrp: 35, inStock: true },
      zepto: { price: 29, mrp: 35, inStock: true },
      instamart: { price: 24, mrp: 35, inStock: true },
      bigbasket: { price: 21, mrp: 35, inStock: true },
    },
  },
  {
    slug: 'red-onions-1kg',
    name: 'Fresh Red Onions',
    brand: 'Fresh Farms',
    category: 'Fruits & Vegetables',
    unit: '1 kg',
    description: 'Crisp, pungent red onions sorted for everyday Indian cooking.',
    imageEmoji: '🧅',
    tags: ['onion', 'vegetable', 'staple'],
    isPopular: true,
    listings: {
      blinkit: { price: 49, mrp: 62, inStock: true },
      zepto: { price: 52, mrp: 62, inStock: true },
      instamart: { price: 47, mrp: 62, inStock: true },
      bigbasket: { price: 42, mrp: 62, inStock: true },
    },
  },
  {
    slug: 'potatoes-1kg',
    name: 'Fresh Agra Potatoes',
    brand: 'Fresh Farms',
    category: 'Fruits & Vegetables',
    unit: '1 kg',
    description: 'Thin-skinned, earthy potatoes ideal for curries, fries, and mash.',
    imageEmoji: '🥔',
    tags: ['potato', 'vegetable', 'staple'],
    isMovFiller: true,
    listings: {
      blinkit: { price: 36, mrp: 45, inStock: true },
      zepto: { price: 38, mrp: 45, inStock: true },
      instamart: { price: 35, mrp: 45, inStock: true },
      bigbasket: { price: 31, mrp: 45, inStock: true },
    },
  },
  {
    slug: 'cavendish-bananas-6pcs',
    name: 'Yellaki / Cavendish Bananas',
    brand: 'Fresh Farms',
    category: 'Fruits & Vegetables',
    unit: '6 pcs',
    description: 'Naturally sweet ripe bananas packed with potassium and energy.',
    imageEmoji: '🍌',
    tags: ['banana', 'fruit', 'breakfast'],
    isPopular: true,
    isMovFiller: true,
    listings: {
      blinkit: { price: 39, mrp: 48, inStock: true },
      zepto: { price: 34, mrp: 48, inStock: true },
      instamart: { price: 37, mrp: 48, inStock: true },
      bigbasket: { price: 33, mrp: 48, inStock: true },
    },
  },
  {
    slug: 'shimla-apples-500g',
    name: 'Royal Shimla Apples',
    brand: 'Fresh Farms',
    category: 'Fruits & Vegetables',
    unit: '500 g (3-4 pcs)',
    description: 'Crisp and sweet Himalayan apples picked at peak harvest.',
    imageEmoji: '🍎',
    tags: ['apple', 'fruit', 'healthy'],
    listings: {
      blinkit: { price: 99, mrp: 125, inStock: true },
      zepto: { price: 105, mrp: 125, inStock: true },
      instamart: { price: 96, mrp: 125, inStock: true },
      bigbasket: { price: 89, mrp: 125, inStock: true },
    },
  },
  {
    slug: 'fresh-coriander-100g',
    name: 'Fresh Coriander Leaves (Dhania)',
    brand: 'Fresh Farms',
    category: 'Fruits & Vegetables',
    unit: '100 g',
    description: 'Aromatic green coriander bunch for chutneys and garnishing.',
    imageEmoji: '🌿',
    tags: ['coriander', 'herbs', 'vegetable'],
    isMovFiller: true,
    listings: {
      blinkit: { price: 14, mrp: 20, inStock: true },
      zepto: { price: 15, mrp: 20, inStock: true },
      instamart: { price: 12, mrp: 20, inStock: true },
      bigbasket: { price: 11, mrp: 20, inStock: true },
    },
  },

  // Bakery & Breakfast
  {
    slug: 'harvest-gold-white-bread-400g',
    name: 'Harvest Gold Sandwich White Bread',
    brand: 'Harvest Gold',
    category: 'Bakery & Breakfast',
    unit: '400 g',
    description: 'Soft, pillowy white bread slices baked fresh every morning.',
    imageEmoji: '🍞',
    tags: ['bread', 'bakery', 'breakfast'],
    isPopular: true,
    isMovFiller: true,
    listings: {
      blinkit: { price: 44, mrp: 45, inStock: true },
      zepto: { price: 42, mrp: 45, inStock: true },
      instamart: { price: 45, mrp: 45, inStock: true },
      bigbasket: { price: 43, mrp: 45, inStock: true },
    },
  },
  {
    slug: 'britannia-whole-wheat-bread-400g',
    name: 'Britannia 100% Whole Wheat Bread',
    brand: 'Britannia',
    category: 'Bakery & Breakfast',
    unit: '400 g',
    description: 'Wholesome brown bread made with 100% atta and zero maida.',
    imageEmoji: '🥖',
    tags: ['bread', 'wheat', 'healthy', 'bakery'],
    listings: {
      blinkit: { price: 52, mrp: 55, inStock: true },
      zepto: { price: 50, mrp: 55, inStock: true },
      instamart: { price: 53, mrp: 55, inStock: false, stockQty: 0 },
      bigbasket: { price: 49, mrp: 55, inStock: true },
    },
  },
  {
    slug: 'kelloggs-corn-flakes-475g',
    name: "Kellogg's Corn Flakes Original",
    brand: "Kellogg's",
    category: 'Bakery & Breakfast',
    unit: '475 g',
    description: 'Crunchy golden corn flakes fortified with iron and B vitamins.',
    imageEmoji: '🥣',
    tags: ['cereal', 'breakfast', 'cornflakes'],
    listings: {
      blinkit: { price: 185, mrp: 210, inStock: true },
      zepto: { price: 172, mrp: 210, inStock: true },
      instamart: { price: 179, mrp: 210, inStock: true },
      bigbasket: { price: 168, mrp: 210, inStock: true },
    },
  },
  {
    slug: 'quaker-rolled-oats-1kg',
    name: 'Quaker Oats Wholegrain',
    brand: 'Quaker',
    category: 'Bakery & Breakfast',
    unit: '1 kg',
    description: '100% wholegrain rolled oats rich in soluble dietary fibre.',
    imageEmoji: '🌾',
    tags: ['oats', 'breakfast', 'healthy'],
    listings: {
      blinkit: { price: 194, mrp: 225, inStock: true },
      zepto: { price: 185, mrp: 225, inStock: true },
      instamart: { price: 189, mrp: 225, inStock: true },
      bigbasket: { price: 176, mrp: 225, inStock: true },
    },
  },
  {
    slug: 'dabur-organic-wild-honey-250g',
    name: 'Dabur 100% Pure Organic Honey',
    brand: 'Dabur',
    category: 'Bakery & Breakfast',
    unit: '250 g',
    description: 'NMR-tested pure organic honey. Currently out of stock on all platforms (demonstrates two-level alternative detection).',
    imageEmoji: '🍯',
    tags: ['honey', 'organic', 'breakfast', 'unavailable'],
    listings: {
      blinkit: { price: 165, mrp: 190, inStock: false, stockQty: 0 },
      zepto: { price: 160, mrp: 190, inStock: false, stockQty: 0 },
      instamart: { price: 169, mrp: 190, inStock: false, stockQty: 0 },
      bigbasket: { price: 155, mrp: 190, inStock: false, stockQty: 0 },
    },
  },
  {
    slug: 'saffola-pure-forest-honey-250g',
    name: 'Saffola Pure Forest Honey',
    brand: 'Saffola',
    category: 'Bakery & Breakfast',
    unit: '250 g',
    description: '100% pure NMR-tested natural honey, direct substitute for Dabur Honey.',
    imageEmoji: '🍯',
    tags: ['honey', 'breakfast', 'natural'],
    listings: {
      blinkit: { price: 149, mrp: 185, inStock: true },
      zepto: { price: 145, mrp: 185, inStock: true },
      instamart: { price: 152, mrp: 185, inStock: true },
      bigbasket: { price: 142, mrp: 185, inStock: true },
    },
  },

  // Staples & Cooking
  {
    slug: 'aashirvaad-shudh-chakki-atta-5kg',
    name: 'Aashirvaad Shudh Chakki Atta',
    brand: 'Aashirvaad',
    category: 'Staples & Cooking',
    unit: '5 kg',
    description: '100% whole wheat flour ground with traditional chakki process for soft rotis.',
    imageEmoji: '🌾',
    tags: ['atta', 'flour', 'staple', 'wheat'],
    isPopular: true,
    listings: {
      blinkit: { price: 249, mrp: 280, inStock: true },
      zepto: { price: 255, mrp: 280, inStock: true },
      instamart: { price: 245, mrp: 280, inStock: true },
      bigbasket: { price: 229, mrp: 280, inStock: true },
    },
  },
  {
    slug: 'daawat-rozana-basmati-rice-1kg',
    name: 'Daawat Rozana Super Basmati Rice',
    brand: 'Daawat',
    category: 'Staples & Cooking',
    unit: '1 kg',
    description: 'Aged medium-long grain basmati rice for everyday pulao and steamed rice.',
    imageEmoji: '🍚',
    tags: ['rice', 'basmati', 'staple'],
    listings: {
      blinkit: { price: 96, mrp: 115, inStock: true },
      zepto: { price: 99, mrp: 115, inStock: true },
      instamart: { price: 94, mrp: 115, inStock: true },
      bigbasket: { price: 85, mrp: 115, inStock: true },
    },
  },
  {
    slug: 'fortune-sunflower-oil-1l',
    name: 'Fortune Sunlite Refined Sunflower Oil',
    brand: 'Fortune',
    category: 'Staples & Cooking',
    unit: '1 L Pouch',
    description: 'Light, vitamin-enriched refined sunflower cooking oil.',
    imageEmoji: '🫗',
    tags: ['oil', 'cooking', 'staple'],
    isPopular: true,
    listings: {
      blinkit: { price: 138, mrp: 165, inStock: true },
      zepto: { price: 142, mrp: 165, inStock: true },
      instamart: { price: 135, mrp: 165, inStock: true },
      bigbasket: { price: 126, mrp: 165, inStock: true },
    },
  },
  {
    slug: 'tata-salt-1kg',
    name: 'Tata Salt Iodised',
    brand: 'Tata',
    category: 'Staples & Cooking',
    unit: '1 kg',
    description: "India's trusted vacuum-evaporated iodised salt.",
    imageEmoji: '🧂',
    tags: ['salt', 'staple', 'cooking'],
    isMovFiller: true,
    listings: {
      blinkit: { price: 27, mrp: 28, inStock: true },
      zepto: { price: 28, mrp: 28, inStock: true },
      instamart: { price: 27, mrp: 28, inStock: true },
      bigbasket: { price: 25, mrp: 28, inStock: true },
    },
  },
  {
    slug: 'tata-sampann-toor-dal-1kg',
    name: 'Tata Sampann Unpolished Toor Dal',
    brand: 'Tata',
    category: 'Staples & Cooking',
    unit: '1 kg',
    description: 'High-protein unpolished arhar/toor dal without artificial colour.',
    imageEmoji: '🫘',
    tags: ['dal', 'pulses', 'protein', 'staple'],
    listings: {
      blinkit: { price: 179, mrp: 205, inStock: true },
      zepto: { price: 184, mrp: 205, inStock: true },
      instamart: { price: 175, mrp: 205, inStock: true },
      bigbasket: { price: 164, mrp: 205, inStock: true },
    },
  },
  {
    slug: 'madhur-pure-sugar-1kg',
    name: 'Madhur Pure & Hygienic Sugar',
    brand: 'Madhur',
    category: 'Staples & Cooking',
    unit: '1 kg',
    description: 'Sulphur-free refined white crystal sugar for tea, coffee, and desserts.',
    imageEmoji: '🍚',
    tags: ['sugar', 'sweetener', 'tea', 'coffee', 'staple'],
    isPopular: true,
    isMovFiller: true,
    listings: {
      blinkit: { price: 54, mrp: 60, inStock: true },
      zepto: { price: 52, mrp: 60, inStock: true },
      instamart: { price: 55, mrp: 60, inStock: true },
      bigbasket: { price: 49, mrp: 60, inStock: true },
    },
  },
  {
    slug: 'everest-garam-masala-100g',
    name: 'Everest Garam Masala Powder',
    brand: 'Everest',
    category: 'Staples & Cooking',
    unit: '100 g',
    description: 'Aromatic whole-spice blend for dal tadka, curries, and sabzi.',
    imageEmoji: '🌶️',
    tags: ['masala', 'spices', 'garam masala', 'dal', 'curry'],
    isMovFiller: true,
    listings: {
      blinkit: { price: 86, mrp: 95, inStock: true },
      zepto: { price: 82, mrp: 95, inStock: true },
      instamart: { price: 85, mrp: 95, inStock: true },
      bigbasket: { price: 79, mrp: 95, inStock: true },
    },
  },
  {
    slug: 'everest-turmeric-powder-100g',
    name: 'Everest Turmeric Powder (Haldi)',
    brand: 'Everest',
    category: 'Staples & Cooking',
    unit: '100 g',
    description: 'Pure golden turmeric spice essential for dal, tadka, and everyday Indian cooking.',
    imageEmoji: '🟡',
    tags: ['turmeric', 'haldi', 'masala', 'spices', 'dal'],
    isMovFiller: true,
    listings: {
      blinkit: { price: 38, mrp: 42, inStock: true },
      zepto: { price: 36, mrp: 42, inStock: true },
      instamart: { price: 39, mrp: 42, inStock: true },
      bigbasket: { price: 35, mrp: 42, inStock: true },
    },
  },
  {
    slug: 'mdh-kitchen-king-masala-100g',
    name: 'MDH Kitchen King Masala',
    brand: 'MDH',
    category: 'Staples & Cooking',
    unit: '100 g',
    description: 'All-purpose Indian curry and paneer masala spice blend.',
    imageEmoji: '🍛',
    tags: ['masala', 'spices', 'kitchen king', 'curry', 'paneer'],
    isMovFiller: true,
    listings: {
      blinkit: { price: 88, mrp: 98, inStock: true },
      zepto: { price: 84, mrp: 98, inStock: true },
      instamart: { price: 87, mrp: 98, inStock: true },
      bigbasket: { price: 81, mrp: 98, inStock: true },
    },
  },
  {
    slug: 'amul-pure-cow-ghee-500ml',
    name: 'Amul Pure Cow Ghee',
    brand: 'Amul',
    category: 'Staples & Cooking',
    unit: '500 ml',
    description: 'Rich, aromatic pure cow ghee ideal for dal tadka, rotis, and sweets.',
    imageEmoji: '🧈',
    tags: ['ghee', 'tadka', 'dal', 'cooking', 'dairy'],
    listings: {
      blinkit: { price: 315, mrp: 340, inStock: true },
      zepto: { price: 309, mrp: 340, inStock: true },
      instamart: { price: 318, mrp: 340, inStock: true },
      bigbasket: { price: 299, mrp: 340, inStock: true },
    },
  },

  // Snacks & Beverages
  {
    slug: 'maggi-masala-noodles-4pack',
    name: 'Maggi 2-Minute Masala Noodles (4-Pack)',
    brand: 'Nestlé',
    category: 'Snacks & Beverages',
    unit: '280 g',
    description: 'Classic masala instant noodles family pack.',
    imageEmoji: '🍜',
    tags: ['noodles', 'snacks', 'instant'],
    isPopular: true,
    isMovFiller: true,
    listings: {
      blinkit: { price: 56, mrp: 60, inStock: true },
      zepto: { price: 51, mrp: 60, inStock: true },
      instamart: { price: 54, mrp: 60, inStock: true },
      bigbasket: { price: 55, mrp: 60, inStock: true },
    },
  },
  {
    slug: 'lays-classic-salted-50g',
    name: "Lay's Classic Salted Potato Chips",
    brand: "Lay's",
    category: 'Snacks & Beverages',
    unit: '50 g',
    description: 'Crispy golden potato chips seasoned with sea salt.',
    imageEmoji: '🥔',
    tags: ['chips', 'snacks', 'crispy'],
    isMovFiller: true,
    listings: {
      blinkit: { price: 20, mrp: 20, inStock: true },
      zepto: { price: 18, mrp: 20, inStock: true },
      instamart: { price: 19, mrp: 20, inStock: true },
      bigbasket: { price: 20, mrp: 20, inStock: true },
    },
  },
  {
    slug: 'nescafe-classic-coffee-90g',
    name: 'Nescafé Classic Instant Coffee',
    brand: 'Nestlé',
    category: 'Snacks & Beverages',
    unit: '90 g Jar',
    description: 'Rich, aromatic 100% pure instant coffee.',
    imageEmoji: '☕',
    tags: ['coffee', 'beverage', 'breakfast'],
    isPopular: true,
    listings: {
      blinkit: { price: 295, mrp: 345, inStock: true },
      zepto: { price: 269, mrp: 345, inStock: true },
      instamart: { price: 279, mrp: 345, inStock: true },
      bigbasket: { price: 289, mrp: 345, inStock: true },
    },
  },
  {
    slug: 'tata-tea-gold-250g',
    name: 'Tata Tea Gold Assam Leaf Blend',
    brand: 'Tata',
    category: 'Snacks & Beverages',
    unit: '250 g',
    description: 'Balanced blend of 15% gently rolled long leaves and strong Assam CTC.',
    imageEmoji: '🫖',
    tags: ['tea', 'chai', 'beverage'],
    listings: {
      blinkit: { price: 148, mrp: 165, inStock: true },
      zepto: { price: 139, mrp: 165, inStock: true },
      instamart: { price: 145, mrp: 165, inStock: true },
      bigbasket: { price: 142, mrp: 165, inStock: true },
    },
  },
  {
    slug: 'coca-cola-zero-750ml',
    name: 'Coca-Cola Zero Sugar',
    brand: 'Coca-Cola',
    category: 'Snacks & Beverages',
    unit: '750 ml',
    description: 'Zero-calorie sparkling cola beverage, best served chilled.',
    imageEmoji: '🥤',
    tags: ['cola', 'soda', 'beverage'],
    isMovFiller: true,
    listings: {
      blinkit: { price: 38, mrp: 40, inStock: true },
      zepto: { price: 35, mrp: 40, inStock: true },
      instamart: { price: 36, mrp: 40, inStock: true },
      bigbasket: { price: 39, mrp: 40, inStock: true },
    },
  },
  {
    slug: 'cadbury-dairy-milk-silk-60g',
    name: 'Cadbury Dairy Milk Silk Chocolate',
    brand: 'Cadbury',
    category: 'Snacks & Beverages',
    unit: '60 g',
    description: 'Smooth, creamy milk chocolate bar.',
    imageEmoji: '🍫',
    tags: ['chocolate', 'sweet', 'dessert'],
    isMovFiller: true,
    listings: {
      blinkit: { price: 82, mrp: 90, inStock: true },
      zepto: { price: 75, mrp: 90, inStock: true },
      instamart: { price: 79, mrp: 90, inStock: true },
      bigbasket: { price: 84, mrp: 90, inStock: false, stockQty: 0 },
    },
  },

  // Personal & Home Care
  {
    slug: 'dettol-handwash-refill-750ml',
    name: 'Dettol Original Liquid Handwash Refill',
    brand: 'Dettol',
    category: 'Personal & Home Care',
    unit: '750 ml',
    description: 'Trusted germ protection handwash value refill pouch.',
    imageEmoji: '🧴',
    tags: ['handwash', 'hygiene', 'personal care'],
    listings: {
      blinkit: { price: 109, mrp: 135, inStock: true },
      zepto: { price: 105, mrp: 135, inStock: true },
      instamart: { price: 99, mrp: 135, inStock: true },
      bigbasket: { price: 112, mrp: 135, inStock: true },
    },
  },
  {
    slug: 'surf-excel-easy-wash-1kg',
    name: 'Surf Excel Easy Wash Detergent Powder',
    brand: 'Surf Excel',
    category: 'Personal & Home Care',
    unit: '1 kg',
    description: 'Tough stain removal detergent powder for bucket and machine wash.',
    imageEmoji: '🧺',
    tags: ['detergent', 'laundry', 'home care'],
    listings: {
      blinkit: { price: 136, mrp: 155, inStock: true },
      zepto: { price: 139, mrp: 155, inStock: true },
      instamart: { price: 129, mrp: 155, inStock: true },
      bigbasket: { price: 124, mrp: 155, inStock: true },
    },
  },
  {
    slug: 'colgate-maxfresh-150g',
    name: 'Colgate MaxFresh Peppermint Toothpaste',
    brand: 'Colgate',
    category: 'Personal & Home Care',
    unit: '150 g',
    description: 'Cooling crystals toothpaste for long-lasting fresh breath.',
    imageEmoji: '🪥',
    tags: ['toothpaste', 'oral care', 'personal care'],
    listings: {
      blinkit: { price: 98, mrp: 120, inStock: true },
      zepto: { price: 94, mrp: 120, inStock: true },
      instamart: { price: 92, mrp: 120, inStock: true },
      bigbasket: { price: 95, mrp: 120, inStock: true },
    },
  },
  {
    slug: 'vim-dishwash-gel-500ml',
    name: 'Vim Dishwash Liquid Gel Lemon',
    brand: 'Vim',
    category: 'Personal & Home Care',
    unit: '500 ml',
    description: 'Concentrated lemon dishwashing gel for grease-free utensils.',
    imageEmoji: '🍋',
    tags: ['dishwash', 'kitchen', 'home care'],
    isMovFiller: true,
    listings: {
      blinkit: { price: 105, mrp: 125, inStock: true },
      zepto: { price: 99, mrp: 125, inStock: true },
      instamart: { price: 96, mrp: 125, inStock: true },
      bigbasket: { price: 102, mrp: 125, inStock: true },
    },
  },
];

// Two-level alternatives: EXACT (direct 1:1 equivalent) & SIMILAR (category/use-case substitute)
const ALTERNATIVES: Array<{
  productSlug: string;
  alternativeSlug: string;
  matchLevel: AlternativeMatchLevel;
  reason: string;
}> = [
  // Unavailable globally: Amul Gold Full Cream Milk 1L
  {
    productSlug: 'amul-gold-full-cream-milk-1l',
    alternativeSlug: 'mother-dairy-full-cream-milk-500ml',
    matchLevel: AlternativeMatchLevel.EXACT,
    reason: 'Same full-cream milk profile (order 2x 500 ml to match 1L).',
  },
  {
    productSlug: 'amul-gold-full-cream-milk-1l',
    alternativeSlug: 'amul-taaza-toned-milk-500ml',
    matchLevel: AlternativeMatchLevel.EXACT,
    reason: 'Same Amul brand milk pouch in toned variant.',
  },
  {
    productSlug: 'amul-gold-full-cream-milk-1l',
    alternativeSlug: 'epigamia-greek-yogurt-85g',
    matchLevel: AlternativeMatchLevel.SIMILAR,
    reason: 'Similar high-protein dairy item for breakfast or snacks.',
  },

  // Partially unavailable: Mother Dairy Full Cream Milk 500ml
  {
    productSlug: 'mother-dairy-full-cream-milk-500ml',
    alternativeSlug: 'amul-taaza-toned-milk-500ml',
    matchLevel: AlternativeMatchLevel.EXACT,
    reason: 'Exact same 500 ml fresh milk pack size, stocked on all 4 platforms.',
  },
  {
    productSlug: 'mother-dairy-full-cream-milk-500ml',
    alternativeSlug: 'amul-malai-paneer-200g',
    matchLevel: AlternativeMatchLevel.SIMILAR,
    reason: 'Similar fresh dairy product from Amul.',
  },

  // Unavailable globally: Dabur 100% Pure Organic Honey
  {
    productSlug: 'dabur-organic-wild-honey-250g',
    alternativeSlug: 'saffola-pure-forest-honey-250g',
    matchLevel: AlternativeMatchLevel.EXACT,
    reason: 'Exact 250 g NMR-tested pure honey substitute across all platforms.',
  },
  {
    productSlug: 'dabur-organic-wild-honey-250g',
    alternativeSlug: 'quaker-rolled-oats-1kg',
    matchLevel: AlternativeMatchLevel.SIMILAR,
    reason: 'Similar wholesome breakfast pantry item.',
  },

  // Britannia Whole Wheat Bread (OOS on Instamart)
  {
    productSlug: 'britannia-whole-wheat-bread-400g',
    alternativeSlug: 'harvest-gold-white-bread-400g',
    matchLevel: AlternativeMatchLevel.EXACT,
    reason: 'Exact 400 g sliced loaf pack size available across all 4 platforms.',
  },
  {
    productSlug: 'britannia-whole-wheat-bread-400g',
    alternativeSlug: 'kelloggs-corn-flakes-475g',
    matchLevel: AlternativeMatchLevel.SIMILAR,
    reason: 'Similar quick breakfast staple.',
  },

  // Farm Fresh Brown Eggs (OOS on BigBasket)
  {
    productSlug: 'farm-fresh-brown-eggs-6pcs',
    alternativeSlug: 'amul-malai-paneer-200g',
    matchLevel: AlternativeMatchLevel.SIMILAR,
    reason: 'High-protein vegetarian breakfast/meal alternative.',
  },

  // Cadbury Silk (OOS on BigBasket)
  {
    productSlug: 'cadbury-dairy-milk-silk-60g',
    alternativeSlug: 'lays-classic-salted-50g',
    matchLevel: AlternativeMatchLevel.SIMILAR,
    reason: 'Popular impulse snack available across all platforms.',
  },
  {
    productSlug: 'cadbury-dairy-milk-silk-60g',
    alternativeSlug: 'coca-cola-zero-750ml',
    matchLevel: AlternativeMatchLevel.SIMILAR,
    reason: 'Sweet refreshment alternative.',
  },
];

async function main() {
  console.log('Seeding SmartCart PostgreSQL database (sample catalog)...');

  // Clear existing data cleanly in dependency order
  await prisma.cartItem.deleteMany();
  await prisma.cart.deleteMany();
  await prisma.productAlternative.deleteMany();
  await prisma.platformListing.deleteMany();
  await prisma.product.deleteMany();
  await prisma.platform.deleteMany();

  const platformMap = new Map<string, string>();
  for (const p of PLATFORMS) {
    const created = await prisma.platform.create({
      data: {
        ...p,
        isSampleData: true,
      },
    });
    platformMap.set(p.slug, created.id);
  }

  const productMap = new Map<string, string>();
  for (const prod of PRODUCTS) {
    const created = await prisma.product.create({
      data: {
        slug: prod.slug,
        name: prod.name,
        brand: prod.brand,
        category: prod.category,
        unit: prod.unit,
        description: prod.description,
        imageEmoji: prod.imageEmoji,
        tags: prod.tags,
        isPopular: Boolean(prod.isPopular),
        isMovFiller: Boolean(prod.isMovFiller),
        isSampleData: true,
      },
    });
    productMap.set(prod.slug, created.id);

    for (const [platformSlug, listing] of Object.entries(prod.listings)) {
      const platformId = platformMap.get(platformSlug);
      if (!platformId) continue;

      const discountPercent =
        listing.mrp > 0
          ? Math.round(((listing.mrp - listing.price) / listing.mrp) * 1000) / 10
          : 0;

      await prisma.platformListing.create({
        data: {
          productId: created.id,
          platformId,
          price: listing.price,
          mrp: listing.mrp,
          discountPercent,
          inStock: listing.inStock,
          stockQty: listing.stockQty ?? (listing.inStock ? 25 : 0),
          sourceLabel: 'sample_data',
        },
      });
    }
  }

  for (const alt of ALTERNATIVES) {
    const productId = productMap.get(alt.productSlug);
    const alternativeId = productMap.get(alt.alternativeSlug);
    if (!productId || !alternativeId) continue;

    await prisma.productAlternative.create({
      data: {
        productId,
        alternativeId,
        matchLevel: alt.matchLevel,
        reason: alt.reason,
      },
    });
  }

  // Create a helpful default demo cart so first-time visitors immediately see optimization in action
  const demoCart = await prisma.cart.create({
    data: {
      sessionId: 'default-cart',
    },
  });

  const starterItems: Array<{ slug: string; quantity: number }> = [
    { slug: 'amul-taaza-toned-milk-500ml', quantity: 2 },
    { slug: 'amul-salted-butter-100g', quantity: 1 },
    { slug: 'aashirvaad-shudh-chakki-atta-5kg', quantity: 1 },
    { slug: 'nescafe-classic-coffee-90g', quantity: 1 },
    { slug: 'fresh-hybrid-tomatoes-500g', quantity: 1 },
    { slug: 'maggi-masala-noodles-4pack', quantity: 1 },
  ];

  for (const item of starterItems) {
    const productId = productMap.get(item.slug);
    if (!productId) continue;
    await prisma.cartItem.create({
      data: {
        cartId: demoCart.id,
        productId,
        quantity: item.quantity,
      },
    });
  }

  console.log(
    `Seeded ${PLATFORMS.length} platforms, ${PRODUCTS.length} products, ${ALTERNATIVES.length} alternative mappings, and starter cart.`,
  );
}

main()
  .catch((err) => {
    console.error('Seed error:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
