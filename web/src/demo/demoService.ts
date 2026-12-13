import {
  DEMO_PRODUCTS,
  DEMO_SHOP,
  INITIAL_DEMO_REVIEWS,
  makeProductArtwork,
  type DemoProduct,
  type DemoProductCategory,
  type DemoReview,
  type DemoShopInfo,
} from './demoShopData';

export type DemoOrderStatus =
  | 'PLACED'
  | 'ACCEPTED'
  | 'PREPARING'
  | 'READY_FOR_PICKUP'
  | 'COMPLETED'
  | 'REJECTED'
  | 'CANCELLED';

export interface DemoCartItem {
  product: DemoProduct;
  quantity: number;
}

export interface DemoPickupSlot {
  id: string;
  date: string;
  startTime: string;
  endTime: string;
  label: string;
  maxCapacity: number;
  bookedCount: number;
  enabled: boolean;
}

export interface DemoOrder {
  id: string;
  referenceCode: string;
  customerAlias: string;
  items: DemoCartItem[];
  subtotal: number;
  slotId: string;
  slotLabel: string;
  slotDate: string;
  status: DemoOrderStatus;
  demoOtp: string;
  queueNumber: number;
  reviewed?: boolean;
  reviewRating?: number;
  createdAt: string;
  updatedAt: string;
  isDemo: true;
}

export interface DemoLoyaltyState {
  points: number;
  rewardThreshold: number;
  rewardTitle: string;
  completedDemoOrders: number;
}

export interface DemoQueueEntry {
  orderId: string;
  referenceCode: string;
  queueNumber: number;
  queuePosition: number;
  slotLabel: string;
  status: DemoOrderStatus;
  estimatedWaitMinutes: number;
  customerAlias: string;
}

const KEYS = {
  SHOP: 'queueless_demo_shop_v2',
  PRODUCTS: 'queueless_demo_products_v2',
  SLOTS: 'queueless_demo_slots_v2',
  CART: 'queueless_demo_cart_v2',
  ORDERS: 'queueless_demo_orders_v2',
  REVIEWS: 'queueless_demo_reviews_v2',
  LOYALTY: 'queueless_demo_loyalty_v2',
} as const;

export const DEMO_STATE_EVENT = 'queueless:demo-state-updated';

export const DEMO_ORDER_STEPS: Array<{
  status: DemoOrderStatus;
  label: string;
  description: string;
}> = [
  { status: 'PLACED', label: 'Order placed', description: 'Incoming demo order awaiting shop' },
  { status: 'ACCEPTED', label: 'Accepted by shop', description: 'Confirmed by demo merchant' },
  { status: 'PREPARING', label: 'Preparing', description: 'Packing items for pickup' },
  { status: 'READY_FOR_PICKUP', label: 'Ready for pickup', description: 'Waiting at express counter' },
  { status: 'COMPLETED', label: 'Completed', description: 'Demo pickup verified & finished' },
];

function emitDemoUpdate(): void {
  window.dispatchEvent(new CustomEvent(DEMO_STATE_EVENT));
}

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = sessionStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeStorage<T>(key: string, value: T): void {
  try {
    sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
  emitDemoUpdate();
}

function randomInt(maxExclusive: number): number {
  const cryptoObj = globalThis.crypto;
  if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
    const arr = new Uint32Array(1);
    cryptoObj.getRandomValues(arr);
    return arr[0] % maxExclusive;
  }
  return Date.now() % maxExclusive;
}

function generateDemoRef(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 6; i++) {
    suffix += chars[randomInt(chars.length)];
  }
  return `DEMO-${suffix}`;
}

function generateDemoOtp(): string {
  return String(100000 + randomInt(900000));
}

export function formatTime24To12(time24: string): string {
  const [hStr, mStr] = time24.split(':');
  const h = parseInt(hStr || '0', 10);
  const m = (mStr || '00').slice(0, 2);
  const ampm = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 || 12;
  return `${h12}:${m} ${ampm}`;
}

function todayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function createInitialSlots(): DemoPickupSlot[] {
  const today = todayIsoDate();
  return [
    {
      id: 'demo-slot-1',
      date: today,
      startTime: '10:00',
      endTime: '10:30',
      label: '10:00 AM – 10:30 AM',
      maxCapacity: 5,
      bookedCount: 2,
      enabled: true,
    },
    {
      id: 'demo-slot-2',
      date: today,
      startTime: '10:30',
      endTime: '11:00',
      label: '10:30 AM – 11:00 AM',
      maxCapacity: 5,
      bookedCount: 5,
      enabled: true,
    },
    {
      id: 'demo-slot-3',
      date: today,
      startTime: '11:00',
      endTime: '11:30',
      label: '11:00 AM – 11:30 AM',
      maxCapacity: 8,
      bookedCount: 3,
      enabled: true,
    },
    {
      id: 'demo-slot-4',
      date: today,
      startTime: '16:00',
      endTime: '16:30',
      label: '4:00 PM – 4:30 PM',
      maxCapacity: 6,
      bookedCount: 1,
      enabled: true,
    },
  ];
}

function createInitialOrders(products: DemoProduct[], slots: DemoPickupSlot[]): DemoOrder[] {
  const now = Date.now();
  const p1 = products[0];
  const p2 = products[2];
  const p3 = products[6];
  const p4 = products[3];
  const slot1 = slots[0];
  const slot3 = slots[2];

  return [
    {
      id: 'demo-seed-order-1',
      referenceCode: 'DEMO-8421A9',
      customerAlias: 'Demo Visitor #1',
      items: [
        { product: p1, quantity: 2 },
        { product: p2, quantity: 1 },
      ],
      subtotal: p1.price * 2 + p2.price,
      slotId: slot1.id,
      slotLabel: slot1.label,
      slotDate: slot1.date,
      status: 'PLACED',
      demoOtp: '482910',
      queueNumber: 101,
      createdAt: new Date(now - 6 * 60_000).toISOString(),
      updatedAt: new Date(now - 6 * 60_000).toISOString(),
      isDemo: true,
    },
    {
      id: 'demo-seed-order-2',
      referenceCode: 'DEMO-7310K4',
      customerAlias: 'Demo Visitor #2',
      items: [
        { product: p3, quantity: 1 },
        { product: p4, quantity: 2 },
      ],
      subtotal: p3.price + p4.price * 2,
      slotId: slot3.id,
      slotLabel: slot3.label,
      slotDate: slot3.date,
      status: 'PREPARING',
      demoOtp: '719304',
      queueNumber: 102,
      createdAt: new Date(now - 18 * 60_000).toISOString(),
      updatedAt: new Date(now - 8 * 60_000).toISOString(),
      isDemo: true,
    },
    {
      id: 'demo-seed-order-3',
      referenceCode: 'DEMO-5192M2',
      customerAlias: 'Demo Visitor #3',
      items: [{ product: p2, quantity: 2 }],
      subtotal: p2.price * 2,
      slotId: slot1.id,
      slotLabel: slot1.label,
      slotDate: slot1.date,
      status: 'COMPLETED',
      demoOtp: '305812',
      queueNumber: 100,
      reviewed: true,
      reviewRating: 5,
      createdAt: new Date(now - 55 * 60_000).toISOString(),
      updatedAt: new Date(now - 35 * 60_000).toISOString(),
      isDemo: true,
    },
  ];
}

function ensureInitialized(): void {
  if (!sessionStorage.getItem(KEYS.SHOP)) {
    sessionStorage.setItem(KEYS.SHOP, JSON.stringify(DEMO_SHOP));
  }
  if (!sessionStorage.getItem(KEYS.PRODUCTS)) {
    sessionStorage.setItem(KEYS.PRODUCTS, JSON.stringify(DEMO_PRODUCTS));
  }
  if (!sessionStorage.getItem(KEYS.SLOTS)) {
    sessionStorage.setItem(KEYS.SLOTS, JSON.stringify(createInitialSlots()));
  }
  if (!sessionStorage.getItem(KEYS.ORDERS)) {
    const products = readStorage<DemoProduct[]>(KEYS.PRODUCTS, DEMO_PRODUCTS);
    const slots = readStorage<DemoPickupSlot[]>(KEYS.SLOTS, createInitialSlots());
    sessionStorage.setItem(KEYS.ORDERS, JSON.stringify(createInitialOrders(products, slots)));
  }
  if (!sessionStorage.getItem(KEYS.REVIEWS)) {
    sessionStorage.setItem(KEYS.REVIEWS, JSON.stringify(INITIAL_DEMO_REVIEWS));
  }
  if (!sessionStorage.getItem(KEYS.LOYALTY)) {
    const initialLoyalty: DemoLoyaltyState = {
      points: 120,
      rewardThreshold: 200,
      rewardTitle: '₹50 Demo Pickup Reward',
      completedDemoOrders: 1,
    };
    sessionStorage.setItem(KEYS.LOYALTY, JSON.stringify(initialLoyalty));
  }
}

export const demoService = {
  // ---------------- SHOP PROFILE ----------------
  getShop(): DemoShopInfo {
    ensureInitialized();
    const shop = readStorage<DemoShopInfo>(KEYS.SHOP, DEMO_SHOP);
    const reviews = this.getReviews();
    const avg =
      reviews.length > 0
        ? Math.round((reviews.reduce((s, r) => s + r.rating, 0) / reviews.length) * 10) / 10
        : 5.0;
    return {
      ...shop,
      rating: avg,
      reviewCount: reviews.length,
      reviews,
      openingHours: `${formatTime24To12(shop.openingTime)} – ${formatTime24To12(shop.closingTime)}`,
    };
  },

  updateShopProfile(updates: Partial<Pick<DemoShopInfo, 'name' | 'description' | 'phone' | 'address' | 'categoryLabel' | 'openingTime' | 'closingTime' | 'isOpen'>>): DemoShopInfo {
    ensureInitialized();
    const current = readStorage<DemoShopInfo>(KEYS.SHOP, DEMO_SHOP);
    const next: DemoShopInfo = {
      ...current,
      ...updates,
    };
    next.openingHours = `${formatTime24To12(next.openingTime)} – ${formatTime24To12(next.closingTime)}`;
    writeStorage(KEYS.SHOP, next);
    return this.getShop();
  },

  // ---------------- PRODUCTS ----------------
  getProducts(): DemoProduct[] {
    ensureInitialized();
    return readStorage<DemoProduct[]>(KEYS.PRODUCTS, DEMO_PRODUCTS);
  },

  addProduct(input: {
    name: string;
    description: string;
    category: DemoProductCategory;
    price: number;
    unitLabel: string;
    stockQuantity: number;
    prepMinutes?: number;
  }): DemoProduct {
    const products = this.getProducts();
    const created: DemoProduct = {
      id: `demo-prod-${Date.now()}`,
      name: input.name.trim(),
      description: input.description.trim() || 'Sample demo product item.',
      category: input.category,
      price: Math.max(1, Number(input.price)),
      unitLabel: input.unitLabel.trim() || '1 unit',
      imageUrl: makeProductArtwork('#F0FDF4', '#16A34A', '🛍️', input.name.trim().slice(0, 18)),
      inStock: input.stockQuantity > 0,
      stockQuantity: Math.max(0, Math.floor(input.stockQuantity)),
      available: true,
      prepMinutes: input.prepMinutes ?? 5,
    };
    writeStorage(KEYS.PRODUCTS, [created, ...products]);
    return created;
  },

  updateProduct(productId: string, patch: Partial<DemoProduct>): DemoProduct[] {
    const products = this.getProducts().map((p) => {
      if (p.id !== productId) return p;
      const stockQuantity = patch.stockQuantity !== undefined ? Math.max(0, Math.floor(patch.stockQuantity)) : p.stockQuantity;
      return {
        ...p,
        ...patch,
        stockQuantity,
        inStock: stockQuantity > 0,
      };
    });
    writeStorage(KEYS.PRODUCTS, products);
    return products;
  },

  deleteProduct(productId: string): DemoProduct[] {
    const products = this.getProducts().filter((p) => p.id !== productId);
    writeStorage(KEYS.PRODUCTS, products);
    // Also remove deleted product from demo cart if present
    const cartRaw = readStorage<Array<{ productId: string; quantity: number }>>(KEYS.CART, []);
    writeStorage(
      KEYS.CART,
      cartRaw.filter((c) => c.productId !== productId)
    );
    return products;
  },

  // ---------------- PICKUP SLOTS ----------------
  getPickupSlots(): DemoPickupSlot[] {
    ensureInitialized();
    return readStorage<DemoPickupSlot[]>(KEYS.SLOTS, createInitialSlots());
  },

  createPickupSlot(input: {
    date: string;
    startTime: string;
    endTime: string;
    maxCapacity: number;
  }): DemoPickupSlot {
    if (!input.date || !input.startTime || !input.endTime) {
      throw new Error('Date, start time, and end time are required.');
    }
    if (input.startTime >= input.endTime) {
      throw new Error('Start time must be earlier than end time.');
    }
    if (input.maxCapacity < 1) {
      throw new Error('Maximum capacity must be at least 1.');
    }

    const slots = this.getPickupSlots();
    const created: DemoPickupSlot = {
      id: `demo-slot-${Date.now()}`,
      date: input.date,
      startTime: input.startTime,
      endTime: input.endTime,
      label: `${formatTime24To12(input.startTime)} – ${formatTime24To12(input.endTime)}`,
      maxCapacity: Math.floor(input.maxCapacity),
      bookedCount: 0,
      enabled: true,
    };
    writeStorage(KEYS.SLOTS, [...slots, created]);
    return created;
  },

  updatePickupSlot(
    slotId: string,
    patch: { date?: string; startTime?: string; endTime?: string; maxCapacity?: number; enabled?: boolean }
  ): DemoPickupSlot[] {
    const slots = this.getPickupSlots();
    const updated = slots.map((slot) => {
      if (slot.id !== slotId) return slot;
      const startTime = patch.startTime ?? slot.startTime;
      const endTime = patch.endTime ?? slot.endTime;
      if (startTime >= endTime) {
        throw new Error('Start time must be earlier than end time.');
      }
      const nextCap = patch.maxCapacity !== undefined ? Math.floor(patch.maxCapacity) : slot.maxCapacity;
      if (nextCap < slot.bookedCount) {
        throw new Error(`Capacity cannot be lower than current bookings (${slot.bookedCount}).`);
      }
      return {
        ...slot,
        date: patch.date ?? slot.date,
        startTime,
        endTime,
        label: `${formatTime24To12(startTime)} – ${formatTime24To12(endTime)}`,
        maxCapacity: nextCap,
        enabled: patch.enabled ?? slot.enabled,
      };
    });
    writeStorage(KEYS.SLOTS, updated);
    return updated;
  },

  deletePickupSlot(slotId: string): DemoPickupSlot[] {
    const slots = this.getPickupSlots();
    const target = slots.find((s) => s.id === slotId);
    if (!target) return slots;
    if (target.bookedCount > 0) {
      throw new Error('Cannot delete a pickup slot that already has bookings. Disable it instead.');
    }
    const next = slots.filter((s) => s.id !== slotId);
    writeStorage(KEYS.SLOTS, next);
    return next;
  },

  // ---------------- CART ----------------
  getCart(): DemoCartItem[] {
    const products = this.getProducts();
    const stored = readStorage<Array<{ productId: string; quantity: number }>>(KEYS.CART, []);
    return stored
      .map((entry) => {
        const product = products.find((p) => p.id === entry.productId && p.available && p.inStock);
        return product && entry.quantity > 0 ? { product, quantity: Math.min(entry.quantity, product.stockQuantity) } : null;
      })
      .filter((item): item is DemoCartItem => item !== null);
  },

  getCartCount(): number {
    return this.getCart().reduce((sum, item) => sum + item.quantity, 0);
  },

  getCartSubtotal(): number {
    return this.getCart().reduce((sum, item) => sum + item.product.price * item.quantity, 0);
  },

  addToCart(productId: string, quantity = 1): DemoCartItem[] {
    const products = this.getProducts();
    const product = products.find((p) => p.id === productId);
    if (!product || !product.available || !product.inStock) {
      return this.getCart();
    }

    const cart = this.getCart();
    const existing = cart.find((item) => item.product.id === productId);
    const maxAllowed = Math.min(20, product.stockQuantity);
    if (existing) {
      existing.quantity = Math.min(maxAllowed, existing.quantity + quantity);
    } else {
      cart.push({ product, quantity: Math.max(1, Math.min(maxAllowed, quantity)) });
    }
    writeStorage(
      KEYS.CART,
      cart.map((c) => ({ productId: c.product.id, quantity: c.quantity }))
    );
    return cart;
  },

  updateQuantity(productId: string, quantity: number): DemoCartItem[] {
    const cart = this.getCart()
      .map((item) =>
        item.product.id === productId
          ? { ...item, quantity: Math.max(0, Math.min(item.product.stockQuantity, Math.min(20, quantity))) }
          : item
      )
      .filter((item) => item.quantity > 0);

    writeStorage(
      KEYS.CART,
      cart.map((c) => ({ productId: c.product.id, quantity: c.quantity }))
    );
    return cart;
  },

  removeFromCart(productId: string): DemoCartItem[] {
    return this.updateQuantity(productId, 0);
  },

  clearCart(): void {
    writeStorage(KEYS.CART, []);
  },

  // ---------------- ORDERS & TWO-SIDED CAPACITY ----------------
  getOrders(): DemoOrder[] {
    ensureInitialized();
    return readStorage<DemoOrder[]>(KEYS.ORDERS, []);
  },

  getOrderById(orderId: string): DemoOrder | null {
    return this.getOrders().find((o) => o.id === orderId) || null;
  },

  placeDemoOrder(slotId: string): DemoOrder {
    const shop = this.getShop();
    if (!shop.isOpen) {
      throw new Error('This demo shop is currently marked closed in Shop Owner Profile.');
    }

    const items = this.getCart();
    if (items.length === 0) {
      throw new Error('Your demo cart is empty.');
    }

    // Re-read latest slots right before booking to prevent overbooking
    const slots = this.getPickupSlots();
    const slotIdx = slots.findIndex((s) => s.id === slotId);
    if (slotIdx === -1) {
      throw new Error('Selected pickup slot no longer exists.');
    }

    const slot = slots[slotIdx];
    if (!slot.enabled) {
      throw new Error('This pickup slot was disabled by the shop owner. Please choose another slot.');
    }
    if (slot.bookedCount >= slot.maxCapacity) {
      throw new Error('This pickup slot just reached full capacity. Please select another available slot.');
    }

    // Atomically increment slot booking count
    const updatedSlots = slots.map((s, i) =>
      i === slotIdx ? { ...s, bookedCount: s.bookedCount + 1 } : s
    );
    writeStorage(KEYS.SLOTS, updatedSlots);

    const existingOrders = this.getOrders();
    const nextQueueNum =
      existingOrders.reduce((max, o) => Math.max(max, o.queueNumber || 100), 100) + 1;

    const subtotal = items.reduce((sum, i) => sum + i.product.price * i.quantity, 0);
    const nowIso = new Date().toISOString();

    const order: DemoOrder = {
      id: `demo-order-${Date.now()}`,
      referenceCode: generateDemoRef(),
      customerAlias: `Demo Visitor #${existingOrders.length + 1}`,
      items,
      subtotal,
      slotId: slot.id,
      slotLabel: slot.label,
      slotDate: slot.date,
      status: 'PLACED',
      demoOtp: generateDemoOtp(),
      queueNumber: nextQueueNum,
      createdAt: nowIso,
      updatedAt: nowIso,
      isDemo: true,
    };

    writeStorage(KEYS.ORDERS, [order, ...existingOrders]);
    this.clearCart();
    return order;
  },

  updateOrderStatus(orderId: string, nextStatus: DemoOrderStatus): DemoOrder | null {
    const orders = this.getOrders();
    const target = orders.find((o) => o.id === orderId);
    if (!target) return null;

    // Release slot capacity if a non-rejected/non-cancelled order is rejected or cancelled
    const wasActive =
      target.status !== 'REJECTED' &&
      target.status !== 'CANCELLED' &&
      target.status !== 'COMPLETED';
    if (wasActive && (nextStatus === 'REJECTED' || nextStatus === 'CANCELLED')) {
      const slots = this.getPickupSlots().map((s) =>
        s.id === target.slotId && s.bookedCount > 0
          ? { ...s, bookedCount: s.bookedCount - 1 }
          : s
      );
      writeStorage(KEYS.SLOTS, slots);
    }

    // Award simulated loyalty points when marked COMPLETED
    if (target.status !== 'COMPLETED' && nextStatus === 'COMPLETED') {
      const loyalty = this.getLoyalty();
      const earned = Math.max(10, Math.round(target.subtotal / 10));
      writeStorage(KEYS.LOYALTY, {
        ...loyalty,
        points: loyalty.points + earned,
        completedDemoOrders: loyalty.completedDemoOrders + 1,
      });
    }

    let updatedOrder: DemoOrder | null = null;
    const nextOrders = orders.map((order) => {
      if (order.id !== orderId) return order;
      updatedOrder = {
        ...order,
        status: nextStatus,
        updatedAt: new Date().toISOString(),
      };
      return updatedOrder;
    });

    writeStorage(KEYS.ORDERS, nextOrders);
    return updatedOrder;
  },

  advanceOrderStatus(orderId: string): DemoOrder | null {
    const order = this.getOrderById(orderId);
    if (!order) return null;
    const idx = DEMO_ORDER_STEPS.findIndex((s) => s.status === order.status);
    if (idx < 0 || idx >= DEMO_ORDER_STEPS.length - 1) return order;
    return this.updateOrderStatus(orderId, DEMO_ORDER_STEPS[idx + 1].status);
  },

  // ---------------- QUEUE MANAGEMENT ----------------
  getActiveQueue(): DemoQueueEntry[] {
    const activeOrders = this.getOrders()
      .filter(
        (o) =>
          o.status === 'PLACED' ||
          o.status === 'ACCEPTED' ||
          o.status === 'PREPARING' ||
          o.status === 'READY_FOR_PICKUP'
      )
      .sort((a, b) => a.queueNumber - b.queueNumber);

    return activeOrders.map((order, idx) => {
      const position = idx + 1;
      const estimatedWaitMinutes =
        order.status === 'READY_FOR_PICKUP'
          ? 0
          : order.status === 'PREPARING'
            ? Math.max(3, position * 3)
            : position * 5 + 3;

      return {
        orderId: order.id,
        referenceCode: order.referenceCode,
        queueNumber: order.queueNumber,
        queuePosition: position,
        slotLabel: order.slotLabel,
        status: order.status,
        estimatedWaitMinutes,
        customerAlias: order.customerAlias,
      };
    });
  },

  // ---------------- REVIEWS & LOYALTY ----------------
  getReviews(): DemoReview[] {
    ensureInitialized();
    return readStorage<DemoReview[]>(KEYS.REVIEWS, INITIAL_DEMO_REVIEWS);
  },

  submitDemoReview(orderId: string, rating: number, comment?: string): void {
    const reviews = this.getReviews();
    const newReview: DemoReview = {
      id: `demo-rev-${Date.now()}`,
      customerName: 'You (Demo Visitor)',
      rating: Math.max(1, Math.min(5, rating)),
      comment: comment?.trim() || 'Rated in interactive QueueLess Demo Mode.',
      relativeTime: 'Just now (Demo)',
    };
    writeStorage(KEYS.REVIEWS, [newReview, ...reviews]);

    const nextOrders = this.getOrders().map((o) =>
      o.id === orderId ? { ...o, reviewed: true, reviewRating: rating } : o
    );
    writeStorage(KEYS.ORDERS, nextOrders);
  },

  getLoyalty(): DemoLoyaltyState {
    ensureInitialized();
    return readStorage<DemoLoyaltyState>(KEYS.LOYALTY, {
      points: 120,
      rewardThreshold: 200,
      rewardTitle: '₹50 Demo Pickup Reward',
      completedDemoOrders: 1,
    });
  },

  // ---------------- RESET ----------------
  resetAllDemoData(): void {
    Object.values(KEYS).forEach((k) => {
      try {
        sessionStorage.removeItem(k);
      } catch {
        // Ignore
      }
    });
    ensureInitialized();
    emitDemoUpdate();
  },

  clearDemoSession(): void {
    this.resetAllDemoData();
  },
};
