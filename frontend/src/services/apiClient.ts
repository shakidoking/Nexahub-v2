import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { HomeListing, Product, ServiceListing, UnitOption, UserRole } from '../types';

const API_BASE = (process.env.EXPO_PUBLIC_API_URL || '').replace(/\/+$/, '');
const REFRESH_TOKEN_KEY = 'nexahub.refresh_token';

let accessToken: string | null = null;
let refreshToken: string | null = null;

export const isApiConfigured = (): boolean => Boolean(API_BASE);
export const getApiBase = (): string => API_BASE;

async function parseJsonSafe(res: Response): Promise<{ ok: boolean; data: any; error?: string }> {
  const text = await res.text();
  if (!text) return { ok: true, data: {} };
  try {
    return { ok: true, data: JSON.parse(text) };
  } catch {
    const statusHint = res.status ? ` (HTTP ${res.status})` : '';
    if (res.status === 502 || res.status === 503) {
      return { ok: false, data: null, error: `Server is waking up or unavailable${statusHint}. Please try again in a few seconds.` };
    }
    if (res.status === 404) {
      return { ok: false, data: null, error: `Endpoint not found on server${statusHint}. Ensure the latest backend is deployed.` };
    }
    return { ok: false, data: null, error: `Unexpected server response${statusHint}.` };
  }
}

async function persistRefreshToken(token: string | null): Promise<void> {
  try {
    if (token) {
      await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, token);
    } else {
      await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
    }
  } catch {
    // Ignore on platforms where SecureStore is unavailable (e.g. web).
  }
}

export function setAuthTokens(tokens: { access: string; refresh: string }): void {
  accessToken = tokens.access;
  refreshToken = tokens.refresh;
  void persistRefreshToken(tokens.refresh);
}

export function clearAuthTokens(): void {
  accessToken = null;
  refreshToken = null;
  void persistRefreshToken(null);
}

export function makeIdempotencyKey(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now()}-${rand}`;
}

interface ApiOfferUnit {
  unit_type: UnitOption['type'];
  monthly_rent: number | null;
  deposit: number | null;
  quantity?: number;
  availability?: 'available' | 'taken';
}

interface ApiOffer {
  id: string;
  kind: 'rent' | 'stay';
  posted_by_role: 'scout' | 'host' | 'airbnb_host';
  owner: string;
  owner_name: string;
  owner_handle: string;
  verified: boolean;
  building_name: string;
  plot_number: string;
  broad_area: HomeListing['broadArea'];
  landmarks: HomeListing['landmarks'];
  amenities: HomeListing['amenities'];
  image_url: string;
  media_uris: string[];
  video_uri: string;
  caption: string;
  stars_count: number;
  availability: 'available' | 'taken' | 'paused';
  status: HomeListing['status'];
  flag_count: number;
  verification_claims: HomeListing['verificationClaims'];
  confirmed_at: string | null;
  confirmation_expires_at: string | null;
  last_heartbeat_at: string | null;
  unlock_fee: number;
  rent_visibility: HomeListing['rentVisibility'];
  hide_deposit: boolean;
  viewing_fee: number;
  permission_attested: boolean;
  nightly_rate: number | null;
  cleaning_fee: number;
  max_guests: number | null;
  available_dates: string;
  guest_rules: string;
  cancellation_terms: string;
  units: ApiOfferUnit[];
  exact_address?: string;
  gps_label?: string;
  is_unlocked?: boolean;
}

export interface ApiUserProfile {
  id: string;
  phone: string | null;
  email: string | null;
  name: string;
  handle: string | null;
  active_role: UserRole;
  activated_roles: UserRole[];
  phone_checked: boolean;
  id_checked: boolean;
  is_verified: boolean;
}

export interface ServerBookingQuote {
  raw_total_fee: number;
  unlock_credit: number;
  total_fee: number;
  hold_amount: number;
  balance_due: number;
  unlock_paid: boolean;
}

function mapOfferToHomeListing(o: ApiOffer): HomeListing {
  const daysAgo = o.last_heartbeat_at
    ? Math.max(0, Math.floor((Date.now() - Date.parse(o.last_heartbeat_at)) / 86_400_000))
    : 0;

  return {
    id: o.id,
    kind: o.kind === 'stay' ? 'airbnb' : 'plot_apartment',
    postedByRole: o.posted_by_role,
    ownerId: o.owner,
    ownerName: o.owner_name || 'Nexa Member',
    ownerHandle: o.owner_handle || 'nexa',
    verified: o.verified,
    buildingName: o.building_name,
    plotNumber: o.plot_number,
    broadArea: o.broad_area,
    landmarks: o.landmarks || [],
    exactAddress: o.exact_address || '',
    gpsLabel: o.gps_label || '',
    units: (o.units || []).map((u) => ({
      type: u.unit_type,
      monthlyRent: u.monthly_rent ?? 0,
      deposit: u.deposit ?? 0,
      quantity: u.quantity,
      availability: u.availability,
    })),
    amenities: o.amenities || [],
    imageUrl: o.image_url || '',
    mediaUris: o.media_uris || [],
    videoUri: o.video_uri || undefined,
    caption: o.caption || '',
    stars: o.stars_count || 0,
    availability: o.availability,
    status: o.status,
    lastHeartbeatDaysAgo: daysAgo,
    flagCount: o.flag_count || 0,
    verificationClaims: o.verification_claims,
    confirmedAt: o.confirmed_at || undefined,
    confirmationExpiresAt: o.confirmation_expires_at || undefined,
    unlockFee: o.unlock_fee || 0,
    rentVisibility: o.rent_visibility,
    hideDeposit: o.hide_deposit,
    viewingFee: o.viewing_fee || 0,
    permissionAttested: o.permission_attested,
    nightlyRate: o.nightly_rate ?? undefined,
    cleaningFee: o.cleaning_fee || 0,
    maxGuests: o.max_guests ?? undefined,
    availableDates: o.available_dates || undefined,
    guestRules: o.guest_rules || undefined,
    cancellationTerms: o.cancellation_terms || undefined,
  };
}

async function refreshAccessToken(): Promise<boolean> {
  if (!API_BASE || !refreshToken) return false;
  try {
    const res = await fetch(`${API_BASE}/api/v1/auth/token/refresh/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh: refreshToken }),
    });
    if (!res.ok) {
      clearAuthTokens();
      return false;
    }
    const data = await res.json();
    if (!data?.access) return false;
    accessToken = data.access;
    if (data.refresh) {
      refreshToken = data.refresh;
      void persistRefreshToken(data.refresh);
    }
    return true;
  } catch {
    return false;
  }
}

export async function hydrateAuthSession(): Promise<boolean> {
  if (!API_BASE) return false;
  if (accessToken) return true;
  try {
    const stored = await SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
    if (!stored) return false;
    refreshToken = stored;
    return await refreshAccessToken();
  } catch {
    return false;
  }
}

async function authFetch(path: string, init: RequestInit = {}, retry = true): Promise<Response> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((init.headers as Record<string, string>) || {}),
  };
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;

  const res = await fetch(`${API_BASE}${path}`, { ...init, headers });
  if (res.status === 401 && retry && refreshToken) {
    const refreshed = await refreshAccessToken();
    if (refreshed) return authFetch(path, init, false);
  }
  return res;
}

export async function requestOtp(
  phone: string
): Promise<{ ok: boolean; expiresIn?: number; devCode?: string; demoMode?: boolean; error?: string }> {
  if (!API_BASE) return { ok: false, error: 'API URL not configured.' };
  try {
    const res = await fetch(`${API_BASE}/api/v1/auth/otp/request/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone }),
    });
    const parsed = await parseJsonSafe(res);
    if (!parsed.ok) return { ok: false, error: parsed.error };
    const data = parsed.data;
    if (!res.ok) return { ok: false, error: data?.detail || `Could not send OTP (HTTP ${res.status}).` };
    return {
      ok: true,
      expiresIn: data.expires_in_seconds,
      devCode: data.dev_code,
      demoMode: Boolean(data.demo_mode),
    };
  } catch (err) {
    const msg = err instanceof Error && err.message ? `: ${err.message}` : '.';
    return { ok: false, error: `Network error while requesting OTP${msg}` };
  }
}

export async function verifyOtp(
  phone: string,
  code: string,
  name?: string
): Promise<{ ok: boolean; user?: ApiUserProfile; error?: string }> {
  if (!API_BASE) return { ok: false, error: 'API URL not configured.' };
  try {
    const res = await fetch(`${API_BASE}/api/v1/auth/otp/verify/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone, code, name: name || '' }),
    });
    const parsed = await parseJsonSafe(res);
    if (!parsed.ok) return { ok: false, error: parsed.error };
    const data = parsed.data;
    if (!res.ok) return { ok: false, error: data?.detail || `Invalid OTP (HTTP ${res.status}).` };
    setAuthTokens({ access: data.access, refresh: data.refresh });
    return { ok: true, user: data.user };
  } catch (err) {
    const msg = err instanceof Error && err.message ? `: ${err.message}` : '.';
    return { ok: false, error: `Network error while verifying OTP${msg}` };
  }
}

export async function startGoogleAuth(input?: {
  codeChallenge?: string;
  redirectUri?: string;
}): Promise<{
  ok: boolean;
  state?: string;
  nonce?: string;
  expiresIn?: number;
  clientIdsConfigured?: boolean;
  webClientId?: string;
  androidClientId?: string;
  error?: string;
}> {
  if (!API_BASE) return { ok: false, error: 'API URL not configured.' };
  try {
    const res = await fetch(`${API_BASE}/api/v1/auth/google/start/`, {
      method: 'POST',
      credentials: Platform.OS === 'web' ? 'include' : 'omit',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code_challenge: input?.codeChallenge || '',
        redirect_uri: input?.redirectUri || '',
      }),
    });
    const parsed = await parseJsonSafe(res);
    if (!parsed.ok) return { ok: false, error: parsed.error };
    const data = parsed.data;
    if (!res.ok) return { ok: false, error: data?.detail || `Could not start Google sign-in (HTTP ${res.status}).` };
    return {
      ok: true,
      state: data.state,
      nonce: data.nonce,
      expiresIn: data.expires_in_seconds,
      clientIdsConfigured: Boolean(data.client_ids_configured),
      webClientId: data.web_client_id || '',
      androidClientId: data.android_client_id || '',
    };
  } catch (err) {
    const msg = err instanceof Error && err.message ? `: ${err.message}` : '.';
    return { ok: false, error: `Network error while starting Google sign-in${msg}` };
  }
}

export async function verifyGoogleAuth(
  state: string,
  idToken: string
): Promise<{ ok: boolean; user?: ApiUserProfile; error?: string }> {
  if (!API_BASE) return { ok: false, error: 'API URL not configured.' };
  try {
    const res = await fetch(`${API_BASE}/api/v1/auth/google/verify/`, {
      method: 'POST',
      credentials: Platform.OS === 'web' ? 'include' : 'omit',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ state, id_token: idToken }),
    });
    const parsed = await parseJsonSafe(res);
    if (!parsed.ok) return { ok: false, error: parsed.error };
    const data = parsed.data;
    if (!res.ok) return { ok: false, error: data?.detail || `Google sign-in failed (HTTP ${res.status}).` };
    setAuthTokens({ access: data.access, refresh: data.refresh });
    return { ok: true, user: data.user };
  } catch (err) {
    const msg = err instanceof Error && err.message ? `: ${err.message}` : '.';
    return { ok: false, error: `Network error while verifying Google sign-in${msg}` };
  }
}

export async function logoutApi(): Promise<void> {
  if (API_BASE && refreshToken) {
    try {
      await authFetch('/api/v1/auth/logout/', {
        method: 'POST',
        body: JSON.stringify({ refresh: refreshToken }),
      });
    } catch {
      // Clear local session even if network call fails.
    }
  }
  clearAuthTokens();
}

/**
 * Fetch the live Home feed from Django REST Framework when EXPO_PUBLIC_API_URL is set.
 * Returns null if unconfigured or unreachable so callers can safely fall back to mock data.
 */
export async function fetchLiveListings(area?: string): Promise<HomeListing[] | null> {
  if (!API_BASE) return null;
  try {
    const qs = area && area !== 'All' ? `?area=${encodeURIComponent(area)}` : '';
    const res = await fetch(`${API_BASE}/api/v1/listings/${qs}`);
    if (!res.ok) return null;
    const data = await res.json();
    const rows: ApiOffer[] = Array.isArray(data) ? data : data?.results || [];
    if (!rows.length) return null;
    return rows.map(mapOfferToHomeListing);
  } catch {
    return null;
  }
}

export async function fetchListingDetail(offerId: string): Promise<(HomeListing & { isUnlocked: boolean }) | null> {
  if (!API_BASE) return null;
  try {
    const res = await authFetch(`/api/v1/listings/${offerId}/`);
    if (!res.ok) return null;
    const data: ApiOffer = await res.json();
    return { ...mapOfferToHomeListing(data), isUnlocked: Boolean(data.is_unlocked) };
  } catch {
    return null;
  }
}

export async function unlockListing(
  offerId: string,
  idempotencyKey = makeIdempotencyKey('unlock')
): Promise<{ ok: boolean; amountPaid?: number; alreadyUnlocked?: boolean; error?: string }> {
  if (!API_BASE) return { ok: false, error: 'API URL not configured.' };
  try {
    const res = await authFetch(`/api/v1/listings/${offerId}/unlock/`, {
      method: 'POST',
      headers: { 'Idempotency-Key': idempotencyKey },
      body: JSON.stringify({}),
    });
    const data = await res.json();
    if (!res.ok) return { ok: false, error: data?.detail || 'Unlock failed.' };
    return { ok: true, amountPaid: data.amount_paid, alreadyUnlocked: data.already_unlocked };
  } catch {
    return { ok: false, error: 'Network error during unlock.' };
  }
}

export async function fetchBookingQuote(
  offerId: string
): Promise<{ ok: boolean; quote?: ServerBookingQuote; error?: string }> {
  if (!API_BASE) return { ok: false, error: 'API URL not configured.' };
  try {
    const res = await authFetch('/api/v1/bookings/quote/', {
      method: 'POST',
      body: JSON.stringify({ offer_id: offerId }),
    });
    const data = await res.json();
    if (!res.ok) return { ok: false, error: data?.detail || 'Could not calculate quote.' };
    return { ok: true, quote: data };
  } catch {
    return { ok: false, error: 'Network error while fetching quote.' };
  }
}

export async function createBookingHold(input: {
  offerId: string;
  scheduledFor: string;
  threadId?: string;
  idempotencyKey?: string;
}): Promise<{ ok: boolean; booking?: Record<string, unknown>; error?: string }> {
  if (!API_BASE) return { ok: false, error: 'API URL not configured.' };
  try {
    const res = await authFetch('/api/v1/bookings/', {
      method: 'POST',
      headers: { 'Idempotency-Key': input.idempotencyKey || makeIdempotencyKey('booking') },
      body: JSON.stringify({
        offer_id: input.offerId,
        scheduled_for: input.scheduledFor,
        thread_id: input.threadId || null,
      }),
    });
    const data = await res.json();
    if (!res.ok) return { ok: false, error: data?.detail || 'Booking request failed.' };
    return { ok: true, booking: data };
  } catch {
    return { ok: false, error: 'Network error while creating booking.' };
  }
}

interface ApiProduct {
  id: string;
  merchant: string;
  merchant_name: string;
  title: string;
  category: Product['category'];
  condition: Product['condition'];
  price: number;
  stock: number;
  shop_area: Product['shopArea'];
  rating: string | number;
  delivery_type: Product['deliveryType'];
  delivery_fee: number;
  image_url: string;
  media_uris: string[];
  video_uri: string;
  description: string;
}

interface ApiServiceListing {
  id: string;
  provider: string;
  provider_name: string;
  title: string;
  category: ServiceListing['category'];
  description: string;
  service_area: ServiceListing['serviceArea'];
  service_mode: ServiceListing['serviceMode'];
  pricing_mode: ServiceListing['pricingMode'];
  base_price: number;
  availability_label: string;
  booking_note: string;
  image_url: string;
  media_uris: string[];
  video_uri: string;
  rating: string | number;
  status: ServiceListing['status'];
}

export interface ApiChatThread {
  id: string;
  channel: 'home' | 'shop';
  title: string;
  subtitle: string;
  initiator: string;
  counterpart: string;
  counterpart_role: UserRole;
  is_community_member: boolean;
  community_name: string;
  created_at: string;
}

export interface ApiChatMessage {
  id: string;
  thread: string;
  sender: string | null;
  text: string;
  masked_phone: boolean;
  booking_id: string | null;
  created_at: string;
}

export async function fetchProducts(area?: string, category?: string): Promise<Product[] | null> {
  if (!API_BASE) return null;
  try {
    const params = new URLSearchParams();
    if (area && area !== 'All') params.set('area', area);
    if (category && category !== 'All') params.set('category', category);
    const qs = params.toString();
    const res = await fetch(`${API_BASE}/api/v1/products/${qs ? `?${qs}` : ''}`);
    if (!res.ok) return null;
    const data = await res.json();
    const rows: ApiProduct[] = Array.isArray(data) ? data : data?.results || [];
    return rows.map((p) => ({
      id: p.id,
      title: p.title,
      category: p.category,
      condition: p.condition,
      price: p.price,
      stock: p.stock,
      merchantId: p.merchant,
      merchantName: p.merchant_name || 'Local Merchant',
      shopArea: p.shop_area,
      rating: Number(p.rating || 0),
      deliveryType: p.delivery_type,
      deliveryFee: p.delivery_fee,
      imageUrl: p.image_url || '',
      mediaUris: p.media_uris || [],
      videoUri: p.video_uri || undefined,
      description: p.description || '',
    }));
  } catch {
    return null;
  }
}

export async function fetchServices(area?: string, category?: string): Promise<ServiceListing[] | null> {
  if (!API_BASE) return null;
  try {
    const params = new URLSearchParams();
    if (area && area !== 'All') params.set('area', area);
    if (category && category !== 'All') params.set('category', category);
    const qs = params.toString();
    const res = await fetch(`${API_BASE}/api/v1/services/${qs ? `?${qs}` : ''}`);
    if (!res.ok) return null;
    const data = await res.json();
    const rows: ApiServiceListing[] = Array.isArray(data) ? data : data?.results || [];
    return rows.map((s) => ({
      id: s.id,
      title: s.title,
      category: s.category,
      description: s.description || '',
      providerId: s.provider,
      providerName: s.provider_name || 'Fundi Crew',
      serviceArea: s.service_area,
      serviceMode: s.service_mode,
      pricingMode: s.pricing_mode,
      basePrice: s.base_price,
      availabilityLabel: s.availability_label || '',
      bookingNote: s.booking_note || undefined,
      imageUrl: s.image_url || '',
      mediaUris: s.media_uris || [],
      videoUri: s.video_uri || undefined,
      rating: Number(s.rating || 0),
      status: s.status,
    }));
  } catch {
    return null;
  }
}

export async function createShopOrder(input: {
  productId?: string;
  serviceId?: string;
  quantity?: number;
  payoutDestination?: 'M-Pesa' | 'Nexa Wallet';
  scheduledFor?: string;
  idempotencyKey?: string;
}): Promise<{ ok: boolean; order?: Record<string, unknown>; deliveryCode?: string; error?: string }> {
  if (!API_BASE) return { ok: false, error: 'API URL not configured.' };
  try {
    const res = await authFetch('/api/v1/orders/', {
      method: 'POST',
      headers: { 'Idempotency-Key': input.idempotencyKey || makeIdempotencyKey('order') },
      body: JSON.stringify({
        product_id: input.productId || null,
        service_id: input.serviceId || null,
        quantity: input.quantity ?? 1,
        payout_destination: input.payoutDestination || 'M-Pesa',
        scheduled_for: input.scheduledFor || '',
      }),
    });
    const data = await res.json();
    if (!res.ok) return { ok: false, error: data?.detail || 'Order failed.' };
    return { ok: true, order: data.order, deliveryCode: data.delivery_code };
  } catch {
    return { ok: false, error: 'Network error while creating order.' };
  }
}

export async function deliverShopOrder(
  orderId: string,
  code: string
): Promise<{ ok: boolean; order?: Record<string, unknown>; error?: string }> {
  if (!API_BASE) return { ok: false, error: 'API URL not configured.' };
  try {
    const res = await authFetch(`/api/v1/orders/${orderId}/deliver/`, {
      method: 'POST',
      body: JSON.stringify({ code }),
    });
    const data = await res.json();
    if (!res.ok) return { ok: false, error: data?.detail || 'Delivery Code rejected.' };
    return { ok: true, order: data };
  } catch {
    return { ok: false, error: 'Network error while confirming delivery.' };
  }
}

export async function fetchChatThreads(): Promise<ApiChatThread[] | null> {
  if (!API_BASE) return null;
  try {
    const res = await authFetch('/api/v1/chat/threads/');
    if (!res.ok) return null;
    const data = await res.json();
    return Array.isArray(data) ? data : data?.results || [];
  } catch {
    return null;
  }
}

export async function createChatThread(input: {
  counterpartId: string;
  counterpartRole: UserRole;
  channel: 'home' | 'shop';
  title: string;
  subtitle?: string;
}): Promise<{ ok: boolean; thread?: ApiChatThread; error?: string }> {
  if (!API_BASE) return { ok: false, error: 'API URL not configured.' };
  try {
    const res = await authFetch('/api/v1/chat/threads/', {
      method: 'POST',
      body: JSON.stringify({
        counterpart_id: input.counterpartId,
        counterpart_role: input.counterpartRole,
        channel: input.channel,
        title: input.title,
        subtitle: input.subtitle || '',
      }),
    });
    const data = await res.json();
    if (!res.ok) return { ok: false, error: data?.detail || 'Could not start chat thread.' };
    return { ok: true, thread: data };
  } catch {
    return { ok: false, error: 'Network error while creating chat thread.' };
  }
}

export async function fetchChatMessages(threadId: string): Promise<ApiChatMessage[] | null> {
  if (!API_BASE) return null;
  try {
    const res = await authFetch(`/api/v1/chat/threads/${threadId}/messages/`);
    if (!res.ok) return null;
    const data = await res.json();
    return Array.isArray(data) ? data : data?.results || [];
  } catch {
    return null;
  }
}

export async function sendChatMessage(
  threadId: string,
  text: string,
  bookingId?: string
): Promise<{ ok: boolean; message?: ApiChatMessage; error?: string }> {
  if (!API_BASE) return { ok: false, error: 'API URL not configured.' };
  try {
    const res = await authFetch(`/api/v1/chat/threads/${threadId}/messages/`, {
      method: 'POST',
      body: JSON.stringify({ text, booking_id: bookingId || null }),
    });
    const data = await res.json();
    if (!res.ok) return { ok: false, error: data?.detail || 'Message failed to send.' };
    return { ok: true, message: data };
  } catch {
    return { ok: false, error: 'Network error while sending message.' };
  }
}
