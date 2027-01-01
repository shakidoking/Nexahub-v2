import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  INITIAL_COMMUNITIES,
  INITIAL_LISTINGS,
  INITIAL_NOTIFICATIONS,
  INITIAL_PRODUCTS,
  INITIAL_THREADS,
} from '../data/mockData';
import {
  createBookingHold,
  createShopOrder as createShopOrderApi,
  deliverShopOrder as deliverShopOrderApi,
  fetchListingDetail,
  fetchLiveListings,
  fetchProducts,
  fetchServices,
  hydrateAuthSession,
  isApiConfigured,
  logoutApi,
  sendChatMessage as sendChatMessageApi,
  unlockListing,
} from '../services/apiClient';
import { mockAdapter } from '../services/mockAdapter';
import { getPalette, Palette, ThemeMode } from '../theme';
import {
  AppNotification,
  BroadArea,
  CartItem,
  ChatThread,
  EscrowBooking,
  HomeListing,
  Offer,
  PaidCommunity,
  Place,
  Product,
  ServiceListing,
  ShopOrder,
  UserPreferences,
  UserRole,
  UserSettings,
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

const STORAGE_KEY = 'nexahub.settings.v1';

const DEFAULT_USER_SETTINGS: UserSettings = {
  account: {
    name: 'Dave',
    phone: '+254 712 345 678',
    username: 'dave',
    bio: 'Finding real homes & trusted local deals in Nairobi.',
    avatarUri: null,
    bannerUri: null,
    bannerPresetId: 'violet_teal',
    homeArea: 'Githurai 44',
    activeRole: 'seeker',
  },
  wallet: {
    balance: mockAdapter.booking.rules.demoWalletStartBalance,
    payoutDestination: 'M-Pesa',
  },
  preferences: {
    preferredAreas: ['Githurai 44', 'Ruaraka'],
    minRent: null,
    maxRent: 15000,
    preferredUnit: 'All',
    moveInTiming: 'This Month',
  },
  appearance: {
    themeMode: 'light',
    texture: 'default',
  },
  notifications: {
    bookings: true,
    chats: true,
    offers: false,
  },
  privacy: {
    privateProfile: false,
    allowMessagesFrom: 'Verified Only',
    blockedIds: [],
  },
  device: {
    dataSaver: false,
  },
};

const randomPin = () => String(Math.floor(1000 + Math.random() * 9000));

interface NexaContextValue {
  // Theme (Light default!)
  themeMode: ThemeMode;
  palette: Palette;
  toggleTheme: () => void;

  // Unified persisted settings model
  userSettings: UserSettings;
  updateUserSettings: (patch: {
    account?: Partial<UserSettings['account']>;
    wallet?: Partial<UserSettings['wallet']>;
    preferences?: Partial<UserSettings['preferences']>;
    appearance?: Partial<UserSettings['appearance']>;
    notifications?: Partial<UserSettings['notifications']>;
    privacy?: Partial<UserSettings['privacy']>;
    device?: Partial<UserSettings['device']>;
  }) => void;
  isHydrated: boolean;

  // Onboarding & session
  stage: OnboardingStage;
  setStage: (s: OnboardingStage) => void;
  isGuest: boolean;
  enterAsGuest: () => void;
  guestPrompt: { visible: boolean; actionLabel: string };
  requireAuth: (actionLabel: string, onAuthed?: () => void) => boolean;
  dismissGuestPrompt: () => void;
  signInFromGuestPrompt: () => void;
  dataSaver: boolean;
  toggleDataSaver: () => void;
  userPrefs: UserPreferences;
  updateUserPrefs: (patch: Partial<UserPreferences>) => void;
  resetUserPrefs: () => void;
  activatedRoles: UserRole[];
  activateRole: (r: UserRole) => void;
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
  isRefreshing: boolean;
  refreshCatalog: () => Promise<void>;
  places: Place[];
  offers: Offer[];
  products: Product[];
  services: ServiceListing[];
  addService: (service: Omit<ServiceListing, 'id' | 'rating'>) => { ok: boolean; message: string };
  cartItems: CartItem[];
  savedProductIds: string[];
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
  flagListing: (listingId: string, reason?: string, note?: string) => { paused: boolean; refunded: number };
  toggleAvailability: (listingId: string) => void;
  createBooking: (
    listingId: string,
    scheduledFor: string
  ) => { ok: boolean; booking?: EscrowBooking; message: string };
  requestViewingWithHold: (
    listingId: string,
    scheduledFor: string
  ) => { ok: boolean; threadId?: string; booking?: EscrowBooking; message: string };
  acceptBookingRequest: (bookingId: string) => { ok: boolean; message: string };
  adjustBookingRequest: (
    bookingId: string,
    newDate: string,
    newTotalFee: number,
    note?: string
  ) => { ok: boolean; message: string };
  declineBookingRequest: (bookingId: string) => { ok: boolean; refunded: number; message: string };
  payBookingBalance: (bookingId: string) => { ok: boolean; message: string };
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
  addToCart: (productId: string) => { ok: boolean; message: string };
  removeFromCart: (productId: string) => { ok: boolean; message: string };
  getCartItem: (productId: string) => { item: CartItem | null; product: Product | null };
  toggleSaveProduct: (productId: string) => { ok: boolean; message: string };
  isProductSaved: (productId: string) => boolean;
  bookService: (productId: string, scheduledFor?: string) => { ok: boolean; order?: ShopOrder; message: string };
}

const NexaContext = createContext<NexaContextValue | null>(null);

export const NexaProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Single source of truth for all user settings, theme, role, wallet, prefs & toggles
  const [userSettings, setUserSettings] = useState<UserSettings>(DEFAULT_USER_SETTINGS);
  const [isHydrated, setIsHydrated] = useState(false);
  const [stage, setStage] = useState<OnboardingStage>('welcome');
  const [isGuest, setIsGuest] = useState(false);
  const [activatedRoles, setActivatedRoles] = useState<UserRole[]>(['seeker']);
  const [guestPrompt, setGuestPrompt] = useState<{ visible: boolean; actionLabel: string }>({
    visible: false,
    actionLabel: 'continue',
  });
  const [pendingGuestCallback, setPendingGuestCallback] = useState<(() => void) | null>(null);

  const updateUserSettings: NexaContextValue['updateUserSettings'] = (patch) => {
    setUserSettings((prev) => ({
      account: patch.account ? { ...prev.account, ...patch.account } : prev.account,
      wallet: patch.wallet ? { ...prev.wallet, ...patch.wallet } : prev.wallet,
      preferences: patch.preferences ? { ...prev.preferences, ...patch.preferences } : prev.preferences,
      appearance: patch.appearance ? { ...prev.appearance, ...patch.appearance } : prev.appearance,
      notifications: patch.notifications ? { ...prev.notifications, ...patch.notifications } : prev.notifications,
      privacy: patch.privacy ? { ...prev.privacy, ...patch.privacy } : prev.privacy,
      device: patch.device ? { ...prev.device, ...patch.device } : prev.device,
    }));
  };

  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (!alive || !raw) return;
        const parsed = JSON.parse(raw) as {
          userSettings?: Partial<UserSettings>;
          stage?: OnboardingStage;
          isGuest?: boolean;
          activatedRoles?: UserRole[];
        };
        if (parsed.userSettings) {
          setUserSettings((prev) => ({
            account: { ...prev.account, ...parsed.userSettings?.account },
            wallet: { ...prev.wallet, ...parsed.userSettings?.wallet },
            preferences: { ...prev.preferences, ...parsed.userSettings?.preferences },
            appearance: { ...prev.appearance, ...parsed.userSettings?.appearance },
            notifications: { ...prev.notifications, ...parsed.userSettings?.notifications },
            privacy: { ...prev.privacy, ...parsed.userSettings?.privacy },
            device: { ...prev.device, ...parsed.userSettings?.device },
          }));
        }
        if (parsed.stage) setStage(parsed.stage);
        if (typeof parsed.isGuest === 'boolean') setIsGuest(parsed.isGuest);
        if (Array.isArray(parsed.activatedRoles) && parsed.activatedRoles.length > 0) {
          setActivatedRoles(parsed.activatedRoles);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (alive) setIsHydrated(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!isHydrated) return;
    AsyncStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ userSettings, stage, isGuest, activatedRoles })
    ).catch(() => {});
  }, [isHydrated, userSettings, stage, isGuest, activatedRoles]);

  const themeMode = userSettings.appearance.themeMode;
  const palette = useMemo(() => getPalette(themeMode), [themeMode]);
  const toggleTheme = () =>
    updateUserSettings({
      appearance: { themeMode: themeMode === 'light' ? 'dark' : 'light' },
    });

  const dataSaver = userSettings.device.dataSaver;
  const toggleDataSaver = () =>
    updateUserSettings({ device: { dataSaver: !dataSaver } });

  const userPrefs = userSettings.preferences;
  const updateUserPrefs = (patch: Partial<UserPreferences>) =>
    updateUserSettings({ preferences: patch });
  const resetUserPrefs = () =>
    updateUserSettings({
      preferences: {
        preferredAreas: [],
        minRent: null,
        maxRent: null,
        preferredUnit: 'All',
        moveInTiming: 'Flexible',
      },
    });

  const userName = userSettings.account.name;
  const setUserName = (name: string) => updateUserSettings({ account: { name } });
  const userPhone = userSettings.account.phone;
  const setUserPhone = (phone: string) => updateUserSettings({ account: { phone } });
  const role = userSettings.account.activeRole;
  const setRole = (activeRole: UserRole) => updateUserSettings({ account: { activeRole } });
  const activateRole = (r: UserRole) => {
    setActivatedRoles((prev) => mockAdapter.profile.activateRole(prev, r));
    setRole(r);
  };
  const [roleDetails, setRoleDetails] = useState<RoleDetails>({
    businessOrHandle: '',
    sourceOrCategory: '',
    locationDetail: '',
    idNumber: '',
  });
  const preferredAreas = userSettings.preferences.preferredAreas;
  const payoutDestination = userSettings.wallet.payoutDestination;
  const setPayoutDestination = (dest: 'M-Pesa' | 'Nexa Wallet') =>
    updateUserSettings({ wallet: { payoutDestination: dest } });
  const walletBalance = userSettings.wallet.balance;
  const setWalletBalance = (updater: (b: number) => number) =>
    setUserSettings((prev) => ({
      ...prev,
      wallet: { ...prev.wallet, balance: updater(prev.wallet.balance) },
    }));
  const [scoutListingsCount, setScoutListingsCount] = useState(18);

  const [listings, setListings] = useState<HomeListing[]>(INITIAL_LISTINGS);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const refreshCatalog = async () => {
    setIsRefreshing(true);
    try {
      const [liveListings, liveProducts, liveServices] = await Promise.all([
        fetchLiveListings(),
        fetchProducts(),
        fetchServices(),
      ]);
      if (liveListings && liveListings.length > 0) setListings(liveListings);
      if (liveProducts && liveProducts.length > 0) setProducts(liveProducts);
      if (liveServices && liveServices.length > 0) setServices(liveServices);
    } finally {
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    let active = true;
    void hydrateAuthSession();
    Promise.all([fetchLiveListings(), fetchProducts(), fetchServices()]).then(
      ([liveListings, liveProducts, liveServices]) => {
        if (!active) return;
        if (liveListings && liveListings.length > 0) setListings(liveListings);
        if (liveProducts && liveProducts.length > 0) setProducts(liveProducts);
        if (liveServices && liveServices.length > 0) setServices(liveServices);
      }
    );
    return () => {
      active = false;
    };
  }, []);
  const { places, offers } = useMemo(() => mockAdapter.places.mergeListingsToPlaces(listings), [listings]);
  const [products, setProducts] = useState<Product[]>(INITIAL_PRODUCTS);
  const [services, setServices] = useState<ServiceListing[]>([
    {
      id: 'svc-1',
      title: 'Move-Out Deep Cleaning',
      category: 'Cleaning',
      description: 'Full bedsitter or 1BR scrub with supplies included.',
      providerId: 'crew-1',
      providerName: 'SparkleUp Nairobi Crew',
      serviceArea: 'Githurai 44',
      serviceMode: 'on_site',
      pricingMode: 'fixed',
      basePrice: 1800,
      availabilityLabel: 'Mon–Sat · 8 AM – 5 PM',
      imageUrl: '#065F46',
      rating: 4.8,
      status: 'live',
    },
  ]);
  const [communities, setCommunities] = useState<PaidCommunity[]>(INITIAL_COMMUNITIES);
  const [threads, setThreads] = useState<ChatThread[]>(INITIAL_THREADS);
  const [notifications, setNotifications] = useState<AppNotification[]>(INITIAL_NOTIFICATIONS);
  const [bookings, setBookings] = useState<EscrowBooking[]>([]);
  const [orders, setOrders] = useState<ShopOrder[]>([]);
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [savedProductIds, setSavedProductIds] = useState<string[]>([]);

  const [starredIds, setStarredIds] = useState<string[]>(['home-1']);
  const [savedIds, setSavedIds] = useState<string[]>(['home-1', 'airbnb-1']);
  const [followingIds, setFollowingIds] = useState<string[]>(['scout-1']);
  const [unlockedIds, setUnlockedIds] = useState<string[]>(['home-3']);
  const [joinedCommunityIds, setJoinedCommunityIds] = useState<string[]>([]);
  const [flaggedIds, setFlaggedIds] = useState<string[]>([]);

  const enterAsGuest = () => {
    setIsGuest(true);
    setStage('ready');
  };

  const requireAuth = (actionLabel: string, onAuthed?: () => void) => {
    if (!isGuest) return true;
    setPendingGuestCallback(() => onAuthed ?? null);
    setGuestPrompt({ visible: true, actionLabel });
    return false;
  };

  const dismissGuestPrompt = () => {
    setGuestPrompt({ visible: false, actionLabel: 'continue' });
    setPendingGuestCallback(null);
  };

  const signInFromGuestPrompt = () => {
    setGuestPrompt({ visible: false, actionLabel: 'continue' });
    setIsGuest(false);
    setStage('ready');
    if (pendingGuestCallback) {
      const cb = pendingGuestCallback;
      setPendingGuestCallback(null);
      setTimeout(cb, 50);
    }
  };

  const logout = () => {
    void logoutApi();
    setIsGuest(false);
    setStage('auth');
  };

  const pushNotification = (
    channel: 'home' | 'shop' | 'system',
    title: string,
    body: string,
    opts?: { threadId?: string; bookingId?: string }
  ) => {
    setNotifications((prev) => [
      {
        id: `n-${Date.now()}`,
        channel,
        title,
        body,
        timeAgo: 'Just now',
        read: false,
        threadId: opts?.threadId,
        bookingId: opts?.bookingId,
        deliveryType: 'in_app',
      },
      ...prev,
    ]);
  };

  const togglePreferredArea = (area: BroadArea) => {
    setUserSettings((prev) => {
      const areas = prev.preferences.preferredAreas;
      const next = areas.includes(area) ? areas.filter((a) => a !== area) : [...areas, area];
      return { ...prev, preferences: { ...prev.preferences, preferredAreas: next } };
    });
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
    if (isApiConfigured()) {
      unlockListing(listingId).then((res) => {
        if (!res.ok) return;
        fetchListingDetail(listingId).then((detail) => {
          if (detail) {
            setListings((prev) => prev.map((l) => (l.id === listingId ? detail : l)));
          }
        });
      });
    }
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

  const flagListing = (listingId: string, reason?: string, note?: string) => {
    if (flaggedIds.includes(listingId)) {
      return { paused: false, refunded: 0 };
    }
    const target = listings.find((l) => l.id === listingId);
    if (!target) return { paused: false, refunded: 0 };
    const nextFlags = target.flagCount + 1;
    const shouldPause = nextFlags >= mockAdapter.booking.rules.flagsToPause;
    const refunded =
      shouldPause && target.unlockFee > 0 && unlockedIds.includes(listingId)
        ? Math.round(target.unlockFee * mockAdapter.booking.rules.flagRefundRatio)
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
    const detailSuffix = reason
      ? ` Reason: ${reason}${note ? ` — ${note}` : ''}.`
      : '';
    if (refunded > 0) {
      setWalletBalance((b) => b + refunded);
      pushNotification(
        'home',
        'Listing Paused • 50% Refunded',
        `${target.buildingName} reached 2 flags.${detailSuffix} KES ${refunded} (50%) returned to your Nexa Wallet.`
      );
    } else {
      pushNotification(
        'home',
        'Report Logged',
        `Flag recorded for ${target.buildingName} (${nextFlags}/2).${detailSuffix} A second flag pauses it and refunds 50%.`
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

  const appendThreadSystemMessage = (threadId: string | undefined, text: string) => {
    if (!threadId) return;
    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setThreads((prev) =>
      prev.map((t) =>
        t.id === threadId
          ? {
              ...t,
              messages: [
                ...t.messages,
                {
                  id: `sys-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
                  sender: 'system' as const,
                  text,
                  timestamp: timeStr,
                },
              ],
            }
          : t
      )
    );
  };

  const requestViewingWithHold = (listingId: string, scheduledFor: string) => {
    const target = listings.find((l) => l.id === listingId);
    if (!target) return { ok: false, message: 'Listing not found.' };
    const isAirbnb = target.kind === 'airbnb';
    const { unlockCredit, totalFee, holdAmount, balanceDue } = mockAdapter.booking.computeFeeQuote({
      kind: target.kind,
      viewingFee: target.viewingFee,
      nightlyRate: target.nightlyRate,
      cleaningFee: target.cleaningFee,
      unlockFee: target.unlockFee,
      unlockPaid: unlockedIds.includes(listingId),
    });

    if (holdAmount > walletBalance) {
      return { ok: false, message: 'Insufficient Nexa Wallet balance for commitment hold.' };
    }
    if (holdAmount > 0) {
      setWalletBalance((b) => b - holdAmount);
    }

    const threadTitle = `${target.buildingName} • ${target.broadArea}`;
    const existingThread = threads.find(
      (t) => t.channel === 'home' && t.title === threadTitle
    );
    const threadId = existingThread ? existingThread.id : `th-${Date.now()}`;
    const pin = randomPin();
    const bookingId = `bk-${Date.now()}`;
    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const replyDeadlineAt = new Date(
      Date.now() + mockAdapter.booking.rules.scoutReplyWindowHours * 60 * 60 * 1000
    ).toISOString();

    const booking: EscrowBooking = {
      id: bookingId,
      listingId: target.id,
      threadId,
      buildingName: target.buildingName,
      broadArea: target.broadArea,
      kind: isAirbnb ? 'airbnb' : 'viewing',
      scoutOrHostName: target.ownerName,
      scheduledFor: scheduledFor.trim() || 'Sat, Dec 27 • 11:00 AM',
      totalFee,
      holdAmount,
      balanceDue,
      amountHeld: holdAmount,
      unlockFeeCharged: target.unlockFee,
      unlockCredited: unlockCredit > 0,
      replyDeadlineAt,
      isReservation: isAirbnb,
      exactAddress: target.exactAddress,
      gpsLabel: target.gpsLabel,
      checkInPin: pin,
      status: 'held',
      stageStatus: 'pending_hold',
    };

    setBookings((prev) => [booking, ...prev]);
    if (isApiConfigured()) {
      createBookingHold({
        offerId: target.id,
        scheduledFor: booking.scheduledFor,
        threadId,
      });
    }

    const creditNote =
      unlockCredit > 0 ? ` Unlock credit: -KES ${unlockCredit.toLocaleString()}.` : '';
    const bookingMsg = {
      id: `bkmsg-${Date.now()}`,
      sender: 'me' as const,
      text: isAirbnb
        ? `Stay request sent for ${booking.scheduledFor} (KES ${holdAmount.toLocaleString()} hold paid).`
        : `Viewing request sent for ${booking.scheduledFor} (KES ${holdAmount.toLocaleString()} hold paid).${creditNote} 2h reply window • Not a reservation.`,
      timestamp: timeStr,
      bookingId,
    };

    const matchedCommunity = communities.find(
      (c) => joinedCommunityIds.includes(c.id) && c.broadArea === target.broadArea
    );

    if (existingThread) {
      setThreads((prev) =>
        prev.map((t) =>
          t.id === threadId
            ? {
                ...t,
                isCommunityMember: t.isCommunityMember || !!matchedCommunity,
                communityName: t.communityName || matchedCommunity?.name,
                messages: [...t.messages, bookingMsg],
              }
            : t
        )
      );
    } else {
      setThreads((prev) => [
        {
          id: threadId,
          channel: 'home',
          title: threadTitle,
          subtitle: isAirbnb
            ? 'Direct Airbnb Host chat • 10% hold'
            : 'Check-In PIN protected viewing',
          counterpartName: target.ownerName,
          counterpartRole: target.postedByRole,
          verified: target.verified,
          unread: 0,
          isCommunityMember: !!matchedCommunity,
          communityName: matchedCommunity?.name,
          messages: [
            {
              id: `sys-init-${Date.now()}`,
              sender: 'system',
              text: 'No-Phone-Sharing Rule active. Agree on time, exact pin, and fee right here inside Nexa Hub.',
              timestamp: 'Now',
            },
            bookingMsg,
          ],
        },
        ...prev,
      ]);
    }

    pushNotification(
      'home',
      isAirbnb ? 'Stay Request Sent' : 'Viewing Request Sent',
      `${target.buildingName}: ${booking.scheduledFor}. KES ${holdAmount.toLocaleString()} commitment hold placed safely in Trusted Fund.`
    );

    return {
      ok: true,
      threadId,
      booking,
      message: `Commitment hold of KES ${holdAmount.toLocaleString()} placed.`,
    };
  };

  const createBooking = (listingId: string, scheduledFor: string) => {
    const res = requestViewingWithHold(listingId, scheduledFor);
    return { ok: res.ok, booking: res.booking, message: res.message };
  };

  const acceptBookingRequest = (bookingId: string) => {
    const b = bookings.find((x) => x.id === bookingId);
    if (!b) return { ok: false, message: 'Booking not found.' };
    const nextStage = b.balanceDue === 0 ? 'paid' : 'accepted';
    setBookings((prev) =>
      prev.map((x) => (x.id === bookingId ? { ...x, stageStatus: nextStage } : x))
    );
    if (nextStage === 'paid') {
      setUnlockedIds((prev) => Array.from(new Set([...prev, b.listingId])));
    }
    appendThreadSystemMessage(
      b.threadId,
      nextStage === 'paid'
        ? 'Request accepted! No balance due. Exact GPS pin is now open — share Check-In PIN only when you meet.'
        : `Request accepted for ${b.scheduledFor}! Balance due: KES ${b.balanceDue.toLocaleString()}. Exact GPS pin is now open inside the card.`
    );
    pushNotification(
      'home',
      'Booking Accepted',
      `${b.scoutOrHostName} accepted ${b.buildingName} for ${b.scheduledFor}.`
    );
    return { ok: true, message: 'Booking request accepted!' };
  };

  const adjustBookingRequest = (
    bookingId: string,
    newDate: string,
    newTotalFee: number,
    note?: string
  ) => {
    const b = bookings.find((x) => x.id === bookingId);
    if (!b) return { ok: false, message: 'Booking not found.' };
    const cleanFee = Math.max(0, Math.round(newTotalFee));
    const balanceDue = Math.max(0, cleanFee - b.holdAmount);
    setBookings((prev) =>
      prev.map((x) =>
        x.id === bookingId
          ? {
              ...x,
              scheduledFor: newDate.trim() || x.scheduledFor,
              totalFee: cleanFee,
              balanceDue,
              stageStatus: 'adjusted',
              adjustmentNote: note?.trim() || undefined,
            }
          : x
      )
    );
    appendThreadSystemMessage(
      b.threadId,
      `Updated proposal: ${newDate.trim() || b.scheduledFor} • Total KES ${cleanFee.toLocaleString()} (KES ${b.holdAmount.toLocaleString()} hold credited).`
    );
    pushNotification(
      'home',
      'Booking Terms Updated',
      `${b.buildingName} updated to ${newDate.trim() || b.scheduledFor} at KES ${cleanFee.toLocaleString()}.`
    );
    return { ok: true, message: 'Updated proposal sent to chat.' };
  };

  const declineBookingRequest = (bookingId: string) => {
    const b = bookings.find((x) => x.id === bookingId);
    if (!b) return { ok: false, refunded: 0, message: 'Booking not found.' };
    const refunded = b.amountHeld;
    if (refunded > 0) {
      setWalletBalance((bal) => bal + refunded);
    }
    setBookings((prev) =>
      prev.map((x) =>
        x.id === bookingId
          ? { ...x, status: 'refunded', stageStatus: 'declined', amountHeld: 0, balanceDue: 0 }
          : x
      )
    );
    appendThreadSystemMessage(
      b.threadId,
      refunded > 0
        ? `Request declined. KES ${refunded.toLocaleString()} commitment hold auto-refunded to Nexa Wallet.`
        : 'Request declined.'
    );
    pushNotification(
      'home',
      'Booking Declined • Auto-Refunded',
      refunded > 0
        ? `${b.buildingName} declined. KES ${refunded.toLocaleString()} returned to your Nexa Wallet.`
        : `${b.buildingName} request declined.`
    );
    return { ok: true, refunded, message: `Refunded KES ${refunded.toLocaleString()} to wallet.` };
  };

  const payBookingBalance = (bookingId: string) => {
    const b = bookings.find((x) => x.id === bookingId);
    if (!b) return { ok: false, message: 'Booking not found.' };
    if (b.balanceDue > walletBalance) {
      return { ok: false, message: 'Insufficient Nexa Wallet balance.' };
    }
    if (b.balanceDue > 0) {
      setWalletBalance((bal) => bal - b.balanceDue);
    }
    setUnlockedIds((prev) => Array.from(new Set([...prev, b.listingId])));
    setBookings((prev) =>
      prev.map((x) =>
        x.id === bookingId
          ? { ...x, amountHeld: x.totalFee, balanceDue: 0, stageStatus: 'paid' }
          : x
      )
    );
    appendThreadSystemMessage(
      b.threadId,
      `Balance paid! Total KES ${b.totalFee.toLocaleString()} held safely in Trusted Fund. Share Check-In PIN only when you meet in person.`
    );
    pushNotification(
      'home',
      'Balance Paid • Check-In PIN Ready',
      `KES ${b.totalFee.toLocaleString()} held for ${b.buildingName}. Check-In PIN: ${b.checkInPin}.`
    );
    return { ok: true, message: `Balance paid! Check-In PIN: ${b.checkInPin}` };
  };

  const releaseCheckInPin = (bookingId: string, pin: string) => {
    const b = bookings.find((x) => x.id === bookingId);
    if (!b) return { ok: false, message: 'Booking not found.' };
    if (b.checkInPin !== pin.trim()) {
      return { ok: false, message: 'Incorrect Check-In PIN. Funds remain held.' };
    }
    setBookings((prev) =>
      prev.map((x) =>
        x.id === bookingId ? { ...x, status: 'released', stageStatus: 'released' } : x
      )
    );
    appendThreadSystemMessage(
      b.threadId,
      `Check-In PIN verified! KES ${b.amountHeld.toLocaleString()} released to ${b.scoutOrHostName}.`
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
    setCommunities((prev) =>
      prev.map((x) =>
        x.id === communityId ? { ...x, members: x.members + 1 } : x
      )
    );
    const unlockedByComm = listings
      .filter((l) => l.broadArea === c.broadArea)
      .map((l) => l.id);
    setUnlockedIds((prev) => Array.from(new Set([...prev, ...unlockedByComm])));
    pushNotification(
      'home',
      `Joined ${c.name}`,
      `Paid KES ${c.monthlyFee}/mo. Everything inside ${c.broadArea} is now free & unlocked (${c.members + 1} members).`
    );
    return { ok: true, message: `Welcome to ${c.name}! All houses inside are now free.` };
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
    if (isApiConfigured() && /^[0-9a-f-]{36}$/i.test(productId)) {
      const localId = order.id;
      void createShopOrderApi({ productId, quantity: 1, payoutDestination }).then((res) => {
        if (!res.ok || !res.order) {
          setOrders((prev) => prev.filter((x) => x.id !== localId));
          setWalletBalance((b) => b + total);
          pushNotification(
            'shop',
            'Order Rejected by Server',
            res.error || 'Could not place order. Your wallet balance was restored.'
          );
          return;
        }
        const apiId = typeof res.order.id === 'string' ? res.order.id : localId;
        setOrders((prev) =>
          prev.map((x) =>
            x.id === localId
              ? { ...x, id: apiId, deliveryCode: res.deliveryCode || x.deliveryCode }
              : x
          )
        );
      });
    }
    pushNotification(
      'shop',
      'Order Held in Trusted Fund',
      `100% (KES ${total.toLocaleString()}) held. Merchant sees 50% Reserved. Share Delivery Code ${code} on arrival.`
    );
    return { ok: true, order, message: `Order placed! Delivery Code: ${code}` };
  };

  const addToCart = (productId: string) => {
    const p = products.find((x) => x.id === productId);
    if (!p) return { ok: false, message: 'Product not found.' };
    setCartItems((prev) => {
      const existing = prev.find((c) => c.productId === productId);
      if (existing) {
        return prev.map((c) =>
          c.productId === productId ? { ...c, quantity: c.quantity + 1 } : c
        );
      }
      return [...prev, { productId, quantity: 1 }];
    });
    pushNotification('shop', 'Added to Cart', `${p.title} added to your cart.`);
    return { ok: true, message: `${p.title} added to cart!` };
  };

  const removeFromCart = (productId: string) => {
    setCartItems((prev) => prev.filter((c) => c.productId !== productId));
    pushNotification('shop', 'Removed from Cart', 'Item removed from cart.');
    return { ok: true, message: 'Removed from cart.' };
  };

  const getCartItem = (productId: string) => {
    const item = cartItems.find((c) => c.productId === productId);
    const product = products.find((p) => p.id === productId) ?? null;
    return { item: item ?? null, product };
  };

  const toggleSaveProduct = (productId: string) => {
    const exists = savedProductIds.includes(productId);
    setSavedProductIds((prev) =>
      exists ? prev.filter((id) => id !== productId) : [...prev, productId]
    );
    const p = products.find((x) => x.id === productId);
    pushNotification(
      'shop',
      exists ? 'Unsaved' : 'Saved',
      `${p?.title || 'Item'} ${exists ? 'removed from' : 'added to'} your saves.`
    );
    return { ok: true, message: exists ? 'Removed from saves.' : 'Saved!' };
  };

  const isProductSaved = (productId: string) => savedProductIds.includes(productId);

  const bookService = (productId: string, scheduledFor?: string) => {
    const p = products.find((x) => x.id === productId);
    if (!p) return { ok: false, message: 'Product not found.' };
    if (
      p.category.startsWith('Salon') ||
      p.category.startsWith('Massage') ||
      p.category.startsWith('Repairs')
    ) {
      if (!scheduledFor) {
        return { ok: false, message: 'Please select a date and time for the service.' };
      }
      const total = p.price;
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
        deliveryFee: 0,
        reservedAmount: Math.round(total * 0.5),
        deliveryCode: code,
        payoutDestination: 'Nexa Wallet',
        status: 'in_transit',
        scheduledFor,
        isService: true,
      };
      setOrders((prev) => [order, ...prev]);
      pushNotification(
        'shop',
        'Service Booked in Trusted Fund',
        `Service booked for ${scheduledFor}. 100% (KES ${total.toLocaleString()}) held. Delivery Code: ${code}.`
      );
      return { ok: true, order, message: `Service booked! Delivery Code: ${code}.` };
    }
    return createShopOrder(productId);
  };

  const confirmDeliveryCode = (orderId: string, code: string) => {
    const o = orders.find((x) => x.id === orderId);
    if (!o) return { ok: false, message: 'Order not found.' };
    if (o.deliveryCode !== code.trim()) {
      return { ok: false, message: 'Incorrect Delivery Code. Money stays protected.' };
    }
    if (isApiConfigured() && /^[0-9a-f-]{36}$/i.test(orderId)) {
      void deliverShopOrderApi(orderId, code.trim()).then((res) => {
        if (!res.ok) {
          setOrders((prev) =>
            prev.map((x) => (x.id === orderId ? { ...x, status: 'in_transit' } : x))
          );
          pushNotification(
            'shop',
            'Delivery Confirmation Failed',
            res.error || 'Server rejected the Delivery Code. Money stays protected.'
          );
        }
      });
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
    const { text: sanitized, masked: hasPhone } = mockAdapter.chat.maskPhoneNumbers(trimmed);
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
    if (isApiConfigured() && /^[0-9a-f-]{36}$/i.test(threadId)) {
      sendChatMessageApi(threadId, trimmed);
    }
    return { masked: hasPhone };
  };

  const openOrFindThread: NexaContextValue['openOrFindThread'] = (opts) => {
    if (!mockAdapter.chat.isPermittedPair(role, opts.counterpartRole)) {
      pushNotification(
        'system',
        'Chat Restricted',
        'Seeker-to-seeker chat is not available inside Nexa Hub.'
      );
      return '';
    }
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
    const draftCheck = mockAdapter.listings.canSubmitDraft({
      buildingName: incoming.buildingName,
      broadArea: incoming.broadArea,
      unitsCount: incoming.units.length,
    });
    if (!draftCheck.ok) {
      return { ok: false, message: draftCheck.error || 'Complete listing details before submitting.' };
    }
    const normalizedPlot = incoming.plotNumber.trim().toLowerCase();
    const existing = listings.find(
      (l) =>
        l.plotNumber.trim().toLowerCase() === normalizedPlot &&
        l.broadArea === incoming.broadArea
    );
    if (existing && incoming.kind === 'airbnb' && existing.kind !== 'airbnb') {
      // Attach Stay offer to the same Place instead of rejecting as duplicate
      setListings((prev) =>
        prev.map((l) =>
          l.id === existing.id
            ? {
                ...l,
                nightlyRate: incoming.nightlyRate,
                cleaningFee: incoming.cleaningFee,
                maxGuests: incoming.maxGuests,
                availableDates: incoming.availableDates,
                guestRules: incoming.guestRules,
                lastHeartbeatDaysAgo: 0,
              }
            : l
        )
      );
      return {
        ok: true,
        upgraded: true,
        message: `Stay offer added to ${existing.buildingName} (${existing.broadArea})!`,
      };
    }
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

  const addService: NexaContextValue['addService'] = (incoming) => {
    const newItem: ServiceListing = {
      ...incoming,
      id: `svc-${Date.now()}`,
      rating: 5.0,
    };
    setServices((prev) => [newItem, ...prev]);
    pushNotification(
      'shop',
      'Service Added',
      `${incoming.title} is now listed (${incoming.pricingMode}).`
    );
    return { ok: true, message: `${incoming.title} published!` };
  };

  const value = useMemo<NexaContextValue>(
    () => ({
      themeMode,
      palette,
      toggleTheme,
      userSettings,
      updateUserSettings,
      isHydrated,
      stage,
      setStage,
      isGuest,
      enterAsGuest,
      guestPrompt,
      requireAuth,
      dismissGuestPrompt,
      signInFromGuestPrompt,
      dataSaver,
      toggleDataSaver,
      userPrefs,
      updateUserPrefs,
      resetUserPrefs,
      activatedRoles,
      activateRole,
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
      isRefreshing,
      refreshCatalog,
      places,
      offers,
      products,
      services,
      addService,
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
      requestViewingWithHold,
      acceptBookingRequest,
      adjustBookingRequest,
      declineBookingRequest,
      payBookingBalance,
      releaseCheckInPin,
      joinCommunity,
      createShopOrder,
      confirmDeliveryCode,
      sendChatMessage,
      openOrFindThread,
      addListing,
      addProduct,
      cartItems,
      savedProductIds,
      addToCart,
      removeFromCart,
      getCartItem,
      toggleSaveProduct,
      isProductSaved,
      bookService,
    }),
    [
      themeMode,
      palette,
      userSettings,
      isHydrated,
      stage,
      isGuest,
      guestPrompt,
      dataSaver,
      userPrefs,
      activatedRoles,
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
      services,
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
