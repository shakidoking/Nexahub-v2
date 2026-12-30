export type UserRole =
  | 'seeker'
  | 'scout'
  | 'merchant'
  | 'fundi_crew'
  | 'host'
  | 'airbnb_host';

export type MainTab = 'home' | 'shop' | 'inbox' | 'profile';

export type HomeTopTab = 'for_you' | 'airbnbs' | 'following' | 'community';

export type UnitType =
  | 'Single Room'
  | 'Double Room'
  | 'Bedsitter'
  | '1-Bedroom'
  | '2-Bedroom'
  | '3-Bedroom';

export type Amenity =
  | '24/7 Water'
  | 'Borehole Water'
  | 'Token Electricity'
  | 'Lift'
  | 'Parking'
  | 'Swimming Pool'
  | 'Wi-Fi'
  | 'Security / CCTV'
  | 'Electric Fence'
  | 'Perimeter Wall'
  | 'Gate Guard'
  | 'Backup Power'
  | 'Balcony'
  | 'Hot Shower'
  | 'Kitchen Cabinets'
  | 'Tiled Floors'
  | 'Built-in Wardrobe'
  | 'Garbage Collection'
  | 'Solar Water Heater'
  | 'Pet Friendly'
  | 'Wheelchair Access'
  | 'Laundry Area';

export type LandmarkCategory =
  | 'School'
  | 'Hospital'
  | 'Stage'
  | 'Bank'
  | 'Supermarket'
  | 'Shopping';

export interface NearbyLandmark {
  category: LandmarkCategory;
  name: string;
}

export type BroadArea =
  | 'Githurai 44'
  | 'Githurai 45'
  | 'Kahawa West'
  | 'Kahawa Sukari'
  | 'Kahawa Wendani'
  | 'Kasarani'
  | 'Seasons'
  | 'Mwiki'
  | 'Roysambu'
  | 'Zimmerman'
  | 'Ruaraka'
  | 'Pangani'
  | 'Juja'
  | 'Ruiru'
  | 'Kenyatta Road'
  | 'Thika Town'
  | 'Makongeni (Thika)'
  | 'Kiambu Town'
  | 'Ruaka'
  | 'Kangemi'
  | 'Kinoo'
  | 'Uthiru'
  | 'Kikuyu'
  | 'Westlands'
  | 'South B'
  | 'South C'
  | 'Syokimau'
  | 'Mlolongo'
  | 'Kitengela'
  | 'Pipeline'
  | 'Embakasi'
  | 'Donholm'
  | 'Umoja'
  | 'Buruburu'
  | 'Komarock'
  | 'Kayole'
  | 'Rongai'
  | 'Ngong';

export type RentVisibilityMode = 'location_only' | 'location_and_rent';

export type ListingKind = 'plot_apartment' | 'airbnb';

export type ListingStatus =
  | 'draft'
  | 'under_review'
  | 'live'
  | 'needs_update'
  | 'paused'
  | 'rejected';

export interface UnitOption {
  type: UnitType;
  monthlyRent: number;
  deposit: number;
  quantity?: number;
  availability?: 'available' | 'taken';
}

export interface HomeListing {
  id: string;
  kind: ListingKind;
  postedByRole: 'scout' | 'host' | 'airbnb_host';
  ownerId: string;
  ownerName: string;
  ownerHandle: string;
  verified: boolean;
  buildingName: string;
  plotNumber: string;
  broadArea: BroadArea;
  landmarks: NearbyLandmark[];
  exactAddress: string;
  gpsLabel: string;
  units: UnitOption[];
  amenities: Amenity[];
  imageUrl: string;
  mediaUris?: string[];
  videoUri?: string;
  caption: string;
  stars: number;
  availability: 'available' | 'taken' | 'paused';
  status?: ListingStatus;
  lastHeartbeatDaysAgo: number;
  flagCount: number;
  // Verification claims (shown separately — never implied as a tenancy guarantee)
  verificationClaims?: {
    phoneChecked: boolean;
    idChecked: boolean;
    caretakerPermission: boolean;
    propertyVisited: boolean;
  };
  // Freshness confirmation (not a reservation)
  confirmedAt?: string;
  confirmationExpiresAt?: string;
  // Scout pricing & privacy
  unlockFee: number; // 0 if free (Landlord/Host choice), else 100–200 (credited toward viewing)
  rentVisibility: RentVisibilityMode;
  hideDeposit?: boolean;
  viewingFee: number; // Flat verified-work fee; 0 for Landlord direct
  privateCaretakerPhone?: string; // INTERNAL ONLY — never shown to Seekers
  permissionAttested?: boolean;
  // Airbnb specific
  nightlyRate?: number;
  cleaningFee?: number;
  maxGuests?: number;
  availableDates?: string;
  guestRules?: string;
  cancellationTerms?: string;
}

export type DisputeStatus =
  | 'open'
  | 'under_review'
  | 'refunded'
  | 'dismissed'
  | 'appealed';

export interface ListingReport {
  id: string;
  listingId: string;
  reporterId: string;
  reason: string;
  note?: string;
  evidenceUri?: string;
  status: DisputeStatus;
  createdAt: string;
}

export interface ViewingReview {
  id: string;
  bookingId: string;
  listingId: string;
  scoutId: string;
  availabilityAccurate: boolean;
  punctual: boolean;
  matchedListing: boolean;
  comment?: string;
  scoutResponse?: string;
  createdAt: string;
}

export interface PaidCommunity {
  id: string;
  name: string;
  broadArea: BroadArea;
  scoutId: string;
  scoutName: string;
  monthlyFee: number;
  members: number;
  listingsCount: number;
  perkSummary: string;
}

export type ProductCategory =
  | 'Appliances'
  | 'TVs & Electronics'
  | 'Kitchenware'
  | 'Shoes'
  | 'Furniture'
  | 'Salon & Kinyozi'
  | 'Massage & Spa'
  | 'Food & Hotels'
  | 'Cleaning'
  | 'Moving'
  | 'Repairs & Fundi';

export interface Product {
  id: string;
  title: string;
  category: ProductCategory;
  condition: 'New' | 'Refurbished' | 'Used';
  price: number;
  stock: number;
  merchantId: string;
  merchantName: string;
  shopArea: BroadArea;
  rating: number;
  deliveryType: 'free' | 'flat';
  deliveryFee: number;
  imageUrl: string;
  mediaUris?: string[];
  videoUri?: string;
  description: string;
}

export interface ChatMessage {
  id: string;
  sender: 'me' | 'them' | 'system';
  text: string;
  timestamp: string;
  maskedPhone?: boolean;
  bookingId?: string;
}

export interface ChatThread {
  id: string;
  channel: 'home' | 'shop';
  title: string;
  subtitle: string;
  counterpartName: string;
  counterpartRole: UserRole;
  verified: boolean;
  unread: number;
  isCommunityMember?: boolean;
  communityName?: string;
  messages: ChatMessage[];
}

export interface AppNotification {
  id: string;
  channel: 'home' | 'shop' | 'system';
  title: string;
  body: string;
  timeAgo: string;
  read: boolean;
  threadId?: string;
  bookingId?: string;
  deliveryType?: 'in_app' | 'os_push';
}

export type ServicePricingMode = 'fixed' | 'hourly' | 'quote';

export interface ServiceListing {
  id: string;
  title: string;
  category: ProductCategory;
  description: string;
  providerId: string;
  providerName: string;
  serviceArea: BroadArea;
  serviceMode: 'on_site' | 'in_shop' | 'both';
  pricingMode: ServicePricingMode;
  basePrice: number;
  availabilityLabel: string;
  bookingNote?: string;
  imageUrl: string;
  mediaUris?: string[];
  videoUri?: string;
  rating: number;
  status: ListingStatus;
}

export interface UserPreferences {
  preferredAreas: BroadArea[];
  minRent: number | null;
  maxRent: number | null;
  preferredUnit: UnitType | 'All';
  moveInTiming: 'Immediately' | 'This Month' | 'Next Month' | 'Flexible';
}

export type BookingStageStatus =
  | 'pending_hold'
  | 'accepted'
  | 'adjusted'
  | 'paid'
  | 'released'
  | 'declined'
  | 'unconfirmed'
  | 'cancelled'
  | 'no_show'
  | 'disputed';

export interface EscrowBooking {
  id: string;
  listingId: string;
  threadId?: string;
  buildingName: string;
  broadArea: BroadArea;
  kind: 'viewing' | 'airbnb';
  scoutOrHostName: string;
  scheduledFor: string;
  totalFee: number;
  holdAmount: number;
  balanceDue: number;
  amountHeld: number;
  unlockFeeCharged?: number;
  unlockCredited?: boolean;
  replyDeadlineAt?: string;
  isReservation?: boolean; // false for viewing confirmations (availability check only)
  exactAddress?: string;
  gpsLabel?: string;
  checkInPin: string;
  status: 'held' | 'released' | 'refunded';
  stageStatus: BookingStageStatus;
  adjustmentNote?: string;
}

export interface ShopOrder {
  id: string;
  productId: string;
  productTitle: string;
  merchantName: string;
  shopArea: BroadArea;
  totalAmount: number;
  deliveryFee: number;
  reservedAmount: number; // 50% indicator shown to Merchant
  deliveryCode: string;
  payoutDestination: 'M-Pesa' | 'Nexa Wallet';
  status: 'in_transit' | 'delivered' | 'cancelled';
  scheduledFor?: string;
  isService?: boolean;
}

export interface CartItem {
  productId: string;
  quantity: number;
}

export interface UserSettings {
  account: {
    name: string;
    phone: string;
    username: string;
    bio: string;
    avatarUri: string | null;
    bannerUri: string | null;
    bannerPresetId: string;
    homeArea: BroadArea;
    activeRole: UserRole;
  };
  wallet: {
    balance: number; // Demo balance only until a licensed payment provider exists
    payoutDestination: 'M-Pesa' | 'Nexa Wallet';
  };
  preferences: UserPreferences;
  appearance: {
    themeMode: 'light' | 'dark';
    texture: 'default';
  };
  notifications: {
    bookings: boolean;
    chats: boolean;
    offers: boolean;
  };
  privacy: {
    privateProfile: boolean;
    allowMessagesFrom: 'Everyone' | 'Verified Only';
    blockedIds: string[];
  };
  device: {
    dataSaver: boolean;
  };
}

export interface Place {
  id: string;
  buildingName: string;
  plotNumber: string;
  broadArea: BroadArea;
  landmarks: NearbyLandmark[];
  exactAddress: string;
  gpsLabel: string;
  amenities: Amenity[];
  imageUrl: string;
  mediaUris?: string[];
}

export interface RentOffer {
  id: string;
  placeId: string;
  kind: 'rent';
  postedByRole: 'scout' | 'host';
  ownerId: string;
  ownerName: string;
  ownerHandle: string;
  verified: boolean;
  units: UnitOption[];
  unlockFee: number;
  rentVisibility: RentVisibilityMode;
  viewingFee: number;
  privateCaretakerPhone?: string;
  permissionAttested?: boolean;
  availability: 'available' | 'taken' | 'paused';
  status: ListingStatus;
}

export interface StayOffer {
  id: string;
  placeId: string;
  kind: 'stay';
  postedByRole: 'airbnb_host';
  ownerId: string;
  ownerName: string;
  ownerHandle: string;
  verified: boolean;
  unitType: UnitType;
  maxGuests: number;
  nightlyRate: number;
  cleaningFee: number;
  availableDates?: string;
  guestRules?: string;
  cancellationTerms?: string;
  availability: 'available' | 'taken' | 'paused';
  status: ListingStatus;
}

export type Offer = RentOffer | StayOffer;
