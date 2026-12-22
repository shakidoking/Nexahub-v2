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
  | 'Lift'
  | 'Parking'
  | 'Swimming Pool'
  | 'Wi-Fi'
  | 'Security / CCTV'
  | 'Backup Power';

export type LandmarkCategory = 'School' | 'Hospital' | 'Stage' | 'Shopping';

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

export interface UnitOption {
  type: UnitType;
  monthlyRent: number;
  deposit: number;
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
  caption: string;
  stars: number;
  availability: 'available' | 'taken' | 'paused';
  lastHeartbeatDaysAgo: number;
  flagCount: number;
  // Scout pricing & privacy
  unlockFee: number; // 0 if free (Landlord/Host choice), else 100–200
  rentVisibility: RentVisibilityMode;
  viewingFee: number; // Scout-set Booked Viewing fee; 0 for Landlord direct
  privateCaretakerPhone?: string; // INTERNAL ONLY — never shown to Seekers
  permissionAttested?: boolean;
  // Airbnb specific
  nightlyRate?: number;
  cleaningFee?: number;
  maxGuests?: number;
  availableDates?: string;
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
  description: string;
}

export interface ChatMessage {
  id: string;
  sender: 'me' | 'them' | 'system';
  text: string;
  timestamp: string;
  maskedPhone?: boolean;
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
  messages: ChatMessage[];
}

export interface AppNotification {
  id: string;
  channel: 'home' | 'shop' | 'system';
  title: string;
  body: string;
  timeAgo: string;
  read: boolean;
}

export interface EscrowBooking {
  id: string;
  listingId: string;
  buildingName: string;
  broadArea: BroadArea;
  kind: 'viewing' | 'airbnb';
  scoutOrHostName: string;
  scheduledFor: string;
  amountHeld: number;
  checkInPin: string;
  status: 'held' | 'released' | 'refunded';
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
}
