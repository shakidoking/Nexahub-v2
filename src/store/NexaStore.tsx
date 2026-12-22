import React, { createContext, useContext, useMemo, useState } from 'react';
import {
  INITIAL_COMMUNITIES,
  INITIAL_LISTINGS,
  INITIAL_NOTIFICATIONS,
  INITIAL_PRODUCTS,
  INITIAL_THREADS,
} from '../data/mockData';
import { getPalette, Palette, ThemeMode } from '../theme';
import {
  AppNotification,
  BroadArea,
  ChatThread,
  EscrowBooking,
  HomeListing,
  PaidCommunity,
  Product,
  ShopOrder,
  UserRole,
} from '../types';

export type OnboardingStage =
  | 'welcome'
  | 'auth'
  | 'verify_phone'
  | 'role'
  | 'role_details'
  | 'area'
  | 'ready';

export interface RoleDetails {
  businessOrHandle: string;
  sourceOrCategory: string;
  locationDetail: string;
  idNumber: string;
}

const KENYA_PHONE_REGEX = /(?:\+?254|0)[17]\d{2}[\s-]?\d{3}[\s-]?\d{3}/g;

const randomPin = () => String(Math.floor(1000 + Math.random() * 9000));

interface NexaContextValue {
  // Theme (Light default!)
  themeMode: ThemeMode;
  palette: Palette;
  toggleTheme: () => void;

  // Onboarding & session
  stage: OnboardingStage;
  setStage: (s: OnboardingStage) => void;
  userName: string;
  setUserName: (n: string) => void;
  userPhone: string;
  setUserPhone: (p: string) => void;
  role: UserRole;
  setRole: (r: UserRole) => void;
  roleDetails: RoleDetails;
  setRoleDetails: (d: RoleDetails) => void;
  preferredAreas: BroadArea[];
  togglePreferredArea: (a: BroadArea) => void;
  payoutDestination: 'M-Pesa' | 'Nexa Wallet';
  setPayoutDestination: (d: 'M-Pesa' | 'Nexa Wallet') => void;
  walletBalance: number;
  scoutListingsCount: number;
  logout: () => void;

  // Data
  listings: HomeListing[];
  products: Product[];
  communities: PaidCommunity[];
  threads: ChatThread[];
  notifications: AppNotification[];
  bookings: EscrowBooking[];
  orders: ShopOrder[];

  // Engagement sets
  starredIds: string[];
  savedIds: string[];
  followingIds: string[];
  unlockedIds: string[];
  joinedCommunityIds: string[];
  flaggedIds: string[];

  // Actions
  toggleStar: (listingId: string) => void;
  toggleSave: (listingId: string) => void;
  toggleFollow: (ownerId: string) => void;
  unlockLocation: (listingId: string) => { ok: boolean; message: string };
  flagListing: (listingId: string) => { paused: boolean; refunded: number };
  toggleAvailability: (listingId: string) => void;
  createBooking: (
    listingId: string,
    scheduledFor: string
  ) => { ok: boolean; booking?: EscrowBooking; message: string };
  releaseCheckInPin: (bookingId: string, pin: string) => { ok: boolean; message: string };
  joinCommunity: (communityId: string) => { ok: boolean; message: string };
  createShopOrder: (
    productId: string
  ) => { ok: boolean; order?: ShopOrder; message: string };
  confirmDeliveryCode: (orderId: string, code: string) => { ok: boolean; message: string };
  sendChatMessage: (threadId: string, text: string) => { masked: boolean };
  openOrFindThread: (opts: {
    channel: 'home' | 'shop';
    title: string;
    subtitle: string;
    counterpartName: string;
    counterpartRole: UserRole;
    verified: boolean;
  }) => string;
  addListing: (
    listing: Omit<
      HomeListing,
      'id' | 'stars' | 'availability' | 'lastHeartbeatDaysAgo' | 'flagCount'
    >
  ) => { ok: boolean; upgraded?: boolean; message: string };
  addProduct: (product: Omit<Product, 'id' | 'rating'>) => { ok: boolean; message: string };
}

const NexaContext = createContext<NexaContextValue | null>(null);

export const NexaProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Default to LIGHT mode per Dave's preference
  const [themeMode, setThemeMode] = useState<ThemeMode>('light');
  const palette = useMemo(() => getPalette(themeMode), [themeMode]);
  const toggleTheme = () => setThemeMode((m) => (m === 'light' ? 'dark' : 'light'));

  const [stage, setStage] = useState<OnboardingStage>('welcome');
  const [userName, setUserName] = useState('Dave');
  const [userPhone, setUserPhone] = useState('+254 712 345 678');
  const [role, setRole] = useState<UserRole>('seeker');
  const [roleDetails, setRoleDetails] = useState<RoleDetails>({
    businessOrHandle: '',
    sourceOrCategory: '',
    locationDetail: '',
    idNumber: '',
  });
  const [preferredAreas, setPreferredAreas] = useState<BroadArea[]>(['Githurai 44', 'Ruaraka']);
  const [payoutDestination, setPayoutDestination] = useState<'M-Pesa' | 'Nexa Wallet'>('M-Pesa');
  const [walletBalance, setWalletBalance] = useState(50000);
  const [scoutListingsCount, setScoutListingsCount] = useState(18);

  const [listings, setListings] = useState<HomeListing[]>(INITIAL_LISTINGS);
  const [products, setProducts] = useState<Product[]>(INITIAL_PRODUCTS);
  const [communities] = useState<PaidCommunity[]>(INITIAL_COMMUNITIES);
  const [threads, setThreads] = useState<ChatThread[]>(INITIAL_THREADS);
  const [notifications, setNotifications] = useState<AppNotification[]>(INITIAL_NOTIFICATIONS);
  const [bookings, setBookings] = useState<EscrowBooking[]>([]);
  const [orders, setOrders] = useState<ShopOrder[]>([]);

  const [starredIds, setStarredIds] = useState<string[]>(['home-1']);
  const [savedIds, setSavedIds] = useState<string[]>(['home-1', 'airbnb-1']);
  const [followingIds, setFollowingIds] = useState<string[]>(['scout-1']);
  const [unlockedIds, setUnlockedIds] = useState<string[]>(['home-3']);
  const [joinedCommunityIds, setJoinedCommunityIds] = useState<string[]>([]);
  const [flaggedIds, setFlaggedIds] = useState<string[]>([]);

  const logout = () => {
    setStage('auth');
  };

  const pushNotification = (
    channel: 'home' | 'shop' | 'system',
    title: string,
    body: string
  ) => {
    setNotifications((prev) => [
      { id: `n-${Date.now()}`, channel, title, body, timeAgo: 'Just now', read: false },
      ...prev,
    ]);
  };

  const togglePreferredArea = (area: BroadArea) => {
    setPreferredAreas((prev) =>
      prev.includes(area) ? prev.filter((a) => a !== area) : [...prev, area]
    );
  };

  const toggleStar = (listingId: string) => {
    const already = starredIds.includes(listingId);
    setStarredIds((prev) =>
      already ? prev.filter((id) => id !== listingId) : [...prev, listingId]
    );
    setListings((prev) =>
      prev.map((l) =>
        l.id === listingId ? { ...l, stars: Math.max(0, l.stars + (already ? -1 : 1)) } : l
      )
    );
  };

  const toggleSave = (listingId: string) => {
    setSavedIds((prev) =>
      prev.includes(listingId) ? prev.filter((id) => id !== listingId) : [...prev, listingId]
    );
  };

  const toggleFollow = (ownerId: string) => {
    setFollowingIds((prev) =>
      prev.includes(ownerId) ? prev.filter((id) => id !== ownerId) : [...prev, ownerId]
    );
  };

  const unlockLocation = (listingId: string) => {
    const target = listings.find((l) => l.id === listingId);
    if (!target) return { ok: false, message: 'Listing not found.' };
    if (unlockedIds.includes(listingId)) {
      return { ok: true, message: 'Location already unlocked.' };
    }
    if (target.unlockFee > walletBalance) {
      return { ok: false, message: 'Insufficient Nexa Wallet balance.' };
    }
    if (target.unlockFee > 0) {
      setWalletBalance((b) => b - target.unlockFee);
    }
    setUnlockedIds((prev) => [...prev, listingId]);
    pushNotification(
      'home',
      'Location Unlocked',
      target.unlockFee > 0
        ? `Unlocked ${target.buildingName} (${target.broadArea}) for KES ${target.unlockFee}.`
        : `${target.buildingName} exact GPS pin revealed free by the Landlord.`
    );
    return {
      ok: true,
      message:
        target.unlockFee > 0
          ? `Exact pin revealed! KES ${target.unlockFee} paid.`
          : 'Free Landlord GPS pin revealed!',
    };
  };

  const flagListing = (listingId: string) => {
    if (flaggedIds.includes(listingId)) {
      return { paused: false, refunded: 0 };
    }
    const target = listings.find((l) => l.id === listingId);
    if (!target) return { paused: false, refunded: 0 };
    const nextFlags = target.flagCount + 1;
    const shouldPause = nextFlags >= 2;
    const refunded =
      shouldPause && target.unlockFee > 0 && unlockedIds.includes(listingId)
        ? Math.round(target.unlockFee * 0.5)
        : 0;
    setFlaggedIds((prev) => [...prev, listingId]);
    setListings((prev) =>
      prev.map((l) =>
        l.id === listingId
          ? {
              ...l,
              flagCount: nextFlags,
              availability: shouldPause ? 'paused' : l.availability,
            }
          : l
      )
    );
    if (refunded > 0) {
      setWalletBalance((b) => b + refunded);
      pushNotification(
        'home',
        'Listing Paused • 50% Refunded',
        `${target.buildingName} reached 2 flags. KES ${refunded} (50%) returned to your Nexa Wallet.`
      );
    } else {
      pushNotification(
        'home',
        'Report Logged',
        `Flag recorded for ${target.buildingName} (${nextFlags}/2). A second flag pauses it and refunds 50%.`
      );
    }
    return { paused: shouldPause, refunded };
  };

  const toggleAvailability = (listingId: string) => {
    setListings((prev) =>
      prev.map((l) =>
        l.id === listingId
          ? {
              ...l,
              availability: l.availability === 'available' ? 'taken' : 'available',
              lastHeartbeatDaysAgo: 0,
            }
          : l
      )
    );
  };

  const createBooking = (listingId: string, scheduledFor: string) => {
    const target = listings.find((l) => l.id === listingId);
    if (!target) return { ok: false, message: 'Listing not found.' };
    const isAirbnb = target.kind === 'airbnb';
    const amount = isAirbnb
      ? (target.nightlyRate || 0) + (target.cleaningFee || 0)
      : target.viewingFee;
    if (amount > walletBalance) {
      return { ok: false, message: 'Insufficient Nexa Wallet balance.' };
    }
    setWalletBalance((b) => b - amount);
    const pin = randomPin();
    const booking: EscrowBooking = {
      id: `bk-${Date.now()}`,
      listingId: target.id,
      buildingName: target.buildingName,
      broadArea: target.broadArea,
      kind: isAirbnb ? 'airbnb' : 'viewing',
      scoutOrHostName: target.ownerName,
      scheduledFor,
      amountHeld: amount,
      checkInPin: pin,
      status: 'held',
    };
    setBookings((prev) => [booking, ...prev]);
    pushNotification(
      'home',
      isAirbnb ? 'Airbnb Held in Trusted Fund' : 'Viewing Held in Trusted Fund',
      `KES ${amount.toLocaleString()} held safely. Share Check-In PIN ${pin} only when you meet.`
    );
    return { ok: true, booking, message: `Check-In PIN ${pin} issued!` };
  };

  const releaseCheckInPin = (bookingId: string, pin: string) => {
    const b = bookings.find((x) => x.id === bookingId);
    if (!b) return { ok: false, message: 'Booking not found.' };
    if (b.checkInPin !== pin.trim()) {
      return { ok: false, message: 'Incorrect Check-In PIN. Funds remain held.' };
    }
    setBookings((prev) =>
      prev.map((x) => (x.id === bookingId ? { ...x, status: 'released' } : x))
    );
    pushNotification(
      'home',
      'Trusted Fund Released',
      `Check-In PIN confirmed for ${b.buildingName}. Funds released to ${b.scoutOrHostName}.`
    );
    return { ok: true, message: 'Check-In PIN verified! Trusted Fund released.' };
  };

  const joinCommunity = (communityId: string) => {
    const c = communities.find((x) => x.id === communityId);
    if (!c) return { ok: false, message: 'Community not found.' };
    if (joinedCommunityIds.includes(communityId)) {
      return { ok: true, message: 'Already a member.' };
    }
    if (c.monthlyFee > walletBalance) {
      return { ok: false, message: 'Insufficient Nexa Wallet balance.' };
    }
    setWalletBalance((b) => b - c.monthlyFee);
    setJoinedCommunityIds((prev) => [...prev, communityId]);
    const unlockedByComm = listings
      .filter((l) => l.ownerId === c.scoutId && l.broadArea === c.broadArea)
      .map((l) => l.id);
    setUnlockedIds((prev) => Array.from(new Set([...prev, ...unlockedByComm])));
    pushNotification(
      'home',
      `Joined ${c.name}`,
      `Paid KES ${c.monthlyFee}/mo. Exact locations inside ${c.broadArea} are now open to you.`
    );
    return { ok: true, message: `Welcome to ${c.name}!` };
  };

  const createShopOrder = (productId: string) => {
    const p = products.find((x) => x.id === productId);
    if (!p) return { ok: false, message: 'Product not found.' };
    const total = p.price + (p.deliveryType === 'flat' ? p.deliveryFee : 0);
    if (total > walletBalance) {
      return { ok: false, message: 'Insufficient Nexa Wallet balance.' };
    }
    setWalletBalance((b) => b - total);
    const code = randomPin();
    const order: ShopOrder = {
      id: `ord-${Date.now()}`,
      productId: p.id,
      productTitle: p.title,
      merchantName: p.merchantName,
      shopArea: p.shopArea,
      totalAmount: total,
      deliveryFee: p.deliveryType === 'flat' ? p.deliveryFee : 0,
      reservedAmount: Math.round(total * 0.5),
      deliveryCode: code,
      payoutDestination,
      status: 'in_transit',
    };
    setOrders((prev) => [order, ...prev]);
    pushNotification(
      'shop',
      'Order Held in Trusted Fund',
      `100% (KES ${total.toLocaleString()}) held. Merchant sees 50% Reserved. Share Delivery Code ${code} on arrival.`
    );
    return { ok: true, order, message: `Order placed! Delivery Code: ${code}` };
  };

  const confirmDeliveryCode = (orderId: string, code: string) => {
    const o = orders.find((x) => x.id === orderId);
    if (!o) return { ok: false, message: 'Order not found.' };
    if (o.deliveryCode !== code.trim()) {
      return { ok: false, message: 'Incorrect Delivery Code. Money stays protected.' };
    }
    setOrders((prev) =>
      prev.map((x) => (x.id === orderId ? { ...x, status: 'delivered' } : x))
    );
    pushNotification(
      'shop',
      'Delivery Code Verified',
      `100% released to ${o.merchantName} (${o.payoutDestination}).`
    );
    return { ok: true, message: `100% released to ${o.merchantName}!` };
  };

  const sendChatMessage = (threadId: string, rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed) return { masked: false };
    const hasPhone = KENYA_PHONE_REGEX.test(trimmed);
    const sanitized = trimmed.replace(KENYA_PHONE_REGEX, '[number hidden]');
    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    setThreads((prev) =>
      prev.map((t) => {
        if (t.id !== threadId) return t;
        const msgs = [
          ...t.messages,
          {
            id: `msg-${Date.now()}`,
            sender: 'me' as const,
            text: sanitized,
            timestamp: timeStr,
            maskedPhone: hasPhone,
          },
        ];
        if (hasPhone) {
          msgs.push({
            id: `sys-${Date.now()}`,
            sender: 'system' as const,
            text: 'Phone numbers cannot be shared in chat. Keep bookings inside Nexa Hub to retain Trusted Fund protection.',
            timestamp: timeStr,
          });
        }
        return { ...t, messages: msgs };
      })
    );
    return { masked: hasPhone };
  };

  const openOrFindThread: NexaContextValue['openOrFindThread'] = (opts) => {
    const existing = threads.find(
      (t) => t.channel === opts.channel && t.title === opts.title
    );
    if (existing) return existing.id;
    const newId = `th-${Date.now()}`;
    setThreads((prev) => [
      {
        id: newId,
        channel: opts.channel,
        title: opts.title,
        subtitle: opts.subtitle,
        counterpartName: opts.counterpartName,
        counterpartRole: opts.counterpartRole,
        verified: opts.verified,
        unread: 0,
        messages: [
          {
            id: `sys-init-${Date.now()}`,
            sender: 'system',
            text: 'No-Phone-Sharing Rule active. Ask if it is still available and agree on timing right here.',
            timestamp: 'Now',
          },
        ],
      },
      ...prev,
    ]);
    return newId;
  };

  const addListing: NexaContextValue['addListing'] = (incoming) => {
    const normalizedPlot = incoming.plotNumber.trim().toLowerCase();
    const existing = listings.find(
      (l) =>
        l.plotNumber.trim().toLowerCase() === normalizedPlot &&
        l.broadArea === incoming.broadArea
    );
    if (existing) {
      const existingTypes = new Set(existing.units.map((u) => u.type));
      const newUnits = incoming.units.filter((u) => !existingTypes.has(u.type));
      if (newUnits.length === 0) {
        return {
          ok: false,
          message: `Duplicate rejected: Plot ${incoming.plotNumber} already lists those unit types.`,
        };
      }
      setListings((prev) =>
        prev.map((l) =>
          l.id === existing.id
            ? { ...l, units: [...l.units, ...newUnits], lastHeartbeatDaysAgo: 0 }
            : l
        )
      );
      return {
        ok: true,
        upgraded: true,
        message: `Existing plot ${incoming.plotNumber} upgraded with ${newUnits
          .map((u) => u.type)
          .join(', ')}!`,
      };
    }

    const newItem: HomeListing = {
      ...incoming,
      id: `home-${Date.now()}`,
      stars: 0,
      availability: 'available',
      lastHeartbeatDaysAgo: 0,
      flagCount: 0,
    };
    setListings((prev) => [newItem, ...prev]);
    if (incoming.postedByRole === 'scout') {
      setScoutListingsCount((c) => Math.min(100, c + 1));
    }
    pushNotification(
      'home',
      'Listing Published',
      `${incoming.buildingName} (${incoming.broadArea}) is live.`
    );
    return { ok: true, message: `${incoming.buildingName} published!` };
  };

  const addProduct: NexaContextValue['addProduct'] = (incoming) => {
    const newItem: Product = {
      ...incoming,
      id: `prod-${Date.now()}`,
      rating: 5.0,
    };
    setProducts((prev) => [newItem, ...prev]);
    pushNotification(
      'shop',
      'Product Added to Shop',
      `${incoming.title} is now live with Trusted Fund protection.`
    );
    return { ok: true, message: `${incoming.title} published to Shop!` };
  };

  const value = useMemo<NexaContextValue>(
    () => ({
      themeMode,
      palette,
      toggleTheme,
      stage,
      setStage,
      userName,
      setUserName,
      userPhone,
      setUserPhone,
      role,
      setRole,
      roleDetails,
      setRoleDetails,
      preferredAreas,
      togglePreferredArea,
      payoutDestination,
      setPayoutDestination,
      walletBalance,
      scoutListingsCount,
      logout,
      listings,
      products,
      communities,
      threads,
      notifications,
      bookings,
      orders,
      starredIds,
      savedIds,
      followingIds,
      unlockedIds,
      joinedCommunityIds,
      flaggedIds,
      toggleStar,
      toggleSave,
      toggleFollow,
      unlockLocation,
      flagListing,
      toggleAvailability,
      createBooking,
      releaseCheckInPin,
      joinCommunity,
      createShopOrder,
      confirmDeliveryCode,
      sendChatMessage,
      openOrFindThread,
      addListing,
      addProduct,
    }),
    [
      themeMode,
      palette,
      stage,
      userName,
      userPhone,
      role,
      roleDetails,
      preferredAreas,
      payoutDestination,
      walletBalance,
      scoutListingsCount,
      listings,
      products,
      communities,
      threads,
      notifications,
      bookings,
      orders,
      starredIds,
      savedIds,
      followingIds,
      unlockedIds,
      joinedCommunityIds,
      flaggedIds,
    ]
  );

  return <NexaContext.Provider value={value}>{children}</NexaContext.Provider>;
};

export const useNexa = () => {
  const ctx = useContext(NexaContext);
  if (!ctx) throw new Error('useNexa must be used inside NexaProvider');
  return ctx;
};
