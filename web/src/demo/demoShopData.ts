export type DemoProductCategory =
  | 'FRESH_PRODUCE'
  | 'DAIRY_BAKERY'
  | 'PANTRY_STAPLES'
  | 'BEVERAGES'
  | 'SNACKS';

export interface DemoProduct {
  id: string;
  name: string;
  description: string;
  category: DemoProductCategory;
  price: number;
  unitLabel: string;
  imageUrl: string;
  inStock: boolean;
  stockQuantity: number;
  available: boolean;
  prepMinutes: number;
}

export interface DemoReview {
  id: string;
  customerName: string;
  rating: number;
  comment: string;
  relativeTime: string;
}

export interface DemoShopInfo {
  id: string;
  name: string;
  tagline: string;
  description: string;
  categoryLabel: string;
  phone: string;
  address: string;
  openingTime: string;
  closingTime: string;
  openingHours: string;
  isOpen: boolean;
  rating: number;
  reviewCount: number;
  imageUrl: string;
  reviews: DemoReview[];
}

export const DEMO_CATEGORY_LABELS: Record<DemoProductCategory | 'ALL', string> = {
  ALL: 'All Items',
  FRESH_PRODUCE: 'Fresh Produce',
  DAIRY_BAKERY: 'Dairy & Bakery',
  PANTRY_STAPLES: 'Pantry Staples',
  BEVERAGES: 'Beverages',
  SNACKS: 'Snacks',
};

export function makeProductArtwork(bg: string, accent: string, emoji: string, label: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="220" viewBox="0 0 320 220">
    <rect width="320" height="220" rx="18" fill="${bg}"/>
    <circle cx="160" cy="96" r="52" fill="${accent}" fill-opacity="0.22"/>
    <text x="160" y="112" font-size="52" text-anchor="middle" dominant-baseline="middle">${emoji}</text>
    <text x="160" y="182" font-family="Inter, system-ui, sans-serif" font-size="14" font-weight="700" fill="#1F2937" text-anchor="middle">${label}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const INITIAL_DEMO_REVIEWS: DemoReview[] = [
  {
    id: 'demo-rev-1',
    customerName: 'Aarav K. (Demo Review)',
    rating: 5,
    comment: 'Picked up my groceries in under 30 seconds at the express counter!',
    relativeTime: 'Sample review',
  },
  {
    id: 'demo-rev-2',
    customerName: 'Priya S. (Demo Review)',
    rating: 5,
    comment: 'Fresh produce was packed and ready right at my selected 15-minute slot.',
    relativeTime: 'Sample review',
  },
  {
    id: 'demo-rev-3',
    customerName: 'Rohan M. (Demo Review)',
    rating: 4,
    comment: 'Smooth OTP counter verification and clear order status updates.',
    relativeTime: 'Sample review',
  },
];

export const DEMO_SHOP: DemoShopInfo = {
  id: 'demo-greenbasket-mart',
  name: 'GreenBasket Neighborhood Mart (Demo)',
  tagline: 'Sample Grocery & Daily Essentials Storefront',
  description:
    'Interactive QueueLess demo store. Browse fresh groceries, test cart & pickup slots, and preview live two-sided order & queue updates safely without an account.',
  categoryLabel: 'Grocery & Essentials (Demo)',
  phone: '+91 90000 12345 (Demo)',
  address: '42 Sample Market Street, Demo Campus',
  openingTime: '07:00',
  closingTime: '22:00',
  openingHours: '07:00 AM – 10:00 PM',
  isOpen: true,
  rating: 4.7,
  reviewCount: 3,
  imageUrl: '/assets/howitworks/step1_shop.jpg',
  reviews: INITIAL_DEMO_REVIEWS,
};

export const DEMO_PRODUCTS: DemoProduct[] = [
  {
    id: 'demo-prod-1',
    name: 'Organic Baby Spinach',
    description: 'Triple-washed tender baby spinach leaves, packed fresh for quick pickup.',
    category: 'FRESH_PRODUCE',
    price: 45,
    unitLabel: '250 g pack',
    imageUrl: makeProductArtwork('#ECFDF5', '#10B981', '🥬', 'Organic Spinach'),
    inStock: true,
    stockQuantity: 28,
    available: true,
    prepMinutes: 5,
  },
  {
    id: 'demo-prod-2',
    name: 'Farm Fresh Tomatoes',
    description: 'Vine-ripened red tomatoes, hand-sorted for daily cooking.',
    category: 'FRESH_PRODUCE',
    price: 38,
    unitLabel: '500 g',
    imageUrl: makeProductArtwork('#FEF2F2', '#EF4444', '🍅', 'Fresh Tomatoes'),
    inStock: true,
    stockQuantity: 40,
    available: true,
    prepMinutes: 5,
  },
  {
    id: 'demo-prod-3',
    name: 'Whole Wheat Sourdough Loaf',
    description: 'Slow-fermented artisan whole wheat sourdough baked every morning.',
    category: 'DAIRY_BAKERY',
    price: 85,
    unitLabel: '400 g loaf',
    imageUrl: makeProductArtwork('#FFFBEB', '#F59E0B', '🍞', 'Sourdough Loaf'),
    inStock: true,
    stockQuantity: 15,
    available: true,
    prepMinutes: 6,
  },
  {
    id: 'demo-prod-4',
    name: 'A2 Fresh Farm Milk',
    description: 'Chilled pasteurized milk in a recyclable glass-safe pouch.',
    category: 'DAIRY_BAKERY',
    price: 64,
    unitLabel: '1 Litre',
    imageUrl: makeProductArtwork('#EFF6FF', '#3B82F6', '🥛', 'Fresh Farm Milk'),
    inStock: true,
    stockQuantity: 32,
    available: true,
    prepMinutes: 4,
  },
  {
    id: 'demo-prod-5',
    name: 'Aged Basmati Rice',
    description: 'Extra-long grain aromatic basmati rice for biryanis and daily meals.',
    category: 'PANTRY_STAPLES',
    price: 165,
    unitLabel: '1 kg pack',
    imageUrl: makeProductArtwork('#FEFCE8', '#CA8A04', '🌾', 'Basmati Rice'),
    inStock: true,
    stockQuantity: 20,
    available: true,
    prepMinutes: 5,
  },
  {
    id: 'demo-prod-6',
    name: 'Cold-Pressed Groundnut Oil',
    description: 'Unrefined wood-pressed groundnut cooking oil with natural aroma.',
    category: 'PANTRY_STAPLES',
    price: 240,
    unitLabel: '1 Litre bottle',
    imageUrl: makeProductArtwork('#FFF7ED', '#EA580C', '🫙', 'Groundnut Oil'),
    inStock: true,
    stockQuantity: 14,
    available: true,
    prepMinutes: 5,
  },
  {
    id: 'demo-prod-7',
    name: 'Cold Brew Arabica Coffee',
    description: 'Smooth 18-hour steeped single-origin Arabica cold brew bottle.',
    category: 'BEVERAGES',
    price: 120,
    unitLabel: '250 ml bottle',
    imageUrl: makeProductArtwork('#F5F3FF', '#7C3AED', '☕', 'Cold Brew Coffee'),
    inStock: true,
    stockQuantity: 18,
    available: true,
    prepMinutes: 4,
  },
  {
    id: 'demo-prod-8',
    name: 'Fresh Pressed Valencia Orange Juice',
    description: '100% pure cold-pressed orange juice with zero added sugar.',
    category: 'BEVERAGES',
    price: 95,
    unitLabel: '300 ml bottle',
    imageUrl: makeProductArtwork('#FFF7ED', '#F97316', '🍊', 'Orange Juice'),
    inStock: true,
    stockQuantity: 22,
    available: true,
    prepMinutes: 4,
  },
  {
    id: 'demo-prod-9',
    name: 'Roasted Almonds & Trail Mix',
    description: 'Lightly salted California almonds, cashews, and dried cranberries.',
    category: 'SNACKS',
    price: 145,
    unitLabel: '150 g pouch',
    imageUrl: makeProductArtwork('#FEF3C7', '#D97706', '🥜', 'Roasted Trail Mix'),
    inStock: true,
    stockQuantity: 25,
    available: true,
    prepMinutes: 4,
  },
  {
    id: 'demo-prod-10',
    name: 'Dark Chocolate Oat Cookies',
    description: 'Crunchy rolled-oat cookies studded with 70% dark chocolate chunks.',
    category: 'SNACKS',
    price: 75,
    unitLabel: '6 cookies pack',
    imageUrl: makeProductArtwork('#F3F4F6', '#4B5563', '🍪', 'Oat Cookies'),
    inStock: true,
    stockQuantity: 19,
    available: true,
    prepMinutes: 5,
  },
];
