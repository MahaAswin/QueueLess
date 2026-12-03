import type { ShopCategory } from './shop.types';

export type ProductCategory =
  | 'GROCERY'
  | 'FRUITS_VEGETABLES'
  | 'DAIRY'
  | 'BEVERAGES'
  | 'SNACKS'
  | 'MEDICINE'
  | 'PERSONAL_CARE'
  | 'BAKERY'
  | 'RESTAURANT'
  | 'STATIONERY'
  | 'MEAT'
  | 'OTHER';

export const PRODUCT_CATEGORIES: ProductCategory[] = [
  'GROCERY',
  'FRUITS_VEGETABLES',
  'DAIRY',
  'BEVERAGES',
  'SNACKS',
  'MEDICINE',
  'PERSONAL_CARE',
  'BAKERY',
  'RESTAURANT',
  'STATIONERY',
  'MEAT',
  'OTHER',
];

export const PRODUCT_CATEGORY_LABELS: Record<ProductCategory, string> = {
  GROCERY: 'Grocery',
  FRUITS_VEGETABLES: 'Fruits & Vegetables',
  DAIRY: 'Dairy',
  BEVERAGES: 'Beverages',
  SNACKS: 'Snacks',
  MEDICINE: 'Medicine',
  PERSONAL_CARE: 'Personal Care',
  BAKERY: 'Bakery',
  RESTAURANT: 'Restaurant & Prepared',
  STATIONERY: 'Stationery',
  MEAT: 'Meat & Poultry',
  OTHER: 'Other',
};

export const SHOP_TO_PRODUCT_CATEGORIES: Record<ShopCategory, ProductCategory[]> = {
  GROCERY: [
    'GROCERY',
    'FRUITS_VEGETABLES',
    'DAIRY',
    'BEVERAGES',
    'SNACKS',
    'PERSONAL_CARE',
    'OTHER',
  ],
  RESTAURANT: [
    'RESTAURANT',
    'BEVERAGES',
    'SNACKS',
    'BAKERY',
    'OTHER',
  ],
  PHARMACY: [
    'MEDICINE',
    'PERSONAL_CARE',
    'BEVERAGES',
    'OTHER',
  ],
  BAKERY: [
    'BAKERY',
    'SNACKS',
    'BEVERAGES',
    'DAIRY',
    'OTHER',
  ],
  STATIONERY: [
    'STATIONERY',
    'OTHER',
  ],
  MEAT_SHOP: [
    'MEAT',
    'GROCERY',
    'OTHER',
  ],
  OTHER: [
    'GROCERY',
    'FRUITS_VEGETABLES',
    'DAIRY',
    'BEVERAGES',
    'SNACKS',
    'MEDICINE',
    'PERSONAL_CARE',
    'BAKERY',
    'RESTAURANT',
    'STATIONERY',
    'MEAT',
    'OTHER',
  ],
};

export const getRelevantProductCategories = (
  shopCategory?: ShopCategory | string | null
): ProductCategory[] => {
  if (!shopCategory) return PRODUCT_CATEGORIES;
  const upper = shopCategory.toUpperCase() as ShopCategory;
  return SHOP_TO_PRODUCT_CATEGORIES[upper] || PRODUCT_CATEGORIES;
};

export interface Product {
  id: string;
  shopId: string;
  shopName?: string;
  name: string;
  description?: string;
  price: number;
  category: ProductCategory;
  imageUrl?: string;
  localImageUrl?: string;
  altImageUrl?: string;
  available: boolean;
  stockQuantity: number;
  unit?: string;
  preparationTimeMinutes?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateProductPayload {
  name: string;
  description?: string;
  price: number;
  category: ProductCategory;
  imageUrl?: string;
  altImageUrl?: string;
  stockQuantity: number;
  unit?: string;
  available?: boolean;
  preparationTimeMinutes?: number;
}

export interface UpdateProductPayload {
  name?: string;
  description?: string;
  price?: number;
  category?: ProductCategory;
  imageUrl?: string;
  altImageUrl?: string;
  available?: boolean;
  stockQuantity?: number;
  unit?: string;
  preparationTimeMinutes?: number;
}

export type ProductAvailabilityFilter = 'ALL' | 'AVAILABLE' | 'UNAVAILABLE';
export type ProductStockFilter = 'ALL' | 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK';
export type ProductSortOption =
  | 'NAME_ASC'
  | 'NAME_DESC'
  | 'PRICE_ASC'
  | 'PRICE_DESC'
  | 'STOCK_ASC'
  | 'STOCK_DESC'
  | 'NEWEST';
