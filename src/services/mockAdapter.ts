import {
  AppNotification,
  BroadArea,
  ChatThread,
  EscrowBooking,
  HomeListing,
  ListingStatus,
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
  minRent?: number | null;
  maxRent?: number | null;
  freshOnly?: boolean;
  verifiedVisitOnly?: boolean;
}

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
      prefs: UserPreferences | null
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
  };
  booking: {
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
  settings: {
    persistedToBackend: false;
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
    filterAndRank: (listings, filters, prefs) => {
      // 1. Apply hard filters first (never outranked by paid promos or higher rent)
      const q = (filters.query || '').trim().toLowerCase();
      const matched = listings.filter((l) => {
        if (l.availability === 'paused' || l.status === 'draft' || l.status === 'rejected') {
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

      // 2. Rank matching results for signed-in users only (never claim learned prefs for guests)
      if (!prefs) {
        return matched.map((item) => ({ item, reason: null }));
      }

      return matched
        .map((item) => {
          let score = 0;
          const reasons: string[] = [];

          if (prefs.preferredAreas.includes(item.broadArea)) {
            score += 4;
            reasons.push(`in ${item.broadArea}`);
          }
          if (
            prefs.preferredUnit !== 'All' &&
            item.units.some((u) => u.type === prefs.preferredUnit)
          ) {
            score += 3;
            reasons.push(prefs.preferredUnit);
          }
          if (
            prefs.maxRent != null &&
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
  },
  booking: {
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
  settings: {
    persistedToBackend: false,
  },
};

// Re-export helpers for typing clarity
export type { AppNotification, ChatThread, Product, ServiceListing };
