import React, { useMemo, useRef, useState } from 'react';
import {
  Alert,
  Dimensions,
  Linking,
  Modal,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AutoImageCarousel, getPhotosForListing } from '../components/AutoImageCarousel';
import {
  DateTimeSlotPicker,
  getDefaultDateMMDDYYYY,
  TIME_OF_DAY_SLOTS,
} from '../components/DateTimeSlotPicker';
import { mockAdapter } from '../services/mockAdapter';
import { useNexa } from '../store/NexaStore';
import { formatKES, Radii, Spacing } from '../theme';
import { HomeListing } from '../types';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const GALLERY_WIDTH = SCREEN_WIDTH - Spacing.lg * 2;

const REPORT_REASONS = [
  'Fake or misleading photos',
  'House already taken',
  'Wrong rent or deposit',
  'Asked for money outside Nexa Hub',
  'Scam or unsafe behavior',
  'Other',
];

interface Props {
  listing: HomeListing;
  onClose: () => void;
  onSelectListing: (next: HomeListing) => void;
  onOpenThread: (threadId: string) => void;
}

export const ListingDetailScreen: React.FC<Props> = ({
  listing,
  onClose,
  onSelectListing,
  onOpenThread,
}) => {
  const {
    palette,
    listings,
    communities,
    savedIds,
    followingIds,
    unlockedIds,
    joinedCommunityIds,
    flaggedIds,
    toggleSave,
    toggleFollow,
    unlockLocation,
    flagListing,
    requestViewingWithHold,
    openOrFindThread,
    sendChatMessage,
    walletBalance,
    userPhone,
  } = useNexa();

  const isDark = palette.mode === 'dark';
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const lightboxRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [lightboxVisible, setLightboxVisible] = useState(false);
  const [lightboxIdx, setLightboxIdx] = useState(0);
  const [bookingDate, setBookingDate] = useState(() => getDefaultDateMMDDYYYY(1));
  const [bookingTimeSlot, setBookingTimeSlot] = useState<string>(TIME_OF_DAY_SLOTS[0]);
  const [showBookingInput, setShowBookingInput] = useState(false);
  const [reportVisible, setReportVisible] = useState(false);
  const [reportReason, setReportReason] = useState<string | null>(null);
  const [reportNote, setReportNote] = useState('');
  const [profileVisible, setProfileVisible] = useState(false);
  const [unlockSheetVisible, setUnlockSheetVisible] = useState(false);
  const [mpesaPhone, setMpesaPhone] = useState(() => (userPhone || '').replace(/^\+254/, '').trim());

  const photos = useMemo(() => getPhotosForListing(listing), [listing]);
  const isAirbnb = listing.kind === 'airbnb';
  const isLandlord = listing.postedByRole === 'host';
  const memberCommunity = communities.find(
    (c) => joinedCommunityIds.includes(c.id) && c.broadArea === listing.broadArea
  );
  const unlocked = unlockedIds.includes(listing.id) || !!memberCommunity;
  const saved = savedIds.includes(listing.id);
  const following = followingIds.includes(listing.ownerId);
  const flagged = flaggedIds.includes(listing.id);
  const depositHidden =
    !isAirbnb &&
    (listing.rentVisibility === 'location_and_rent' || !!listing.hideDeposit) &&
    !unlocked;

  const primaryUnit = listing.units[0];
  const rentAmount = isAirbnb
    ? listing.nightlyRate || 0
    : primaryUnit?.monthlyRent || 0;
  const depositAmount = isAirbnb
    ? listing.cleaningFee || 0
    : primaryUnit?.deposit || 0;

  const similarListings = useMemo(
    () =>
      listings
        .filter((l) => l.id !== listing.id && l.availability !== 'paused')
        .slice(0, 4),
    [listings, listing.id]
  );

  const ownerListings = useMemo(
    () =>
      listings.filter(
        (l) => l.ownerId === listing.ownerId && l.availability !== 'paused'
      ),
    [listings, listing.ownerId]
  );

  const fireTap = () => {
    try {
      Haptics.selectionAsync().catch(() => {});
    } catch {}
  };

  const openLightbox = (idx: number) => {
    fireTap();
    setLightboxIdx(idx);
    setLightboxVisible(true);
    setTimeout(() => {
      lightboxRef.current?.scrollTo({ x: idx * SCREEN_WIDTH, animated: false });
    }, 60);
  };

  const handleShare = async () => {
    fireTap();
    try {
      await Share.share({
        message: `${listing.buildingName} in ${listing.broadArea} on Nexa Hub — ${
          isAirbnb
            ? `${formatKES(rentAmount)}/night`
            : `${formatKES(rentAmount)}/mo`
        }`,
      });
    } catch {}
  };

  const handleUnlock = () => {
    fireTap();
    if (listing.unlockFee === 0) {
      const res = unlockLocation(listing.id);
      Alert.alert(res.ok ? 'Location Unlocked' : 'Notice', res.message);
      return;
    }
    // Never silently deduct money — open chat-first & payment method sheet
    setUnlockSheetVisible(true);
  };

  const handleConfirmPinInChat = () => {
    fireTap();
    setUnlockSheetVisible(false);
    const id = openOrFindThread({
      channel: 'home',
      title: `${listing.buildingName} • ${listing.broadArea}`,
      subtitle: `Pin unlock (${formatKES(listing.unlockFee)}) — confirm availability first`,
      counterpartName: listing.ownerName,
      counterpartRole: listing.postedByRole,
      verified: listing.verified,
    });
    sendChatMessage(
      id,
      `Hi ${listing.ownerName}, I'd like to unlock the exact GPS pin for ${listing.buildingName} (${formatKES(listing.unlockFee)}). Please confirm the unit is still available before I pay.`
    );
    onClose();
    onOpenThread(id);
  };

  const handlePayUnlockWallet = () => {
    fireTap();
    setUnlockSheetVisible(false);
    const res = unlockLocation(listing.id);
    Alert.alert(res.ok ? 'Location Unlocked' : 'Notice', res.message);
  };

  const handlePayUnlockMpesa = () => {
    fireTap();
    const digits = mpesaPhone.replace(/\D/g, '').replace(/^0/, '');
    if (digits.length < 9) {
      Alert.alert('Valid M-Pesa Number', 'Enter your Safaricom number (e.g. 712 345 678) for the STK Push.');
      return;
    }
    setUnlockSheetVisible(false);
    const res = unlockLocation(listing.id);
    Alert.alert(
      res.ok ? 'M-Pesa STK Demo Confirmed' : 'Notice',
      res.ok
        ? `STK prompt sent to +254${digits} (demo mode — live M-Pesa Daraja/IntaSend not yet connected). ${res.message}`
        : res.message
    );
  };

  const handleBook = () => {
    fireTap();
    if (!showBookingInput) {
      setShowBookingInput(true);
      return;
    }
    const scheduledFor = `${bookingDate} • ${bookingTimeSlot}`;
    const res = requestViewingWithHold(listing.id, scheduledFor);
    if (!res.ok || !res.threadId) {
      Alert.alert('Request Failed', res.message);
      return;
    }
    setShowBookingInput(false);
    onClose();
    onOpenThread(res.threadId);
  };

  const handleChat = () => {
    fireTap();
    const id = openOrFindThread({
      channel: 'home',
      title: `${listing.buildingName} • ${listing.broadArea}`,
      subtitle: isAirbnb
        ? 'Direct Airbnb Host chat'
        : 'Check-In PIN protected viewing',
      counterpartName: listing.ownerName,
      counterpartRole: listing.postedByRole,
      verified: listing.verified,
    });
    onClose();
    onOpenThread(id);
  };

  const handleFlag = () => {
    fireTap();
    setReportVisible(true);
  };

  const submitReport = () => {
    if (!reportReason) {
      Alert.alert('Select a reason', 'Please choose a violation reason before submitting.');
      return;
    }
    fireTap();
    const res = flagListing(listing.id, reportReason, reportNote.trim() || undefined);
    setReportVisible(false);
    setReportReason(null);
    setReportNote('');
    if (res.paused) {
      Alert.alert(
        'Listing Paused for Review',
        'Multiple reports received. Listing is temporarily paused while both sides can share evidence. Eligible refunds are issued after review — Scouts are not auto-penalized.'
      );
      onClose();
    } else {
      Alert.alert(
        'Report Submitted for Review',
        'Thanks for flagging. Both sides can submit evidence and appeal. Eligible refunds are processed after review.'
      );
    }
  };

  const roleLabel =
    listing.postedByRole === 'scout'
      ? 'Scout'
      : listing.postedByRole === 'host'
      ? 'Landlord'
      : 'Airbnb Host';

  const cardSurface = isDark ? palette.surface : '#FFFFFF';
  const softBorder = isDark ? palette.border : '#EAE6DD';

  const bgGradient: readonly [string, string, string] = isDark
    ? ['#1B140F', '#0F172A', '#07221B']
    : ['#FFE8D2', '#F8F7F4', '#E1F5ED'];

  return (
    <LinearGradient
      colors={bgGradient}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.safe}
    >
      <SafeAreaView style={styles.safe} edges={['top']}>
      {/* Top Bar — matching "< Back to listings" + Heart & Share pills */}
      <View style={styles.topBar}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => {
            fireTap();
            onClose();
          }}
        >
          <Ionicons name="chevron-back" size={19} color={palette.text} />
          <Text style={[styles.backText, { color: palette.text }]}>
            Back to listings
          </Text>
        </TouchableOpacity>

        <View style={styles.topIcons}>
          <TouchableOpacity
            style={[
              styles.roundIconBtn,
              { backgroundColor: cardSurface, borderColor: softBorder },
            ]}
            onPress={() => {
              fireTap();
              toggleSave(listing.id);
            }}
          >
            <Ionicons
              name={saved ? 'heart' : 'heart-outline'}
              size={19}
              color={saved ? '#EF4444' : palette.text}
            />
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.roundIconBtn,
              { backgroundColor: cardSurface, borderColor: softBorder },
            ]}
            onPress={handleShare}
          >
            <Ionicons name="share-social-outline" size={19} color={palette.text} />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        ref={scrollRef}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Auto-scrolling Image Carousel — tap any photo to open fullscreen viewer */}
        <View style={[styles.galleryBox, { backgroundColor: listing.imageUrl }]}>
          <AutoImageCarousel
            photos={photos}
            width={GALLERY_WIDTH}
            height={270}
            fallbackColor={listing.imageUrl}
            autoScroll={!lightboxVisible}
            intervalMs={4000}
            showArrows
            showCounter
            onPressPhoto={(idx) => openLightbox(idx)}
          />
        </View>

        {/* Main Property Details Card */}
        <View style={[styles.card, { backgroundColor: cardSurface, borderColor: softBorder }]}>
          <View style={styles.metaTopRow}>
            <View
              style={[
                styles.typeBadge,
                { backgroundColor: isAirbnb ? '#FFF1E6' : '#EBF4FF' },
              ]}
            >
              <Text
                style={[
                  styles.typeBadgeText,
                  { color: isAirbnb ? '#C2410C' : '#1D4ED8' },
                ]}
              >
                {isAirbnb ? 'Airbnb Stay' : 'Apartment'}
              </Text>
            </View>
            <Text style={[styles.updatedText, { color: palette.textMuted }]}>
              Confirmed {listing.lastHeartbeatDaysAgo === 0 ? 'today' : `${listing.lastHeartbeatDaysAgo} days ago`} • Not a reservation
            </Text>
          </View>

          <Text style={[styles.title, { color: palette.text }]}>
            {listing.buildingName}
          </Text>
          <View style={styles.locationRow}>
            <Ionicons name="location-outline" size={15} color={palette.textSecondary} />
            <Text style={[styles.locationText, { color: palette.textSecondary }]}>
              {unlocked
                ? listing.exactAddress
                : `${listing.broadArea}, Nairobi`}
            </Text>
          </View>

          {/* 3-Column Stat Bar: RENT | DEPOSIT | AVAILABLE */}
          <View
            style={[
              styles.statsBar,
              {
                borderTopColor: softBorder,
                borderBottomColor: softBorder,
              },
            ]}
          >
            <View style={styles.statCol}>
              <Text style={[styles.statLabel, { color: palette.textMuted }]}>
                {isAirbnb ? 'NIGHTLY' : 'RENT'}
              </Text>
              <Text style={[styles.statValue, { color: palette.text }]}>
                {formatKES(rentAmount)}
              </Text>
            </View>
            <View style={[styles.statCol, styles.statDivider, { borderColor: softBorder }]}>
              <Text style={[styles.statLabel, { color: palette.textMuted }]}>
                {isAirbnb ? 'CLEANING' : 'DEPOSIT'}
              </Text>
              <Text
                style={[
                  styles.statValue,
                  { color: depositHidden ? palette.accent : palette.text },
                ]}
              >
                {depositHidden ? 'Locked' : formatKES(depositAmount)}
              </Text>
            </View>
            <View style={styles.statCol}>
              <Text style={[styles.statLabel, { color: palette.textMuted }]}>
                {isAirbnb ? 'MAX GUESTS' : 'AVAILABLE'}
              </Text>
              <Text style={[styles.statValue, { color: palette.text }]}>
                {isAirbnb
                  ? `${listing.maxGuests || 2} guests`
                  : listing.availability === 'available'
                  ? 'Now'
                  : 'Taken'}
              </Text>
            </View>
          </View>

          {/* About this home */}
          <Text style={[styles.sectionHeading, { color: palette.text }]}>
            About this home
          </Text>
          <Text style={[styles.bodyText, { color: palette.textSecondary }]}>
            {listing.caption}
          </Text>

          {/* Available Units if multiple */}
          {!isAirbnb && listing.units.length > 1 && (
            <View style={styles.unitsList}>
              <Text style={[styles.sectionHeading, { color: palette.text, marginTop: Spacing.md }]}>
                Available units
              </Text>
              {listing.units.map((u) => (
                <View
                  key={u.type}
                  style={[
                    styles.unitRow,
                    { backgroundColor: palette.bg, borderColor: softBorder },
                  ]}
                >
                  <Text style={[styles.unitType, { color: palette.text }]}>{u.type}</Text>
                  <Text style={[styles.unitPrice, { color: palette.text }]}>
                    {listing.rentVisibility === 'location_and_rent' && !unlocked
                      ? 'Unlock to see rent'
                      : `${formatKES(u.monthlyRent)}/mo`}
                  </Text>
                </View>
              ))}
            </View>
          )}

          {/* Amenities */}
          <Text style={[styles.sectionHeading, { color: palette.text, marginTop: Spacing.lg }]}>
            Amenities
          </Text>
          <View style={styles.chipsWrap}>
            {listing.amenities.map((am) => (
              <View
                key={am}
                style={[
                  styles.amenityChip,
                  { backgroundColor: palette.bg, borderColor: softBorder },
                ]}
              >
                <Ionicons name="checkmark-circle-outline" size={15} color={palette.text} />
                <Text style={[styles.amenityText, { color: palette.text }]}>{am}</Text>
              </View>
            ))}
          </View>

          {/* Nearby Landmarks */}
          {listing.landmarks.length > 0 && (
            <>
              <Text style={[styles.sectionHeading, { color: palette.text, marginTop: Spacing.lg }]}>
                Nearby landmarks
              </Text>
              <View style={styles.chipsWrap}>
                {listing.landmarks.map((lm, i) => (
                  <View
                    key={`${lm.category}-${i}`}
                    style={[
                      styles.amenityChip,
                      { backgroundColor: palette.bg, borderColor: softBorder },
                    ]}
                  >
                    <Ionicons name="location-outline" size={14} color={palette.accent} />
                    <Text style={[styles.amenityText, { color: palette.textSecondary }]}>
                      {lm.category}: {lm.name}
                    </Text>
                  </View>
                ))}
              </View>
            </>
          )}
        </View>

        {/* Rent / CTA / Posted By Card — matches right column in screenshots */}
        <View style={[styles.card, { backgroundColor: cardSurface, borderColor: softBorder }]}>
          <View style={styles.priceRow}>
            <View>
              <Text style={[styles.priceLabel, { color: palette.textMuted }]}>
                {isAirbnb ? 'NIGHTLY RATE' : 'RENT'}
              </Text>
              <View style={styles.priceLine}>
                <Text style={[styles.priceBig, { color: palette.text }]}>
                  {formatKES(rentAmount)}
                </Text>
                <Text style={[styles.priceUnit, { color: palette.textSecondary }]}>
                  {isAirbnb ? ' / night' : ' / mo'}
                </Text>
              </View>
            </View>
            <View
              style={[
                styles.statusPill,
                {
                  backgroundColor:
                    listing.availability === 'available'
                      ? isDark
                        ? '#063729'
                        : '#ECFDF5'
                      : '#FEE2E2',
                },
              ]}
            >
              <Text
                style={[
                  styles.statusPillText,
                  {
                    color:
                      listing.availability === 'available' ? '#059669' : '#DC2626',
                  },
                ]}
              >
                {listing.availability === 'available' ? 'Active Listing' : 'Taken'}
              </Text>
            </View>
          </View>

          {showBookingInput && (() => {
            const { rawTotalFee, unlockCredit, totalFee, holdAmount: holdNow, balanceDue: balanceLater } =
              mockAdapter.booking.computeFeeQuote({
                kind: listing.kind,
                viewingFee: listing.viewingFee,
                nightlyRate: rentAmount,
                cleaningFee: depositAmount,
                unlockFee: listing.unlockFee,
                unlockPaid: unlocked,
              });
            return (
              <View style={{ marginBottom: Spacing.md, gap: 10 }}>
                <DateTimeSlotPicker
                  dateValue={bookingDate}
                  timeSlot={bookingTimeSlot}
                  onChangeDate={setBookingDate}
                  onChangeTimeSlot={setBookingTimeSlot}
                  palette={palette}
                />
                <View
                  style={{
                    backgroundColor: isDark ? '#162032' : '#F4F1EA',
                    borderRadius: Radii.md,
                    borderWidth: 1,
                    borderColor: softBorder,
                    padding: Spacing.sm + 2,
                    marginBottom: 6,
                    gap: 4,
                  }}
                >
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text style={{ fontSize: 12, color: palette.textSecondary }}>
                      {isAirbnb ? 'Total stay fee' : 'Standard viewing fee'}
                    </Text>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: palette.text }}>
                      {formatKES(rawTotalFee)}
                    </Text>
                  </View>
                  {unlockCredit > 0 && (
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      <Text style={{ fontSize: 12, color: '#059669', fontWeight: '700' }}>
                        Unlock fee credit (no double charge)
                      </Text>
                      <Text style={{ fontSize: 12, fontWeight: '800', color: '#059669' }}>
                        -{formatKES(unlockCredit)}
                      </Text>
                    </View>
                  )}
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text style={{ fontSize: 12, color: palette.textSecondary }}>
                      Net total upfront
                    </Text>
                    <Text style={{ fontSize: 12, fontWeight: '800', color: palette.text }}>
                      {formatKES(totalFee)}
                    </Text>
                  </View>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text style={{ fontSize: 12, color: palette.textSecondary }}>
                      Commitment hold now {isAirbnb ? '(10%)' : '(flat)'}
                    </Text>
                    <Text style={{ fontSize: 12, fontWeight: '800', color: palette.accent }}>
                      {formatKES(holdNow)}
                    </Text>
                  </View>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text style={{ fontSize: 12, color: palette.textSecondary }}>
                      Balance after accept
                    </Text>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: '#059669' }}>
                      {formatKES(balanceLater)}
                    </Text>
                  </View>
                </View>
                <Text style={styles.escrowTiny}>
                  {isAirbnb
                    ? `Total shown upfront. Auto-refunded if declined or unanswered. Opens chat with ${listing.ownerName}.`
                    : `Any unlock fee paid on this room is credited toward viewing (no double charge). Unanswered requests auto-expire as unconfirmed and refund. Not a reservation.`}
                </Text>
              </View>
            );
          })()}

          {!isLandlord && (
            <TouchableOpacity
              style={[styles.primaryCta, { backgroundColor: '#132A1F' }]}
              onPress={handleBook}
              activeOpacity={0.86}
            >
              <Ionicons name="calendar-outline" size={18} color="#FFFFFF" />
              <Text style={styles.primaryCtaText}>
                {showBookingInput
                  ? (() => {
                      const { holdAmount: holdNow } = mockAdapter.booking.computeFeeQuote({
                        kind: listing.kind,
                        viewingFee: listing.viewingFee,
                        nightlyRate: rentAmount,
                        cleaningFee: depositAmount,
                        unlockFee: listing.unlockFee,
                        unlockPaid: unlocked,
                      });
                      return `Pay ${formatKES(holdNow)} Hold & Open Chat`;
                    })()
                  : isAirbnb
                  ? 'Request a stay'
                  : 'Request a viewing'}
              </Text>
            </TouchableOpacity>
          )}

          {!isAirbnb && !unlocked && (
            <TouchableOpacity
              style={[
                styles.secondaryBtn,
                { backgroundColor: palette.accentSoft, borderColor: palette.accent + '44' },
              ]}
              onPress={handleUnlock}
              activeOpacity={0.85}
            >
              <Ionicons name="lock-open-outline" size={16} color={palette.accent} />
              <Text style={[styles.secondaryBtnText, { color: palette.accent }]}>
                {listing.unlockFee === 0
                  ? 'Reveal Free Landlord GPS Pin'
                  : `Unlock Exact Pin • ${formatKES(listing.unlockFee)}`}
              </Text>
            </TouchableOpacity>
          )}

          {!isAirbnb && unlocked && (
            <TouchableOpacity
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel="Open exact GPS pin in Google Maps"
              onPress={() => {
                const rawPin = (listing.gpsLabel || '').trim();
                const fallbackQuery = [listing.exactAddress, listing.broadArea, 'Nairobi']
                  .filter(Boolean)
                  .join(', ');
                const mapsUrl = /^https?:\/\//i.test(rawPin)
                  ? rawPin
                  : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(rawPin || fallbackQuery)}`;
                Linking.openURL(mapsUrl).catch(() =>
                  Alert.alert('Could Not Open Maps', 'Please copy the address or GPS coordinates and open them in Google Maps.')
                );
              }}
              style={[
                styles.unlockedBanner,
                { backgroundColor: isDark ? '#063729' : '#ECFDF5', alignItems: 'center' },
              ]}
            >
              <Ionicons name="navigate-circle" size={20} color="#059669" />
              <View style={{ flex: 1 }}>
                <Text style={styles.unlockedText}>
                  {listing.exactAddress} ({listing.gpsLabel})
                </Text>
                <Text style={{ fontSize: 11.5, fontWeight: '800', color: '#059669', marginTop: 2 }}>
                  Tap to open exact pin in Google Maps →
                </Text>
              </View>
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={[
              styles.secondaryBtn,
              { backgroundColor: palette.bg, borderColor: softBorder },
            ]}
            onPress={handleChat}
            activeOpacity={0.85}
          >
            <Ionicons name="chatbubble-outline" size={16} color={palette.text} />
            <Text style={[styles.secondaryBtnText, { color: palette.text }]}>
              Ask in Inbox
            </Text>
          </TouchableOpacity>

          {/* Posted By sub-card */}
          <View
            style={[
              styles.postedByCard,
              { backgroundColor: palette.bg, borderColor: softBorder },
            ]}
          >
            <Text style={[styles.postedByLabel, { color: palette.textMuted }]}>
              POSTED BY
            </Text>
            <View style={styles.posterRow}>
              <TouchableOpacity
                activeOpacity={0.8}
                style={styles.posterTapArea}
                onPress={() => {
                  fireTap();
                  setProfileVisible(true);
                }}
              >
                <View style={styles.avatarCircle}>
                  <Text style={styles.avatarLetter}>
                    {listing.ownerName.charAt(0).toUpperCase()}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <Text style={[styles.posterName, { color: palette.text }]}>
                      {listing.ownerName}
                    </Text>
                    {listing.verified && (
                      <Ionicons name="shield-checkmark" size={13} color="#059669" />
                    )}
                  </View>
                  <Text style={[styles.posterMeta, { color: palette.textSecondary }]}>
                    {roleLabel} • {listing.ownerHandle} • View profile
                  </Text>
                </View>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => toggleFollow(listing.ownerId)}>
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: '800',
                    color: following ? '#059669' : palette.accent,
                  }}
                >
                  {following ? 'Following' : '+ Follow'}
                </Text>
              </TouchableOpacity>
            </View>
            <View style={[styles.responseRow, { borderTopColor: softBorder }]}>
              <Text style={[styles.responseLabel, { color: palette.textSecondary }]}>
                Response Rate:
              </Text>
              <Text style={[styles.responseVal, { color: palette.text }]}>
                {listing.verified ? '98%' : '91%'}
              </Text>
            </View>
          </View>

          {!isAirbnb && (
            <TouchableOpacity
              style={styles.reportBtn}
              disabled={flagged}
              onPress={handleFlag}
            >
              <Ionicons name="flag-outline" size={14} color={palette.textMuted} />
              <Text style={[styles.reportText, { color: palette.textMuted }]}>
                {flagged ? 'Listing reported' : 'Report suspicious listing'}
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Verification Breakdown Card */}
        <View
          style={[
            styles.verifyCard,
            {
              backgroundColor: isDark ? '#182235' : '#EFECE5',
              borderColor: softBorder,
            },
          ]}
        >
          <View style={styles.verifyHeader}>
            <Ionicons name="shield-checkmark-outline" size={20} color="#F97316" />
            <Text style={[styles.verifyTitle, { color: palette.text }]}>
              Verification Breakdown
            </Text>
          </View>

          <View style={styles.verifyGrid}>
            <View
              style={[
                styles.verifySubCard,
                { backgroundColor: cardSurface, borderColor: softBorder },
              ]}
            >
              <Ionicons name="checkmark-circle-outline" size={20} color="#059669" />
              <View style={{ flex: 1 }}>
                <Text style={[styles.verifySubTitle, { color: palette.text }]}>
                  Phone checked
                </Text>
                <Text style={[styles.verifySubMeta, { color: palette.textMuted }]}>
                  Verified +254 account
                </Text>
              </View>
            </View>

            <View
              style={[
                styles.verifySubCard,
                { backgroundColor: cardSurface, borderColor: softBorder },
              ]}
            >
              <Ionicons
                name={listing.verified ? 'checkmark-circle-outline' : 'time-outline'}
                size={20}
                color={listing.verified ? '#059669' : '#D97706'}
              />
              <View style={{ flex: 1 }}>
                <Text style={[styles.verifySubTitle, { color: palette.text }]}>
                  Identity checked
                </Text>
                <Text style={[styles.verifySubMeta, { color: palette.textMuted }]}>
                  {listing.verified ? 'ID reviewed' : 'Pending ID review'}
                </Text>
              </View>
            </View>

            <View
              style={[
                styles.verifySubCard,
                { backgroundColor: cardSurface, borderColor: softBorder },
              ]}
            >
              <Ionicons
                name={
                  listing.permissionAttested || listing.verificationClaims?.caretakerPermission
                    ? 'checkmark-circle-outline'
                    : 'time-outline'
                }
                size={20}
                color={
                  listing.permissionAttested || listing.verificationClaims?.caretakerPermission
                    ? '#059669'
                    : '#D97706'
                }
              />
              <View style={{ flex: 1 }}>
                <Text style={[styles.verifySubTitle, { color: palette.text }]}>
                  Caretaker permission
                </Text>
                <Text style={[styles.verifySubMeta, { color: palette.textMuted }]}>
                  {listing.permissionAttested || listing.verificationClaims?.caretakerPermission
                    ? 'Stored privately (phone never public)'
                    : 'Permission check pending'}
                </Text>
              </View>
            </View>

            <View
              style={[
                styles.verifySubCard,
                { backgroundColor: cardSurface, borderColor: softBorder },
              ]}
            >
              <Ionicons
                name={
                  listing.verificationClaims?.propertyVisited ?? listing.verified
                    ? 'checkmark-circle-outline'
                    : 'time-outline'
                }
                size={20}
                color={
                  listing.verificationClaims?.propertyVisited ?? listing.verified
                    ? '#059669'
                    : '#D97706'
                }
              />
              <View style={{ flex: 1 }}>
                <Text style={[styles.verifySubTitle, { color: palette.text }]}>
                  Property visited
                </Text>
                <Text style={[styles.verifySubMeta, { color: palette.textMuted }]}>
                  {listing.verificationClaims?.propertyVisited ?? listing.verified
                    ? 'On-site media recorded'
                    : 'Not yet visited on-site'}
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.disclaimerRow}>
            <Ionicons name="warning-outline" size={14} color="#D97706" />
            <Text style={[styles.disclaimerText, { color: palette.textSecondary }]}>
              Each check is shown separately. None guarantee tenancy, landlord conduct, or estate-agency licensing.
            </Text>
          </View>
        </View>

        {/* Similar homes in Nairobi */}
        {similarListings.length > 0 && (
          <View style={styles.similarSection}>
            <Text style={[styles.similarHeading, { color: palette.text }]}>
              Similar homes in Nairobi
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.similarRow}
            >
              {similarListings.map((sim) => {
                const simPhotos = getPhotosForListing(sim);
                const simPrice =
                  sim.kind === 'airbnb'
                    ? `${formatKES(sim.nightlyRate || 0)}/night`
                    : formatKES(sim.units[0]?.monthlyRent || 0);
                return (
                  <TouchableOpacity
                    key={sim.id}
                    activeOpacity={0.9}
                    style={[
                      styles.similarCard,
                      { backgroundColor: cardSurface, borderColor: softBorder },
                    ]}
                    onPress={() => {
                      fireTap();
                      setShowBookingInput(false);
                      onSelectListing(sim);
                      scrollRef.current?.scrollTo({ y: 0, animated: true });
                    }}
                  >
                    <Image
                      source={{ uri: simPhotos[0] }}
                      style={styles.similarImg}
                      contentFit="cover"
                    />
                    <View style={styles.similarBody}>
                      <Text
                        style={[styles.similarTitle, { color: palette.text }]}
                        numberOfLines={1}
                      >
                        {sim.buildingName} • {sim.broadArea}
                      </Text>
                      <Text style={styles.similarPrice}>{simPrice}</Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        )}
      </ScrollView>

      {/* Fullscreen Swipeable Image Lightbox (opens when tapping any photo inside Details) */}
      <Modal
        visible={lightboxVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setLightboxVisible(false)}
      >
        <View style={styles.lightboxBackdrop}>
          <SafeAreaView style={styles.lightboxSafe} edges={['top', 'bottom']}>
            <View style={styles.lightboxTop}>
              <Text style={styles.lightboxCounter}>
                {lightboxIdx + 1} / {photos.length}
              </Text>
              <TouchableOpacity
                style={styles.lightboxClose}
                onPress={() => setLightboxVisible(false)}
              >
                <Ionicons name="close" size={24} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            <ScrollView
              ref={lightboxRef}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={(e) => {
                const idx = Math.round(e.nativeEvent.contentOffset.x / SCREEN_WIDTH);
                setLightboxIdx(idx);
              }}
            >
              {photos.map((uri, i) => (
                <View
                  key={`lb-${listing.id}-${i}`}
                  style={styles.lightboxSlide}
                >
                  <Image
                    source={{ uri }}
                    style={{ width: SCREEN_WIDTH, height: SCREEN_HEIGHT * 0.72 }}
                    contentFit="contain"
                  />
                </View>
              ))}
            </ScrollView>
          </SafeAreaView>
        </View>
      </Modal>

      {/* Unlock Exact Pin — Chat-First & Payment Method Sheet (no silent wallet deduction) */}
      <Modal
        visible={unlockSheetVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setUnlockSheetVisible(false)}
      >
        <View style={styles.sheetBackdrop}>
          <View
            style={[
              styles.sheetCard,
              { backgroundColor: cardSurface, borderColor: softBorder },
            ]}
          >
            <View style={styles.sheetHeader}>
              <Text style={[styles.sheetTitle, { color: palette.text }]}>
                Unlock Exact Pin • {formatKES(listing.unlockFee)}
              </Text>
              <TouchableOpacity onPress={() => setUnlockSheetVisible(false)}>
                <Ionicons name="close" size={22} color={palette.textSecondary} />
              </TouchableOpacity>
            </View>
            <Text style={[styles.sheetSub, { color: palette.textSecondary }]}>
              We never deduct without your confirmation. Chat with {listing.ownerName} first to confirm the room is still vacant, or choose how to pay below.
            </Text>

            <TouchableOpacity
              style={[styles.primaryCta, { backgroundColor: '#132A1F', marginBottom: Spacing.sm }]}
              onPress={handleConfirmPinInChat}
              activeOpacity={0.86}
            >
              <Ionicons name="chatbubbles-outline" size={18} color="#FFFFFF" />
              <Text style={styles.primaryCtaText}>Confirm in Chat First (Recommended)</Text>
            </TouchableOpacity>

            <View
              style={{
                borderWidth: 1,
                borderColor: softBorder,
                borderRadius: Radii.md,
                padding: Spacing.md,
                backgroundColor: palette.bg,
                gap: 8,
                marginBottom: Spacing.sm,
              }}
            >
              <Text style={{ fontSize: 12, fontWeight: '800', color: palette.textMuted }}>
                OR PAY NOW
              </Text>
              <TouchableOpacity
                style={[styles.secondaryBtn, { backgroundColor: palette.accentSoft, borderColor: palette.accent + '55', marginTop: 0 }]}
                onPress={handlePayUnlockWallet}
                activeOpacity={0.85}
              >
                <Ionicons name="wallet-outline" size={16} color={palette.accent} />
                <Text style={[styles.secondaryBtnText, { color: palette.accent }]}>
                  Pay with Nexa Wallet ({formatKES(walletBalance)})
                </Text>
              </TouchableOpacity>

              <Text style={{ fontSize: 11.5, fontWeight: '700', color: palette.textSecondary, marginTop: 4 }}>
                M-Pesa STK Push (+254)
              </Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TextInput
                  style={[
                    styles.reportNoteInput,
                    { flex: 1, marginBottom: 0, color: palette.text, borderColor: softBorder, backgroundColor: cardSurface },
                  ]}
                  value={mpesaPhone}
                  onChangeText={setMpesaPhone}
                  keyboardType="phone-pad"
                  placeholder="712 345 678"
                  placeholderTextColor={palette.textMuted}
                />
                <TouchableOpacity
                  style={{
                    backgroundColor: '#059669',
                    borderRadius: Radii.md,
                    paddingHorizontal: 14,
                    justifyContent: 'center',
                  }}
                  onPress={handlePayUnlockMpesa}
                >
                  <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 12.5 }}>
                    Pay STK
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            <Text style={{ fontSize: 11, color: palette.textMuted, lineHeight: 15 }}>
              Any unlock fee paid is credited toward a viewing fee on this listing (no double charge). Disliking a room after reaching the correct pin is not eligible for a wrong-pin refund.
            </Text>
          </View>
        </View>
      </Modal>

      {/* Report Suspicious Listing Modal */}
      <Modal
        visible={reportVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setReportVisible(false)}
      >
        <View style={styles.sheetBackdrop}>
          <View
            style={[
              styles.sheetCard,
              { backgroundColor: cardSurface, borderColor: softBorder },
            ]}
          >
            <View style={styles.sheetHeader}>
              <Text style={[styles.sheetTitle, { color: palette.text }]}>
                Report Listing
              </Text>
              <TouchableOpacity onPress={() => setReportVisible(false)}>
                <Ionicons name="close" size={22} color={palette.textSecondary} />
              </TouchableOpacity>
            </View>
            <Text style={[styles.sheetSub, { color: palette.textSecondary }]}>
              Select what seems wrong with {listing.buildingName}. Note: finding the building and deciding you do not like the room is not eligible for a wrong-pin refund — only inaccurate pins or unavailable units qualify after review.
            </Text>

            <View style={styles.reasonChipsWrap}>
              {REPORT_REASONS.map((reason) => {
                const selected = reportReason === reason;
                return (
                  <TouchableOpacity
                    key={reason}
                    activeOpacity={0.85}
                    onPress={() => {
                      fireTap();
                      setReportReason(reason);
                    }}
                    style={[
                      styles.reasonChip,
                      {
                        backgroundColor: selected ? '#FEE2E2' : palette.bg,
                        borderColor: selected ? '#DC2626' : softBorder,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.reasonChipText,
                        { color: selected ? '#DC2626' : palette.text },
                      ]}
                    >
                      {reason}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={[styles.inputLabel, { color: palette.text, marginTop: Spacing.md }]}>
              Optional note
            </Text>
            <TextInput
              style={[
                styles.reportNoteInput,
                {
                  color: palette.text,
                  backgroundColor: palette.bg,
                  borderColor: softBorder,
                },
              ]}
              value={reportNote}
              onChangeText={setReportNote}
              placeholder="Add any extra details (optional)"
              placeholderTextColor={palette.textMuted}
              multiline
              numberOfLines={3}
            />

            <View style={styles.sheetActions}>
              <TouchableOpacity
                style={[styles.sheetCancelBtn, { borderColor: softBorder }]}
                onPress={() => setReportVisible(false)}
              >
                <Text style={[styles.sheetCancelText, { color: palette.textSecondary }]}>
                  Cancel
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.sheetSubmitBtn,
                  { backgroundColor: reportReason ? '#DC2626' : '#94A3B8' },
                ]}
                onPress={submitReport}
              >
                <Text style={styles.sheetSubmitText}>Submit Report</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Poster Profile Modal */}
      <Modal
        visible={profileVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setProfileVisible(false)}
      >
        <View style={styles.sheetBackdrop}>
          <View
            style={[
              styles.sheetCard,
              styles.profileSheetCard,
              { backgroundColor: cardSurface, borderColor: softBorder },
            ]}
          >
            <View style={styles.sheetHeader}>
              <Text style={[styles.sheetTitle, { color: palette.text }]}>
                {roleLabel} Profile
              </Text>
              <TouchableOpacity onPress={() => setProfileVisible(false)}>
                <Ionicons name="close" size={22} color={palette.textSecondary} />
              </TouchableOpacity>
            </View>

            <View style={styles.profileTopRow}>
              <View style={styles.profileAvatarLg}>
                <Text style={styles.profileAvatarLetter}>
                  {listing.ownerName.charAt(0).toUpperCase()}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Text style={[styles.profileName, { color: palette.text }]}>
                    {listing.ownerName}
                  </Text>
                  {listing.verified && (
                    <Ionicons name="shield-checkmark" size={16} color="#059669" />
                  )}
                </View>
                <Text style={[styles.posterMeta, { color: palette.textSecondary }]}>
                  {roleLabel} • {listing.ownerHandle}
                </Text>
                <Text style={[styles.profileStatsText, { color: palette.textMuted }]}>
                  {ownerListings.length} active {ownerListings.length === 1 ? 'listing' : 'listings'} • Response Rate {listing.verified ? '98%' : '91%'}
                </Text>
              </View>
            </View>

            <TouchableOpacity
              style={[
                styles.profileFollowBtn,
                {
                  backgroundColor: following ? '#ECFDF5' : palette.accent,
                  borderColor: following ? '#059669' : palette.accent,
                },
              ]}
              onPress={() => {
                fireTap();
                toggleFollow(listing.ownerId);
              }}
            >
              <Ionicons
                name={following ? 'checkmark' : 'person-add-outline'}
                size={16}
                color={following ? '#059669' : '#FFFFFF'}
              />
              <Text
                style={[
                  styles.profileFollowText,
                  { color: following ? '#059669' : '#FFFFFF' },
                ]}
              >
                {following ? 'Following' : `Follow ${listing.ownerName}`}
              </Text>
            </TouchableOpacity>

            <Text style={[styles.sectionHeading, { color: palette.text, marginTop: Spacing.md }]}>
              Active Listings ({ownerListings.length})
            </Text>
            <ScrollView
              style={styles.ownerListingsScroll}
              showsVerticalScrollIndicator={false}
            >
              {ownerListings.map((item) => {
                const itemPhotos = getPhotosForListing(item);
                const itemPrice =
                  item.kind === 'airbnb'
                    ? `${formatKES(item.nightlyRate || 0)}/nt`
                    : `${formatKES(item.units[0]?.monthlyRent || 0)}/mo`;
                return (
                  <TouchableOpacity
                    key={item.id}
                    activeOpacity={0.88}
                    style={[
                      styles.ownerListingRow,
                      { backgroundColor: palette.bg, borderColor: softBorder },
                    ]}
                    onPress={() => {
                      fireTap();
                      setProfileVisible(false);
                      setShowBookingInput(false);
                      onSelectListing(item);
                      scrollRef.current?.scrollTo({ y: 0, animated: true });
                    }}
                  >
                    <Image
                      source={{ uri: itemPhotos[0] }}
                      style={styles.ownerListingThumb}
                      contentFit="cover"
                    />
                    <View style={{ flex: 1 }}>
                      <Text
                        style={[styles.ownerListingTitle, { color: palette.text }]}
                        numberOfLines={1}
                      >
                        {item.buildingName}
                      </Text>
                      <Text
                        style={[styles.posterMeta, { color: palette.textSecondary }]}
                        numberOfLines={1}
                      >
                        {item.broadArea} • {item.units[0]?.type || 'Stay'}
                      </Text>
                      <Text style={styles.similarPrice}>{itemPrice}</Text>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>
      </SafeAreaView>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  lightboxBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.96)',
  },
  lightboxSafe: {
    flex: 1,
    justifyContent: 'space-between',
  },
  lightboxTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  lightboxCounter: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  lightboxClose: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  lightboxSlide: {
    width: SCREEN_WIDTH,
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: 10,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 6,
  },
  backText: { fontSize: 14, fontWeight: '700' },
  topIcons: { flexDirection: 'row', gap: 8 },
  roundIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: 40,
    gap: Spacing.lg,
  },
  galleryBox: {
    width: GALLERY_WIDTH,
    height: 270,
    borderRadius: Radii.xl,
    overflow: 'hidden',
    position: 'relative',
  },
  arrowBtn: {
    position: 'absolute',
    top: '50%',
    marginTop: -17,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.9)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowLeft: { left: 12 },
  arrowRight: { right: 12 },
  counterPill: {
    position: 'absolute',
    right: 12,
    bottom: 12,
    backgroundColor: 'rgba(17,24,39,0.72)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radii.pill,
  },
  counterText: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '800' },
  card: {
    borderRadius: Radii.xl,
    borderWidth: 1,
    padding: Spacing.lg,
  },
  metaTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 8,
  },
  typeBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radii.pill,
  },
  typeBadgeText: { fontSize: 11.5, fontWeight: '800' },
  updatedText: { fontSize: 12, fontWeight: '600' },
  title: { fontSize: 22, fontWeight: '900', marginBottom: 4 },
  locationRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: Spacing.md },
  locationText: { fontSize: 13.5, flex: 1 },
  statsBar: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderBottomWidth: 1,
    paddingVertical: 14,
    marginBottom: Spacing.lg,
  },
  statCol: { flex: 1, alignItems: 'center' },
  statDivider: { borderLeftWidth: 1, borderRightWidth: 1 },
  statLabel: { fontSize: 10.5, fontWeight: '800', letterSpacing: 0.6, marginBottom: 4 },
  statValue: { fontSize: 14.5, fontWeight: '900' },
  sectionHeading: { fontSize: 15, fontWeight: '800', marginBottom: 6 },
  bodyText: { fontSize: 13.5, lineHeight: 20 },
  unitsList: { gap: 8 },
  unitRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: Radii.md,
    borderWidth: 1,
  },
  unitType: { fontSize: 13, fontWeight: '700' },
  unitPrice: { fontSize: 13, fontWeight: '900' },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  amenityChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  amenityText: { fontSize: 12, fontWeight: '600' },
  priceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: Spacing.md,
  },
  priceLabel: { fontSize: 10.5, fontWeight: '800', letterSpacing: 0.6, marginBottom: 2 },
  priceLine: { flexDirection: 'row', alignItems: 'baseline' },
  priceBig: { fontSize: 23, fontWeight: '900' },
  priceUnit: { fontSize: 13, fontWeight: '600' },
  statusPill: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: Radii.pill },
  statusPillText: { fontSize: 11, fontWeight: '800' },
  inputLabel: { fontSize: 12, fontWeight: '700', marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderRadius: Radii.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  escrowTiny: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#059669',
    marginTop: 6,
  },
  primaryCta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: Radii.md,
    marginBottom: 10,
  },
  primaryCtaText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: Radii.md,
    borderWidth: 1,
    marginBottom: 10,
  },
  secondaryBtnText: { fontSize: 13.5, fontWeight: '800' },
  unlockedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: Radii.md,
    marginBottom: 10,
  },
  unlockedText: { flex: 1, fontSize: 12.5, fontWeight: '700', color: '#065F46' },
  postedByCard: {
    borderRadius: Radii.md,
    borderWidth: 1,
    padding: 12,
    marginTop: 4,
  },
  postedByLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.7,
    marginBottom: 8,
  },
  posterRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatarCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#132A1F',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarLetter: { color: '#FFFFFF', fontSize: 15, fontWeight: '900' },
  posterName: { fontSize: 14, fontWeight: '800' },
  posterMeta: { fontSize: 12 },
  responseRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    marginTop: 10,
    paddingTop: 8,
  },
  responseLabel: { fontSize: 12 },
  responseVal: { fontSize: 12, fontWeight: '900' },
  reportBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingTop: 14,
  },
  reportText: { fontSize: 12, fontWeight: '600' },
  verifyCard: {
    borderRadius: Radii.xl,
    borderWidth: 1,
    padding: Spacing.lg,
    gap: 12,
  },
  verifyHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  verifyTitle: { fontSize: 15.5, fontWeight: '900' },
  verifyGrid: { gap: 10 },
  verifySubCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: Radii.md,
    borderWidth: 1,
  },
  verifySubTitle: { fontSize: 13.5, fontWeight: '800' },
  verifySubMeta: { fontSize: 11.5 },
  disclaimerRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  disclaimerText: { flex: 1, fontSize: 11.5, lineHeight: 16 },
  similarSection: { marginTop: 4 },
  similarHeading: { fontSize: 17, fontWeight: '900', marginBottom: 12 },
  similarRow: { gap: 12, paddingRight: 8 },
  similarCard: {
    width: 220,
    borderRadius: Radii.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  similarImg: { width: 220, height: 130 },
  similarBody: { padding: 12 },
  similarTitle: { fontSize: 13.5, fontWeight: '800', marginBottom: 4 },
  similarPrice: { fontSize: 13, fontWeight: '900', color: '#EA580C' },
  posterTapArea: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  sheetBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  sheetCard: {
    borderTopLeftRadius: Radii.xl,
    borderTopRightRadius: Radii.xl,
    borderWidth: 1,
    padding: Spacing.lg,
    paddingBottom: 28,
  },
  profileSheetCard: {
    maxHeight: SCREEN_HEIGHT * 0.8,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  sheetTitle: { fontSize: 18, fontWeight: '900' },
  sheetSub: { fontSize: 13, marginBottom: Spacing.md },
  reasonChipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  reasonChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  reasonChipText: { fontSize: 12.5, fontWeight: '700' },
  reportNoteInput: {
    borderWidth: 1,
    borderRadius: Radii.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    minHeight: 72,
    textAlignVertical: 'top',
  },
  sheetActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: Spacing.lg,
  },
  sheetCancelBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: Radii.md,
    borderWidth: 1,
    alignItems: 'center',
  },
  sheetCancelText: { fontSize: 14, fontWeight: '700' },
  sheetSubmitBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: Radii.md,
    alignItems: 'center',
  },
  sheetSubmitText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  profileTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: Spacing.sm,
    marginBottom: Spacing.md,
  },
  profileAvatarLg: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#132A1F',
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileAvatarLetter: { color: '#FFFFFF', fontSize: 22, fontWeight: '900' },
  profileName: { fontSize: 17, fontWeight: '900' },
  profileStatsText: { fontSize: 12, marginTop: 2 },
  profileFollowBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: Radii.md,
    borderWidth: 1,
  },
  profileFollowText: { fontSize: 13.5, fontWeight: '800' },
  ownerListingsScroll: { maxHeight: 280 },
  ownerListingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 8,
    borderRadius: Radii.md,
    borderWidth: 1,
    marginBottom: 8,
  },
  ownerListingThumb: { width: 58, height: 58, borderRadius: Radii.sm },
  ownerListingTitle: { fontSize: 13.5, fontWeight: '800' },
});
