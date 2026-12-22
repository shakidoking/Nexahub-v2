import React, { useMemo, useState } from 'react';
import {
  Alert,
  Dimensions,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Badge } from '../components/Badge';
import { AppHeader } from '../components/AppHeader';
import { useNexa } from '../store/NexaStore';
import { formatKES, Radii, Spacing } from '../theme';
import { HomeListing, HomeTopTab, LandmarkCategory } from '../types';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const SLIDE_WIDTH = SCREEN_WIDTH - Spacing.lg * 2 - 2;

const TOP_TABS: { key: HomeTopTab; label: string }[] = [
  { key: 'for_you', label: 'For You' },
  { key: 'airbnbs', label: 'Airbnbs' },
  { key: 'following', label: 'Following' },
  { key: 'community', label: 'Community' },
];

const LANDMARK_FILTERS: ('All' | LandmarkCategory)[] = [
  'All',
  'School',
  'Hospital',
  'Stage',
  'Shopping',
];

const buildSlides = (item: HomeListing) => [
  {
    key: 'video',
    label: `Walkthrough Video • ${item.buildingName}`,
    sub: 'Tap to preview reel',
    bg: item.imageUrl,
    icon: 'play-circle' as const,
    isVideo: true,
  },
  {
    key: 'living',
    label: 'Living Area & Natural Light',
    sub: item.broadArea,
    bg: '#1E293B',
    icon: 'home-outline' as const,
    isVideo: false,
  },
  {
    key: 'kitchen',
    label: 'Kitchen & Finishes',
    sub: item.amenities.slice(0, 2).join(' • '),
    bg: '#273449',
    icon: 'grid-outline' as const,
    isVideo: false,
  },
];

export const HomeScreen: React.FC<{ onOpenThread: (threadId: string) => void }> = ({
  onOpenThread,
}) => {
  const {
    palette,
    listings,
    communities,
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
    createBooking,
    joinCommunity,
    openOrFindThread,
  } = useNexa();

  const [topTab, setTopTab] = useState<HomeTopTab>('for_you');
  const [searchQuery, setSearchQuery] = useState('');
  const [landmarkFilter, setLandmarkFilter] = useState<'All' | LandmarkCategory>('All');
  const [selectedListing, setSelectedListing] = useState<HomeListing | null>(null);
  const [bookingDate, setBookingDate] = useState('Sat, Dec 20 • 11:00 AM');
  const [activeSlides, setActiveSlides] = useState<Record<string, number>>({});

  const visibleListings = useMemo(() => {
    let base = listings.filter((l) => l.availability !== 'paused');
    if (topTab === 'airbnbs') base = base.filter((l) => l.kind === 'airbnb');
    else if (topTab === 'following')
      base = base.filter((l) => followingIds.includes(l.ownerId));

    if (landmarkFilter !== 'All') {
      base = base.filter((l) =>
        l.landmarks.some((lm) => lm.category === landmarkFilter)
      );
    }
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      base = base.filter(
        (l) =>
          l.broadArea.toLowerCase().includes(q) ||
          l.buildingName.toLowerCase().includes(q) ||
          l.landmarks.some((lm) => lm.name.toLowerCase().includes(q)) ||
          l.units.some((u) => u.type.toLowerCase().includes(q))
      );
    }
    return base;
  }, [listings, topTab, followingIds, landmarkFilter, searchQuery]);

  const handleUnlock = (item: HomeListing) => {
    const res = unlockLocation(item.id);
    Alert.alert(res.ok ? 'Location Unlocked' : 'Notice', res.message);
  };

  const handleBook = (item: HomeListing) => {
    const res = createBooking(item.id, bookingDate);
    if (!res.ok) {
      Alert.alert('Booking Failed', res.message);
      return;
    }
    Alert.alert(
      item.kind === 'airbnb' ? 'Airbnb Reserved' : 'Viewing Booked',
      `100% held in Trusted Fund.\n\nYour Check-In PIN: ${res.booking?.checkInPin}\n\nShare ONLY when you meet ${item.ownerName} in person.`
    );
  };

  const handleFlag = (item: HomeListing) => {
    const res = flagListing(item.id);
    if (res.paused) {
      Alert.alert(
        'Listing Paused',
        res.refunded > 0
          ? `2 flags reached. Listing paused and ${formatKES(res.refunded)} (50%) refunded.`
          : '2 flags reached. Listing paused for review.'
      );
      setSelectedListing(null);
    } else {
      Alert.alert(
        'Report Recorded',
        'Flagged (1/2). A second flag pauses this listing and refunds 50%.'
      );
    }
  };

  const handleChat = (item: HomeListing) => {
    const id = openOrFindThread({
      channel: 'home',
      title: `${item.buildingName} • ${item.broadArea}`,
      subtitle:
        item.kind === 'airbnb'
          ? 'Direct Airbnb Host chat'
          : 'Check-In PIN protected viewing',
      counterpartName: item.ownerName,
      counterpartRole: item.postedByRole,
      verified: item.verified,
    });
    setSelectedListing(null);
    onOpenThread(id);
  };

  return (
    <View style={[styles.container, { backgroundColor: palette.bg }]}>
      {/* Floating iPhone-Style Header with Nexa Hub logo floating top-right */}
      <View style={styles.floatingHeaderWrap}>
        <AppHeader title="Discover Homes" eyebrow="NAIROBI METROPOLITAN" />

        {/* Floating iPhone-Style Top Tabs Pill */}
        <View
          style={[
            styles.floatingTabsPill,
            { backgroundColor: palette.navBg, borderColor: palette.navBorder },
          ]}
        >
          {TOP_TABS.map((t) => {
            const active = topTab === t.key;
            return (
              <TouchableOpacity
                key={t.key}
                style={[
                  styles.topTab,
                  active && { backgroundColor: palette.primary },
                ]}
                onPress={() => setTopTab(t.key)}
              >
                <Text
                  style={[
                    styles.topTabText,
                    { color: active ? palette.primaryFg : palette.textSecondary },
                  ]}
                >
                  {t.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {topTab !== 'community' && (
          <>
            <View
              style={[
                styles.searchBar,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}
            >
              <Ionicons name="search" size={16} color={palette.textMuted} />
              <TextInput
                style={[styles.searchInput, { color: palette.text }]}
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Search Githurai 44, Michuki School, Bedsitter..."
                placeholderTextColor={palette.textMuted}
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity onPress={() => setSearchQuery('')}>
                  <Ionicons name="close-circle" size={16} color={palette.textMuted} />
                </TouchableOpacity>
              )}
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterRow}
            >
              {LANDMARK_FILTERS.map((cat) => {
                const active = landmarkFilter === cat;
                return (
                  <TouchableOpacity
                    key={cat}
                    style={[
                      styles.filterPill,
                      {
                        backgroundColor: active ? palette.accent : palette.surface,
                        borderColor: active ? palette.accent : palette.border,
                      },
                    ]}
                    onPress={() => setLandmarkFilter(cat)}
                  >
                    <Text
                      style={[
                        styles.filterPillText,
                        { color: active ? '#FFFFFF' : palette.textSecondary },
                      ]}
                    >
                      {cat === 'All' ? 'All Landmarks' : `Near ${cat}`}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </>
        )}
      </View>

      {/* Content */}
      {topTab === 'community' ? (
        <ScrollView contentContainerStyle={styles.communityScroll}>
          <Text style={[styles.commHeading, { color: palette.text }]}>
            Paid Scout Communities
          </Text>
          <Text style={[styles.commSub, { color: palette.textSecondary }]}>
            Scouts reaching 100 listings can open an area community. One monthly pass unlocks all locations inside that area.
          </Text>

          {communities.map((c) => {
            const joined = joinedCommunityIds.includes(c.id);
            return (
              <View
                key={c.id}
                style={[
                  styles.commCard,
                  { backgroundColor: palette.surface, borderColor: palette.border },
                ]}
              >
                <View style={styles.commTop}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.commName, { color: palette.text }]}>
                      {c.name}
                    </Text>
                    <Text style={[styles.commMeta, { color: palette.textMuted }]}>
                      Led by {c.scoutName} • {c.listingsCount} listings • {c.members} members
                    </Text>
                  </View>
                  <Badge label={`${formatKES(c.monthlyFee)}/mo`} tone="amber" icon="star" />
                </View>
                <Text style={[styles.commPerk, { color: palette.textSecondary }]}>
                  {c.perkSummary}
                </Text>
                <TouchableOpacity
                  style={[
                    styles.commBtn,
                    { backgroundColor: joined ? palette.emeraldSoft : palette.primary },
                  ]}
                  onPress={() => {
                    const res = joinCommunity(c.id);
                    Alert.alert(res.ok ? 'Community Access' : 'Notice', res.message);
                  }}
                >
                  <Ionicons
                    name={joined ? 'checkmark-circle' : 'lock-open-outline'}
                    size={16}
                    color={joined ? palette.emeraldText : palette.primaryFg}
                  />
                  <Text
                    style={[
                      styles.commBtnText,
                      { color: joined ? palette.emeraldText : palette.primaryFg },
                    ]}
                  >
                    {joined ? 'Joined • Locations Unlocked' : 'Join Community'}
                  </Text>
                </TouchableOpacity>
              </View>
            );
          })}
        </ScrollView>
      ) : (
        <ScrollView contentContainerStyle={styles.feedScroll}>
          {visibleListings.length === 0 ? (
            <View style={styles.emptyBox}>
              <Ionicons name="compass-outline" size={38} color={palette.textMuted} />
              <Text style={[styles.emptyTitle, { color: palette.text }]}>
                No matching homes
              </Text>
              <Text style={[styles.emptySub, { color: palette.textSecondary }]}>
                Clear a landmark filter or follow more Scouts on For You.
              </Text>
            </View>
          ) : (
            visibleListings.map((item) => {
              const starred = starredIds.includes(item.id);
              const saved = savedIds.includes(item.id);
              const unlocked = unlockedIds.includes(item.id);
              const isAirbnb = item.kind === 'airbnb';
              const isLandlord = item.postedByRole === 'host';
              const rentHidden =
                !isAirbnb && item.rentVisibility === 'location_and_rent' && !unlocked;
              const slides = buildSlides(item);
              const currentSlide = activeSlides[item.id] ?? 0;

              return (
                <TouchableOpacity
                  key={item.id}
                  activeOpacity={0.94}
                  onPress={() => setSelectedListing(item)}
                  style={[
                    styles.listingCard,
                    { backgroundColor: palette.surface, borderColor: palette.border },
                  ]}
                >
                  {/* Sliding Photos / Video Carousel */}
                  <View style={styles.carouselWrap}>
                    <ScrollView
                      horizontal
                      pagingEnabled
                      showsHorizontalScrollIndicator={false}
                      onMomentumScrollEnd={(e) => {
                        const idx = Math.round(
                          e.nativeEvent.contentOffset.x / SLIDE_WIDTH
                        );
                        setActiveSlides((prev) => ({ ...prev, [item.id]: idx }));
                      }}
                    >
                      {slides.map((sl) => (
                        <View
                          key={sl.key}
                          style={[
                            styles.mediaSlide,
                            { width: SLIDE_WIDTH, backgroundColor: sl.bg },
                          ]}
                        >
                          <View style={styles.mediaTopRow}>
                            <View style={styles.badgeWrap}>
                              {item.verified ? (
                                <Badge
                                  label="Verified"
                                  tone="emerald"
                                  icon="shield-checkmark"
                                  small
                                />
                              ) : (
                                <Badge label="Unverified" tone="muted" small />
                              )}
                              {isAirbnb && (
                                <Badge label="Airbnb" tone="amber" small />
                              )}
                              {isLandlord && (
                                <Badge label="Landlord" tone="emerald" small />
                              )}
                            </View>

                            <View style={styles.mediaActions}>
                              <TouchableOpacity
                                style={styles.iconPill}
                                onPress={() => toggleStar(item.id)}
                              >
                                <Ionicons
                                  name={starred ? 'star' : 'star-outline'}
                                  size={16}
                                  color={starred ? '#FBBF24' : '#FFFFFF'}
                                />
                                <Text style={styles.starCount}>{item.stars}</Text>
                              </TouchableOpacity>
                              <TouchableOpacity
                                style={styles.iconCircle}
                                onPress={() => toggleSave(item.id)}
                              >
                                <Ionicons
                                  name={saved ? 'bookmark' : 'bookmark-outline'}
                                  size={16}
                                  color={saved ? '#F97316' : '#FFFFFF'}
                                />
                              </TouchableOpacity>
                            </View>
                          </View>

                          <View style={styles.mediaCenter}>
                            <Ionicons
                              name={sl.icon}
                              size={sl.isVideo ? 48 : 38}
                              color="rgba(255,255,255,0.88)"
                            />
                            <Text style={styles.slideLabel}>{sl.label}</Text>
                            <Text style={styles.slideSub}>{sl.sub}</Text>
                          </View>

                          <View style={styles.slideDotsRow}>
                            {slides.map((_, i) => (
                              <View
                                key={i}
                                style={[
                                  styles.slideDot,
                                  i === currentSlide && styles.slideDotActive,
                                ]}
                              />
                            ))}
                          </View>
                        </View>
                      ))}
                    </ScrollView>
                  </View>

                  {/* Clean Scannable Card Summary (Unlock/Booking moved inside tap-to-open!) */}
                  <View style={styles.cardBody}>
                    <View style={styles.titleLine}>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.buildingTitle, { color: palette.text }]}>
                          {item.buildingName}
                        </Text>
                        <Text style={[styles.areaText, { color: palette.textSecondary }]}>
                          {item.broadArea} • {item.ownerName}
                        </Text>
                      </View>
                      <Badge
                        label={item.availability === 'available' ? 'Available' : 'Taken'}
                        tone={item.availability === 'available' ? 'emerald' : 'danger'}
                        small
                      />
                    </View>

                    <Text
                      style={[styles.caption, { color: palette.textSecondary }]}
                      numberOfLines={2}
                    >
                      {item.caption}
                    </Text>

                    <View style={styles.rentSummaryRow}>
                      {isAirbnb ? (
                        <Text style={[styles.rentHighlight, { color: palette.accent }]}>
                          {formatKES(item.nightlyRate || 0)} / night
                        </Text>
                      ) : rentHidden ? (
                        <View style={styles.lockedRow}>
                          <Ionicons name="lock-closed" size={14} color={palette.accent} />
                          <Text style={[styles.rentHighlight, { color: palette.accent }]}>
                            Tap to unlock rent & exact pin
                          </Text>
                        </View>
                      ) : (
                        <Text style={[styles.rentHighlight, { color: palette.text }]}>
                          From {formatKES(item.units[0]?.monthlyRent || 0)}/mo
                        </Text>
                      )}
                      <View style={styles.tapHint}>
                        <Text style={[styles.tapHintText, { color: palette.accent }]}>
                          Details
                        </Text>
                        <Ionicons name="chevron-forward" size={14} color={palette.accent} />
                      </View>
                    </View>

                    <View style={styles.chipsWrap}>
                      {item.landmarks.slice(0, 2).map((lm, i) => (
                        <Badge
                          key={i}
                          label={`${lm.category}: ${lm.name}`}
                          tone="muted"
                          icon="location-outline"
                          small
                        />
                      ))}
                      {item.amenities.slice(0, 2).map((am) => (
                        <Badge key={am} label={am} tone="muted" small />
                      ))}
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })
          )}
        </ScrollView>
      )}

      {/* Full Listing Detail Modal — ALL Unlock, Viewing Fee, Chat & Report actions live here */}
      <Modal
        visible={!!selectedListing}
        animationType="slide"
        transparent
        onRequestClose={() => setSelectedListing(null)}
      >
        <View style={[styles.modalBackdrop, { backgroundColor: palette.overlay }]}>
          <View style={[styles.modalSheet, { backgroundColor: palette.bg }]}>
            {selectedListing && (() => {
              const unlocked = unlockedIds.includes(selectedListing.id);
              const following = followingIds.includes(selectedListing.ownerId);
              const isAirbnb = selectedListing.kind === 'airbnb';
              const isLandlord = selectedListing.postedByRole === 'host';
              const rentHidden =
                !isAirbnb &&
                selectedListing.rentVisibility === 'location_and_rent' &&
                !unlocked;

              return (
                <ScrollView showsVerticalScrollIndicator={false}>
                  <View style={styles.modalHeader}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.modalTitle, { color: palette.text }]}>
                        {selectedListing.buildingName}
                      </Text>
                      <Text style={[styles.modalSub, { color: palette.textSecondary }]}>
                        {selectedListing.broadArea} • Plot {selectedListing.plotNumber}
                      </Text>
                    </View>
                    <TouchableOpacity onPress={() => setSelectedListing(null)}>
                      <Ionicons name="close-circle" size={28} color={palette.textMuted} />
                    </TouchableOpacity>
                  </View>

                  <View
                    style={[
                      styles.detailCard,
                      { backgroundColor: palette.surface, borderColor: palette.border },
                    ]}
                  >
                    <View style={styles.ownerRow}>
                      <Text style={[styles.ownerName, { color: palette.text }]}>
                        {selectedListing.ownerName}{' '}
                        <Text style={{ color: palette.textMuted, fontWeight: '500' }}>
                          {selectedListing.ownerHandle}
                        </Text>
                      </Text>
                      <TouchableOpacity
                        onPress={() => toggleFollow(selectedListing.ownerId)}
                      >
                        <Text
                          style={{
                            color: following ? palette.emerald : palette.accent,
                            fontWeight: '800',
                            fontSize: 12,
                          }}
                        >
                          {following ? 'Following' : '+ Follow'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                    <Text style={[styles.caption, { color: palette.textSecondary }]}>
                      {selectedListing.caption}
                    </Text>
                  </View>

                  {/* Units / Rent */}
                  <View
                    style={[
                      styles.detailCard,
                      { backgroundColor: palette.surface, borderColor: palette.border },
                    ]}
                  >
                    <Text style={[styles.modalLabel, { color: palette.text }]}>
                      {isAirbnb ? 'Stay Rates' : 'Units, Rent & Deposit'}
                    </Text>
                    {isAirbnb ? (
                      <Text style={[styles.unitLine, { color: palette.text }]}>
                        {formatKES(selectedListing.nightlyRate || 0)}/night • Cleaning{' '}
                        {formatKES(selectedListing.cleaningFee || 0)} • Max{' '}
                        {selectedListing.maxGuests} guests
                      </Text>
                    ) : rentHidden ? (
                      <Text style={{ color: palette.accent, fontWeight: '700', fontSize: 13 }}>
                        Unlock below ({formatKES(selectedListing.unlockFee)}) to reveal rent, deposit & exact location.
                      </Text>
                    ) : (
                      selectedListing.units.map((u) => (
                        <Text
                          key={u.type}
                          style={[styles.unitLine, { color: palette.text }]}
                        >
                          {u.type}: {formatKES(u.monthlyRent)}/mo (Deposit:{' '}
                          {formatKES(u.deposit)})
                        </Text>
                      ))
                    )}
                  </View>

                  {/* Landmarks & Amenities */}
                  <View
                    style={[
                      styles.detailCard,
                      { backgroundColor: palette.surface, borderColor: palette.border },
                    ]}
                  >
                    <Text style={[styles.modalLabel, { color: palette.text }]}>
                      Nearby Landmarks & Amenities
                    </Text>
                    <View style={styles.chipsWrap}>
                      {selectedListing.landmarks.map((lm, i) => (
                        <Badge
                          key={i}
                          label={`${lm.category}: ${lm.name}`}
                          tone="amber"
                          icon="location-outline"
                        />
                      ))}
                      {selectedListing.amenities.map((am) => (
                        <Badge key={am} label={am} tone="muted" />
                      ))}
                    </View>
                  </View>

                  {/* Unlock Location Action */}
                  {!isAirbnb && (
                    <View
                      style={[
                        styles.detailCard,
                        { backgroundColor: palette.surface, borderColor: palette.border },
                      ]}
                    >
                      <Text style={[styles.modalLabel, { color: palette.text }]}>
                        Exact Location Pin
                      </Text>
                      {unlocked ? (
                        <View
                          style={[
                            styles.revealedPin,
                            { backgroundColor: palette.emeraldSoft },
                          ]}
                        >
                          <Ionicons
                            name="navigate-circle"
                            size={18}
                            color={palette.emerald}
                          />
                          <Text style={{ color: palette.emeraldText, flex: 1, fontSize: 13 }}>
                            {selectedListing.exactAddress} ({selectedListing.gpsLabel})
                          </Text>
                        </View>
                      ) : (
                        <TouchableOpacity
                          style={[styles.primaryBtn, { backgroundColor: palette.accent }]}
                          onPress={() => handleUnlock(selectedListing)}
                        >
                          <Ionicons name="lock-open-outline" size={17} color="#FFFFFF" />
                          <Text style={styles.primaryBtnText}>
                            {selectedListing.unlockFee === 0
                              ? 'Reveal Free Landlord GPS Pin'
                              : `Unlock Location • ${formatKES(selectedListing.unlockFee)}`}
                          </Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  )}

                  {/* Book Viewing / Airbnb Booking */}
                  {!isLandlord && (
                    <View
                      style={[
                        styles.detailCard,
                        { backgroundColor: palette.surface, borderColor: palette.border },
                      ]}
                    >
                      <Text style={[styles.modalLabel, { color: palette.text }]}>
                        {isAirbnb
                          ? 'Direct Host Booking (Trusted Fund)'
                          : 'Book Viewing (Trusted Fund)'}
                      </Text>
                      <TextInput
                        style={[
                          styles.modalInput,
                          {
                            backgroundColor: palette.bg,
                            borderColor: palette.borderStrong,
                            color: palette.text,
                          },
                        ]}
                        value={bookingDate}
                        onChangeText={setBookingDate}
                        placeholder="Preferred date & time"
                        placeholderTextColor={palette.textMuted}
                      />
                      <Text style={[styles.escrowNote, { color: palette.emeraldText }]}>
                        100% held safely until you share your Check-In PIN in person.
                      </Text>
                      <TouchableOpacity
                        style={[styles.primaryBtn, { backgroundColor: palette.emerald }]}
                        onPress={() => {
                          handleBook(selectedListing);
                          setSelectedListing(null);
                        }}
                      >
                        <Ionicons name="shield-checkmark" size={17} color="#FFFFFF" />
                        <Text style={styles.primaryBtnText}>
                          {isAirbnb
                            ? `Book Stay • ${formatKES(
                                (selectedListing.nightlyRate || 0) +
                                  (selectedListing.cleaningFee || 0)
                              )}`
                            : `Book Viewing • ${formatKES(selectedListing.viewingFee)}`}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  )}

                  <TouchableOpacity
                    style={[
                      styles.outlineBtn,
                      {
                        backgroundColor: palette.surface,
                        borderColor: palette.borderStrong,
                      },
                    ]}
                    onPress={() => handleChat(selectedListing)}
                  >
                    <Ionicons name="chatbubble-outline" size={16} color={palette.text} />
                    <Text style={[styles.outlineBtnText, { color: palette.text }]}>
                      Ask in Inbox
                    </Text>
                  </TouchableOpacity>

                  {!isAirbnb && (
                    <TouchableOpacity
                      style={styles.flagBtn}
                      disabled={flaggedIds.includes(selectedListing.id)}
                      onPress={() => handleFlag(selectedListing)}
                    >
                      <Ionicons name="flag-outline" size={15} color={palette.danger} />
                      <Text style={[styles.flagText, { color: palette.danger }]}>
                        {flaggedIds.includes(selectedListing.id)
                          ? 'Already reported by you'
                          : 'Report Fake or Taken (2 flags pause & refund 50%)'}
                      </Text>
                    </TouchableOpacity>
                  )}
                </ScrollView>
              );
            })()}
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  floatingHeaderWrap: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.sm,
    gap: 10,
  },
  brandHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  greetingEyebrow: { fontSize: 10, fontWeight: '800', letterSpacing: 1.2 },
  headerTitle: { fontSize: 22, fontWeight: '900' },
  floatingLogoPill: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: Radii.pill,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  floatingTabsPill: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: Radii.pill,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOpacity: 0.07,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  topTab: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: Radii.pill,
    alignItems: 'center',
  },
  topTabText: { fontSize: 12, fontWeight: '800' },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: Radii.pill,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    borderWidth: 1,
  },
  searchInput: { flex: 1, fontSize: 13 },
  filterRow: { gap: 8 },
  filterPill: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  filterPillText: { fontSize: 11, fontWeight: '700' },
  feedScroll: { padding: Spacing.lg, paddingBottom: 110, gap: Spacing.lg },
  listingCard: {
    borderRadius: Radii.xl,
    overflow: 'hidden',
    borderWidth: 1,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  carouselWrap: { height: 210 },
  mediaSlide: {
    height: 210,
    padding: Spacing.md,
    justifyContent: 'space-between',
  },
  mediaTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  badgeWrap: { flexDirection: 'row', flexWrap: 'wrap', flex: 1 },
  mediaActions: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  iconPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(15,23,42,0.72)',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: Radii.pill,
  },
  iconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(15,23,42,0.72)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  starCount: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  mediaCenter: { alignItems: 'center', justifyContent: 'center', gap: 4 },
  slideLabel: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  slideSub: { color: 'rgba(255,255,255,0.75)', fontSize: 11 },
  slideDotsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
  },
  slideDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.38)',
  },
  slideDotActive: { width: 18, backgroundColor: '#F97316' },
  cardBody: { padding: Spacing.md + 2, gap: 8 },
  titleLine: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  buildingTitle: { fontSize: 18, fontWeight: '900' },
  areaText: { fontSize: 12, fontWeight: '600', marginTop: 1 },
  caption: { fontSize: 13, lineHeight: 19 },
  rentSummaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 2,
  },
  lockedRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  rentHighlight: { fontSize: 14, fontWeight: '800' },
  tapHint: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  tapHintText: { fontSize: 12, fontWeight: '800' },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap' },
  communityScroll: { padding: Spacing.lg, paddingBottom: 110, gap: Spacing.md },
  commHeading: { fontSize: 22, fontWeight: '900' },
  commSub: { fontSize: 13, lineHeight: 19 },
  commCard: {
    borderRadius: Radii.xl,
    padding: Spacing.lg,
    borderWidth: 1,
    gap: Spacing.sm,
  },
  commTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  commName: { fontSize: 16, fontWeight: '800' },
  commMeta: { fontSize: 12, marginTop: 2 },
  commPerk: { fontSize: 13, lineHeight: 19 },
  commBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: Radii.pill,
    marginTop: 4,
  },
  commBtnText: { fontSize: 14, fontWeight: '800' },
  emptyBox: { alignItems: 'center', paddingVertical: 60, gap: 8 },
  emptyTitle: { fontSize: 16, fontWeight: '800' },
  emptySub: { fontSize: 13, textAlign: 'center' },
  modalBackdrop: { flex: 1, justifyContent: 'flex-end' },
  modalSheet: {
    borderTopLeftRadius: Radii.xl,
    borderTopRightRadius: Radii.xl,
    padding: Spacing.xl,
    maxHeight: '88%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: Spacing.md,
  },
  modalTitle: { fontSize: 22, fontWeight: '900' },
  modalSub: { fontSize: 13, marginTop: 2 },
  detailCard: {
    borderRadius: Radii.lg,
    padding: Spacing.md,
    borderWidth: 1,
    marginBottom: Spacing.md,
    gap: 6,
  },
  ownerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  ownerName: { fontSize: 14, fontWeight: '800' },
  modalLabel: { fontSize: 13, fontWeight: '800' },
  unitLine: { fontSize: 13, fontWeight: '700' },
  revealedPin: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: Radii.md,
  },
  modalInput: {
    borderWidth: 1,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 11,
    fontSize: 14,
  },
  escrowNote: { fontSize: 12, fontWeight: '600' },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: Radii.pill,
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  outlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    paddingVertical: 13,
    borderRadius: Radii.pill,
    marginBottom: Spacing.md,
  },
  outlineBtnText: { fontSize: 14, fontWeight: '700' },
  flagBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    marginBottom: 16,
  },
  flagText: { fontSize: 12, fontWeight: '700' },
});
