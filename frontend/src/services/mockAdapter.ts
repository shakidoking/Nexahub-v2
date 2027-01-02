import {
  AppNotification,
  BroadArea,
  ChatThread,
  EscrowBooking,
  HomeListing,
  LandmarkCategory,
  ListingStatus,
  Offer,
  Place,
  Product,
  ServiceListing,
  UnitType,
  UserPreferences,
  UserRole,
} from '../types';

/**
 * Backend-ready data adapter contracts for Nexa Hub.
 * Prototype screens talk to these typed interfaces via NexaStore.
 * Swap `mockAdapter` with a live API client without rewriting screens.
 */

export interface SearchFilters {
  query?: string;
  area?: BroadArea | 'All';
  unitType?: UnitType | 'All';
  landmark?: LandmarkCategory | 'All';
  topTab?: 'for_you' | 'airbnbs' | 'following';
  followingIds?: string[];
  minRent?: number | null;
  maxRent?: number | null;
  freshOnly?: boolean;
  verifiedVisitOnly?: boolean;
}

export interface BookingFeeQuote {
  rawTotalFee: number;
  unlockCredit: number;
  totalFee: number;
  holdAmount: number;
  balanceDue: number;
}

const KENYA_PHONE_REGEX = /(?:\+?254|0)[17]\d{2}[\s-]?\d{3}[\s-]?\d{3}/g;

export interface NexaDataAdapter {
  mode: 'mock';
  auth: {
    label: string;
    isSimulated: true;
  };
  profile: {
    activateRole: (current: UserRole[], role: UserRole) => UserRole[];
  };
  search: {
    filterAndRank: (
      listings: HomeListing[],
      filters: SearchFilters,
      prefs: UserPreferences | null,
      signals?: { starredIds?: string[]; savedIds?: string[]; followingIds?: string[] }
    ) => { item: HomeListing; reason: string | null }[];
  };
  listings: {
    canSubmitDraft: (draft: {
      buildingName: string;
      broadArea: BroadArea;
      unitsCount: number;
    }) => { ok: boolean; error?: string };
    nextStatusOnSubmit: (verified: boolean) => ListingStatus;
  };
  chat: {
    isPermittedPair: (myRole: UserRole, otherRole: UserRole) => boolean;
    formatThreadTitle: (name: string, role: UserRole) => string;
    maskPhoneNumbers: (text: string) => { text: string; masked: boolean };
  };
  booking: {
    rules: {
      locationUnlockMin: number;
      locationUnlockMax: number;
      maxViewingHold: number;
      airbnbHoldRate: number;
      scoutReplyWindowHours: number;
      flagsToPause: number;
      flagRefundRatio: number;
      phoneMaskedInChat: true;
      demoWalletStartBalance: number;
    };
    computeFeeQuote: (input: {
      kind: HomeListing['kind'];
      viewingFee: number;
      nightlyRate?: number;
      cleaningFee?: number;
      unlockFee: number;
      unlockPaid: boolean;
    }) => BookingFeeQuote;
    labelForStage: (stage: EscrowBooking['stageStatus']) => string;
  };
  notifications: {
    isOsPushConnected: false;
  };
  products: {
    modelType: 'product';
  };
  services: {
    modelType: 'service';
  };
  places: {
    matchExistingPlace: (places: Place[], plotNumber: string, broadArea: BroadArea, buildingName?: string) => Place | null;
    mergeListingsToPlaces: (listings: HomeListing[]) => { places: Place[]; offers: Offer[] };
  };
  settings: {
    persistedToBackend: false;
    persistedOnDevice: true;
  };
}

const ROLE_DISPLAY: Record<UserRole, string> = {
  seeker: 'Seeker',
  scout: 'Scout',
  merchant: 'Merchant',
  fundi_crew: 'Fundi',
  host: 'Landlord',
  airbnb_host: 'Airbnb Host',
};

const BOOKING_RULES: NexaDataAdapter['booking']['rules'] = {
  locationUnlockMin: 100,
  locationUnlockMax: 200,
  maxViewingHold: 100,
  airbnbHoldRate: 0.1,
  scoutReplyWindowHours: 2,
  flagsToPause: 2,
  flagRefundRatio: 0.5,
  phoneMaskedInChat: true,
  demoWalletStartBalance: 50000,
};

export const mockAdapter: NexaDataAdapter = {
  mode: 'mock',
  auth: {
    label: 'Prototype session (no real OTP or backend auth yet)',
    isSimulated: true,
  },
  profile: {
    activateRole: (current, role) =>
      current.includes(role) ? current : [...current, role],
  },
  search: {
    filterAndRank: (listings, filters, prefs, signals) => {
      // 1. Apply ALL hard filters first (single source of truth; no screen-side pre-filters)
      const q = (filters.query || '').trim().toLowerCase();
      const matched = listings.filter((l) => {
        if (l.availability === 'paused' || l.status === 'draft' || l.status === 'rejected') {
          return false;
        }
        if (filters.topTab === 'airbnbs' && l.kind !== 'airbnb') {
          return false;
        }
        if (
          filters.topTab === 'following' &&
          !(filters.followingIds || []).includes(l.ownerId)
        ) {
          return false;
        }
        if (
          filters.landmark &&
          filters.landmark !== 'All' &&
          !l.landmarks.some((lm) => lm.category === filters.landmark)
        ) {
          return false;
        }
        if (filters.area && filters.area !== 'All' && l.broadArea !== filters.area) {
          return false;
        }
        if (
          filters.unitType &&
          filters.unitType !== 'All' &&
          !l.units.some((u) => u.type === filters.unitType)
        ) {
          return false;
        }
        if (filters.minRent != null && l.kind !== 'airbnb') {
          if (!l.units.some((u) => u.monthlyRent >= filters.minRent!)) return false;
        }
        if (filters.maxRent != null) {
          const ok =
            l.kind === 'airbnb'
              ? (l.nightlyRate || 0) <= filters.maxRent!
              : l.units.some((u) => u.monthlyRent <= filters.maxRent!);
          if (!ok) return false;
        }
        if (filters.freshOnly && l.lastHeartbeatDaysAgo > 3) return false;
        if (filters.verifiedVisitOnly && !l.verificationClaims?.propertyVisited) return false;
        if (q) {
          const hay = [
            l.broadArea,
            l.buildingName,
            ...l.landmarks.map((lm) => lm.name),
            ...l.units.map((u) => u.type),
          ]
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });

      // 2. Rank matching results for signed-in users using prefs + behavioral signals
      if (!prefs && (!signals || (!signals.starredIds?.length && !signals.savedIds?.length && !signals.followingIds?.length))) {
        return matched.map((item) => ({ item, reason: null }));
      }

      // Infer taste profile from starred/saved homes so users don't scroll endlessly
      const engagedIds = new Set([...(signals?.starredIds || []), ...(signals?.savedIds || [])]);
      const followedSet = new Set(signals?.followingIds || []);
      const likedAreas = new Map<string, number>();
      const likedUnits = new Map<string, number>();
      const likedLandmarks = new Map<string, number>();
      if (engagedIds.size > 0) {
        for (const l of listings) {
          if (!engagedIds.has(l.id)) continue;
          likedAreas.set(l.broadArea, (likedAreas.get(l.broadArea) || 0) + 1);
          for (const u of l.units) {
            likedUnits.set(u.type, (likedUnits.get(u.type) || 0) + 1);
          }
          for (const lm of l.landmarks) {
            likedLandmarks.set(lm.category, (likedLandmarks.get(lm.category) || 0) + 1);
          }
        }
      }

      return matched
        .map((item) => {
          let score = 0;
          const reasons: string[] = [];

          if (prefs?.preferredAreas.includes(item.broadArea)) {
            score += 4;
            reasons.push(`in ${item.broadArea}`);
          } else if (likedAreas.has(item.broadArea)) {
            score += Math.min(3, (likedAreas.get(item.broadArea) || 0) * 1.5);
            reasons.push(`similar area: ${item.broadArea}`);
          }

          if (
            prefs &&
            prefs.preferredUnit !== 'All' &&
            item.units.some((u) => u.type === prefs.preferredUnit)
          ) {
            score += 3;
            reasons.push(prefs.preferredUnit);
          } else if (item.units.some((u) => likedUnits.has(u.type))) {
            score += 2;
            const topUnit = item.units.find((u) => likedUnits.has(u.type))?.type;
            if (topUnit) reasons.push(`liked ${topUnit}`);
          }

          if (item.landmarks.some((lm) => likedLandmarks.has(lm.category))) {
            score += 1.5;
          }
          if (followedSet.has(item.ownerId)) {
            score += 3;
            reasons.push('from account you follow');
          }
          if (
            prefs?.maxRent != null &&
            item.kind !== 'airbnb' &&
            item.units.some((u) => u.monthlyRent <= prefs.maxRent!)
          ) {
            score += 2;
            reasons.push('fits budget');
          }
          if (item.lastHeartbeatDaysAgo <= 2) {
            score += 2;
            reasons.push('freshly checked');
          }
          if (item.verificationClaims?.propertyVisited) {
            score += 1;
          }
          if (item.stars > 0) {
            score += Math.min(1.5, item.stars / 40);
          }

          return {
            item,
            score,
            reason: reasons.length > 0 ? `Matches: ${reasons.slice(0, 2).join(' · ')}` : null,
          };
        })
        .sort((a, b) => b.score - a.score)
        .map(({ item, reason }) => ({ item, reason }));
    },
  },
  listings: {
    canSubmitDraft: ({ buildingName, unitsCount }) => {
      if (!buildingName.trim()) {
        return { ok: false, error: 'Add a building name or lane/landmark label.' };
      }
      if (unitsCount <= 0) {
        return { ok: false, error: 'Add at least one unit before submitting.' };
      }
      return { ok: true };
    },
    nextStatusOnSubmit: (verified) => (verified ? 'live' : 'under_review'),
  },
  chat: {
    // Enforce marketplace rule: seeker-to-seeker chat is not permitted
    isPermittedPair: (myRole, otherRole) => !(myRole === 'seeker' && otherRole === 'seeker'),
    formatThreadTitle: (name, role) => `${name} — ${ROLE_DISPLAY[role]}`,
    maskPhoneNumbers: (raw) => {
      const hasPhone = KENYA_PHONE_REGEX.test(raw);
      KENYA_PHONE_REGEX.lastIndex = 0;
      if (!hasPhone) return { text: raw, masked: false };
      return {
        text: raw.replace(KENYA_PHONE_REGEX, '[number hidden — stay on Nexa Hub]'),
        masked: true,
      };
    },
  },
  booking: {
    rules: BOOKING_RULES,
    computeFeeQuote: ({ kind, viewingFee, nightlyRate, cleaningFee, unlockFee, unlockPaid }) => {
      const isAirbnb = kind === 'airbnb';
      const rawTotalFee = isAirbnb
        ? (nightlyRate || 0) + (cleaningFee || 0)
        : viewingFee;
      const unlockCredit =
        !isAirbnb && unlockPaid && unlockFee > 0
          ? Math.min(unlockFee, rawTotalFee)
          : 0;
      const totalFee = Math.max(0, rawTotalFee - unlockCredit);
      const holdAmount = isAirbnb
        ? Math.round(totalFee * BOOKING_RULES.airbnbHoldRate)
        : Math.min(BOOKING_RULES.maxViewingHold, totalFee);
      const balanceDue = Math.max(0, totalFee - holdAmount);
      return { rawTotalFee, unlockCredit, totalFee, holdAmount, balanceDue };
    },
    labelForStage: (stage) => {
      switch (stage) {
        case 'pending_hold':
          return 'Awaiting Confirmation';
        case 'accepted':
          return 'Time Agreed · Pay Fee';
        case 'adjusted':
          return 'New Time / Fee Proposed';
        case 'paid':
          return 'Confirmed · Code Ready';
        case 'released':
          return 'Check-In Complete';
        case 'declined':
          return 'Declined';
        case 'unconfirmed':
          return 'No Reply · Expired';
        case 'cancelled':
          return 'Cancelled';
        case 'no_show':
          return 'No-Show Logged';
        case 'disputed':
          return 'Under Review';
      }
    },
  },
  notifications: {
    isOsPushConnected: false,
  },
  products: {
    modelType: 'product',
  },
  services: {
    modelType: 'service',
  },
  places: {
    matchExistingPlace: (places, plotNumber, broadArea, buildingName) => {
      const normPlot = plotNumber.trim().toLowerCase();
      const normName = (buildingName || '').trim().toLowerCase();
      if (!normPlot && !normName) return null;
      return (
        places.find((p) => {
          if (p.broadArea !== broadArea) return false;
          if (normPlot && p.plotNumber.trim().toLowerCase() === normPlot) return true;
          if (normName && p.buildingName.trim().toLowerCase() === normName) return true;
          return false;
        }) ?? null
      );
    },
    mergeListingsToPlaces: (listings) => {
      const placeMap = new Map<string, Place>();
      const offers: Offer[] = [];
      for (const l of listings) {
        const key = `${l.broadArea.toLowerCase()}::${l.plotNumber.trim().toLowerCase() || l.buildingName.trim().toLowerCase()}`;
        let place = placeMap.get(key);
        if (!place) {
          place = {
            id: `place-${l.id}`,
            buildingName: l.buildingName,
            plotNumber: l.plotNumber,
            broadArea: l.broadArea,
            landmarks: l.landmarks,
            exactAddress: l.exactAddress,
            gpsLabel: l.gpsLabel,
            amenities: l.amenities,
            imageUrl: l.imageUrl,
            mediaUris: l.mediaUris,
          };
          placeMap.set(key, place);
        }
        if (l.kind === 'airbnb') {
          offers.push({
            id: `offer-${l.id}`,
            placeId: place.id,
            kind: 'stay',
            postedByRole: 'airbnb_host',
            ownerId: l.ownerId,
            ownerName: l.ownerName,
            ownerHandle: l.ownerHandle,
            verified: l.verified,
            unitType: l.units[0]?.type || 'Bedsitter',
            maxGuests: l.maxGuests || 2,
            nightlyRate: l.nightlyRate || 0,
            cleaningFee: l.cleaningFee || 0,
            availableDates: l.availableDates,
            guestRules: l.guestRules,
            cancellationTerms: l.cancellationTerms,
            availability: l.availability,
            status: l.status || 'live',
          });
        } else {
          offers.push({
            id: `offer-${l.id}`,
            placeId: place.id,
            kind: 'rent',
            postedByRole: l.postedByRole === 'host' ? 'host' : 'scout',
            ownerId: l.ownerId,
            ownerName: l.ownerName,
            ownerHandle: l.ownerHandle,
            verified: l.verified,
            units: l.units,
            unlockFee: l.unlockFee,
            rentVisibility: l.rentVisibility,
            viewingFee: l.viewingFee,
            privateCaretakerPhone: l.privateCaretakerPhone,
            permissionAttested: l.permissionAttested,
            availability: l.availability,
            status: l.status || 'live',
          });
        }
      }
      return { places: Array.from(placeMap.values()), offers };
    },
  },
  settings: {
    persistedToBackend: false,
    persistedOnDevice: true,
  },
};

// Re-export helpers for typing clarity
export type { AppNotification, ChatThread, Product, ServiceListing };
