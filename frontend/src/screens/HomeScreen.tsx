import React, { useMemo, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  Dimensions,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Badge } from '../components/Badge';
import { AppHeader } from '../components/AppHeader';
import { AutoImageCarousel, getPhotosForListing } from '../components/AutoImageCarousel';
import { NAIROBI_AREAS, UNIT_TYPES } from '../data/mockData';
import { mockAdapter } from '../services/mockAdapter';
import { ListingDetailScreen } from './ListingDetailScreen';
import { useNexa } from '../store/NexaStore';
import { formatKES, Radii, Spacing } from '../theme';
import { BroadArea, HomeListing, HomeTopTab, LandmarkCategory, UnitType } from '../types';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const SLIDE_WIDTH = SCREEN_WIDTH - Spacing.lg * 2 - 2;
const COMM_GRID_GAP = 10;
const COMM_CARD_WIDTH = (SCREEN_WIDTH - Spacing.lg * 2 - COMM_GRID_GAP) / 2;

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
  'Bank',
  'Supermarket',
  'Shopping',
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
    dataSaver,
    requireAuth,
    isGuest,
    userPrefs,
    isRefreshing,
    refreshCatalog,
  } = useNexa();

  const [topTab, setTopTab] = useState<HomeTopTab>('for_you');
  const [searchQuery, setSearchQuery] = useState('');
  const [landmarkFilter, setLandmarkFilter] = useState<'All' | LandmarkCategory>('All');
  const [areaFilter, setAreaFilter] = useState<'All' | BroadArea>('All');
  const [unitFilter, setUnitFilter] = useState<'All' | UnitType>('All');
  const [maxRentFilter, setMaxRentFilter] = useState<number | null>(null);
  const [freshOnly, setFreshOnly] = useState(false);
  const [visitedOnly, setVisitedOnly] = useState(false);
  const [showFilterModal, setShowFilterModal] = useState(false);
  const [selectedListing, setSelectedListing] = useState<HomeListing | null>(null);
  const [activeCommunityId, setActiveCommunityId] = useState<string | null>(null);
  const scrollY = useRef(new Animated.Value(0)).current;
  const collapseRange = 90;
  const filterHeight = scrollY.interpolate({
    inputRange: [0, collapseRange],
    outputRange: [92, 0],
    extrapolate: 'clamp',
  });
  const filterOpacity = scrollY.interpolate({
    inputRange: [0, collapseRange * 0.7],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  });

  const activeFilterCount =
    (areaFilter !== 'All' ? 1 : 0) +
    (unitFilter !== 'All' ? 1 : 0) +
    (maxRentFilter !== null ? 1 : 0) +
    (freshOnly ? 1 : 0) +
    (visitedOnly ? 1 : 0);

  const resetRenterFilters = () => {
    setAreaFilter('All');
    setUnitFilter('All');
    setMaxRentFilter(null);
    setFreshOnly(false);
    setVisitedOnly(false);
    setLandmarkFilter('All');
  };

  const activeCommunity = communities.find((c) => c.id === activeCommunityId) || null;

  const visibleListings = useMemo(() => {
    return mockAdapter.search.filterAndRank(
      listings,
      {
        query: searchQuery,
        area: areaFilter,
        unitType: unitFilter,
        landmark: landmarkFilter,
        topTab: topTab === 'community' ? 'for_you' : topTab,
        followingIds,
        maxRent: maxRentFilter,
        freshOnly,
        verifiedVisitOnly: visitedOnly,
      },
      isGuest ? null : userPrefs,
      isGuest ? undefined : { starredIds, savedIds, followingIds }
    );
  }, [
    listings,
    topTab,
    followingIds,
    starredIds,
    savedIds,
    landmarkFilter,
    areaFilter,
    unitFilter,
    maxRentFilter,
    freshOnly,
    visitedOnly,
    searchQuery,
    isGuest,
    userPrefs,
  ]);

  const handleFlag = (item: HomeListing) => {
    flagListing(item.id);
    Alert.alert(
      'Report Under Review',
      'Your report is queued for staged review. Both sides can submit evidence and appeal before any refund or account action.'
    );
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

  const isDark = palette.mode === 'dark';
  const bgGradient: readonly [string, string, string] = [palette.bg, palette.bg, palette.bg];

  return (
    <LinearGradient
      colors={bgGradient}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.container}
    >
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
          <Animated.View
            style={{
              height: filterHeight,
              opacity: filterOpacity,
              overflow: 'hidden',
              gap: 10,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View
                style={[
                  styles.searchBar,
                  { flex: 1, backgroundColor: palette.surface, borderColor: palette.border },
                ]}
              >
                <Ionicons name="search" size={16} color={palette.textMuted} />
                <TextInput
                  style={[styles.searchInput, { color: palette.text }]}
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  placeholder="Search Githurai 44, Michuki, Bedsitter..."
                  placeholderTextColor={palette.textMuted}
                />
                {searchQuery.length > 0 && (
                  <TouchableOpacity onPress={() => setSearchQuery('')}>
                    <Ionicons name="close-circle" size={16} color={palette.textMuted} />
                  </TouchableOpacity>
                )}
              </View>
              <TouchableOpacity
                onPress={() => setShowFilterModal(true)}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 5,
                  paddingHorizontal: 12,
                  height: 42,
                  borderRadius: Radii.pill,
                  backgroundColor: activeFilterCount > 0 ? palette.primary : palette.surface,
                  borderWidth: 1,
                  borderColor: activeFilterCount > 0 ? palette.primary : palette.border,
                }}
              >
                <Ionicons
                  name="options-outline"
                  size={16}
                  color={activeFilterCount > 0 ? palette.primaryFg : palette.text}
                />
                {activeFilterCount > 0 && (
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: '800',
                      color: palette.primaryFg,
                    }}
                  >
                    {activeFilterCount}
                  </Text>
                )}
              </TouchableOpacity>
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
                        { color: active ? palette.primaryFg : palette.textSecondary },
                      ]}
                    >
                      {cat === 'All' ? 'All Landmarks' : `Near ${cat}`}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </Animated.View>
        )}
      </View>

      {/* Content */}
      {topTab === 'community' ? (
        <ScrollView contentContainerStyle={styles.communityScroll}>
          {activeCommunity ? (
            <>
              <TouchableOpacity
                style={styles.commBackBtn}
                onPress={() => setActiveCommunityId(null)}
              >
                <Ionicons name="chevron-back" size={18} color={palette.text} />
                <Text style={[styles.commBackText, { color: palette.text }]}>
                  All Communities
                </Text>
              </TouchableOpacity>

              <View
                style={[
                  styles.commBanner,
                  { backgroundColor: palette.surface, borderColor: palette.emerald },
                ]}
              >
                <View style={styles.commTop}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.commName, { color: palette.text, fontSize: 19 }]}>
                      {activeCommunity.name}
                    </Text>
                    <Text style={[styles.commMeta, { color: palette.textSecondary }]}>
                      Led by {activeCommunity.scoutName} • {activeCommunity.broadArea}
                    </Text>
                  </View>
                  <Badge label="FREE ACCESS" tone="emerald" icon="lock-open" small />
                </View>

                <View style={styles.commStatsRow}>
                  <View
                    style={[
                      styles.commStatPill,
                      { backgroundColor: isDark ? '#063729' : '#ECFDF5' },
                    ]}
                  >
                    <Ionicons name="people" size={14} color={palette.emerald} />
                    <Text style={[styles.commStatText, { color: palette.emerald }]}>
                      {activeCommunity.members} members
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.commStatPill,
                      { backgroundColor: palette.accentSoft },
                    ]}
                  >
                    <Ionicons name="location" size={14} color={palette.accent} />
                    <Text style={[styles.commStatText, { color: palette.accent }]}>
                      Exact Pins Open
                    </Text>
                  </View>
                </View>
              </View>

              <Text style={[styles.commGridHeading, { color: palette.text }]}>
                Houses Inside ({listings.filter((l) => l.broadArea === activeCommunity.broadArea).length})
              </Text>

              <View style={styles.commGrid}>
                {listings
                  .filter((l) => l.broadArea === activeCommunity.broadArea)
                  .map((house) => {
                    const housePhotos = getPhotosForListing(house);
                    const primaryUnit = house.units[0];
                    const rentLocked =
                      house.kind !== 'airbnb' &&
                      house.rentVisibility === 'location_and_rent' &&
                      !unlockedIds.includes(house.id);
                    const rentLabel =
                      house.kind === 'airbnb'
                        ? `${formatKES(house.nightlyRate || 0)}/nt`
                        : rentLocked
                          ? 'Unlock to see rent'
                          : `${formatKES(primaryUnit?.monthlyRent || 0)}/mo`;
                    return (
                      <TouchableOpacity
                        key={house.id}
                        activeOpacity={0.9}
                        style={[
                          styles.commHouseCard,
                          {
                            width: COMM_CARD_WIDTH,
                            backgroundColor: palette.surface,
                            borderColor: palette.border,
                          },
                        ]}
                        onPress={() => setSelectedListing(house)}
                      >
                        <View style={styles.commHouseImgWrap}>
                          <Image
                            source={{ uri: housePhotos[0] }}
                            style={styles.commHouseImg}
                            contentFit="cover"
                          />
                          <View style={styles.commHouseBadge}>
                            <Ionicons name="lock-open" size={10} color="#FFFFFF" />
                            <Text style={styles.commHouseBadgeText}>FREE</Text>
                          </View>
                        </View>
                        <View style={styles.commHouseBody}>
                          <Text
                            style={[styles.commHouseTitle, { color: palette.text }]}
                            numberOfLines={1}
                          >
                            {house.buildingName}
                          </Text>
                          <Text style={styles.commHousePrice} numberOfLines={1}>
                            {primaryUnit?.type || 'Stay'} • {rentLabel}
                          </Text>
                          <View style={styles.commHousePinRow}>
                            <Ionicons
                              name="navigate"
                              size={11}
                              color={palette.emerald}
                              style={{ marginTop: 1 }}
                            />
                            <Text
                              style={[
                                styles.commHouseAddr,
                                { color: palette.textSecondary },
                              ]}
                              numberOfLines={2}
                            >
                              {house.exactAddress}
                            </Text>
                          </View>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
              </View>
            </>
          ) : (
            <>
              <Text style={[styles.commHeading, { color: palette.text }]}>
                Paid Scout Communities
              </Text>
              <Text style={[styles.commSub, { color: palette.textSecondary }]}>
                Join once to unlock everything inside for free—exact GPS pins, full details, and direct member priority in chat.
              </Text>

              {communities.map((c) => {
                const joined = joinedCommunityIds.includes(c.id);
                const areaCount = listings.filter((l) => l.broadArea === c.broadArea).length;
                return (
                  <TouchableOpacity
                    key={c.id}
                    activeOpacity={0.92}
                    onPress={() => {
                      if (joined) {
                        setActiveCommunityId(c.id);
                      } else {
                        Alert.alert(
                          `Join ${c.name}`,
                          `Pay ${formatKES(c.monthlyFee)}/mo to join this community and unlock all ${areaCount} houses inside ${c.broadArea} for free?`,
                          [
                            { text: 'Cancel', style: 'cancel' },
                            {
                              text: `Pay ${formatKES(c.monthlyFee)} & Join`,
                              onPress: () => {
                                const res = joinCommunity(c.id);
                                Alert.alert(res.ok ? 'Community Access' : 'Notice', res.message);
                                if (res.ok) setActiveCommunityId(c.id);
                              },
                            },
                          ]
                        );
                      }
                    }}
                    style={[
                      styles.commCard,
                      {
                        backgroundColor: palette.surface,
                        borderColor: joined ? palette.emerald : palette.border,
                      },
                    ]}
                  >
                    <View style={styles.commTop}>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.commName, { color: palette.text }]}>
                          {c.name}
                        </Text>
                        <Text style={[styles.commMeta, { color: palette.textMuted }]}>
                          Owner: {c.scoutName} • {areaCount} houses shown ({c.listingsCount} total)
                        </Text>
                      </View>
                      <Badge
                        label={joined ? 'MEMBER' : `${formatKES(c.monthlyFee)}/mo`}
                        tone={joined ? 'emerald' : 'amber'}
                        icon={joined ? 'checkmark-circle' : 'star'}
                      />
                    </View>

                    <View style={styles.commStatsRow}>
                      <View
                        style={[
                          styles.commStatPill,
                          { backgroundColor: isDark ? '#1E293B' : '#F1F5F9' },
                        ]}
                      >
                        <Ionicons name="people" size={13} color={palette.textSecondary} />
                        <Text style={[styles.commStatText, { color: palette.text }]}>
                          {c.members} members
                        </Text>
                      </View>
                      {joined && (
                        <View
                          style={[
                            styles.commStatPill,
                            { backgroundColor: isDark ? '#063729' : '#ECFDF5' },
                          ]}
                        >
                          <Ionicons name="lock-open" size={13} color={palette.emerald} />
                          <Text style={[styles.commStatText, { color: palette.emerald }]}>
                            All Free Inside
                          </Text>
                        </View>
                      )}
                    </View>

                    <Text style={[styles.commPerk, { color: palette.textSecondary }]}>
                      {c.perkSummary}
                    </Text>

                    <View
                      style={[
                        styles.commBtn,
                        { backgroundColor: joined ? palette.emerald : palette.primary },
                      ]}
                    >
                      <Ionicons
                        name={joined ? 'grid-outline' : 'lock-open-outline'}
                        size={16}
                        color={joined ? '#FFFFFF' : palette.primaryFg}
                      />
                      <Text
                        style={[
                          styles.commBtnText,
                          { color: joined ? '#FFFFFF' : palette.primaryFg },
                        ]}
                      >
                        {joined ? 'Enter Community • Free Houses' : `Join Community • ${formatKES(c.monthlyFee)}/mo`}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </>
          )}
        </ScrollView>
      ) : (
        <Animated.ScrollView
          contentContainerStyle={styles.feedScroll}
          scrollEventThrottle={16}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={refreshCatalog}
              tintColor={palette.accent}
              colors={[palette.accent]}
            />
          }
          onScroll={Animated.event(
            [{ nativeEvent: { contentOffset: { y: scrollY } } }],
            { useNativeDriver: false }
          )}
        >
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
            visibleListings.map(({ item, reason }) => {
              const starred = starredIds.includes(item.id);
              const trustLabel = item.verificationClaims?.propertyVisited
                ? 'Visited'
                : item.verificationClaims?.idChecked
                  ? 'ID Checked'
                  : item.verificationClaims?.phoneChecked
                    ? 'Phone Checked'
                    : 'Verified';
              const saved = savedIds.includes(item.id);
              const isAirbnb = item.kind === 'airbnb';
              const isLandlord = item.postedByRole === 'host';
              const photos = getPhotosForListing(item);

              return (
                <TouchableOpacity
                  key={item.id}
                  activeOpacity={0.94}
                  onPress={() => setSelectedListing(item)}
                  style={[
                    styles.listingCard,
                    {
                      backgroundColor: isDark
                        ? 'rgba(21,30,50,0.94)'
                        : 'rgba(255,255,255,0.96)',
                      borderColor: palette.border,
                    },
                  ]}
                >
                  {/* Auto-scrolling Real Photos (240px tall, clean surface) */}
                  <View style={styles.carouselWrap}>
                    <AutoImageCarousel
                      photos={photos}
                      width={SLIDE_WIDTH}
                      height={240}
                      fallbackColor={item.imageUrl}
                      autoScroll={!dataSaver}
                      dataSaver={dataSaver}
                      intervalMs={3600}
                      onPressPhoto={() => setSelectedListing(item)}
                    />

                    {/* Top overlay: Badges (Verified, Airbnb, Landlord — no Unverified) + Stars & Save */}
                    <View pointerEvents="box-none" style={styles.mediaTopOverlay}>
                      <View style={styles.badgeWrap}>
                        {(item.verified ||
                          item.verificationClaims?.propertyVisited ||
                          item.verificationClaims?.idChecked ||
                          item.verificationClaims?.phoneChecked) && (
                          <Badge
                            label={trustLabel}
                            tone="emerald"
                            icon="shield-checkmark"
                            small
                          />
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
                          onPress={() => {
                            if (requireAuth('star listings', () => toggleStar(item.id))) {
                              toggleStar(item.id);
                            }
                          }}
                        >
                          <Ionicons
                            name={starred ? 'star' : 'star-outline'}
                            size={15}
                            color={starred ? '#FBBF24' : '#FFFFFF'}
                          />
                          <Text style={styles.starCount}>{item.stars}</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.iconCircle}
                          onPress={() => {
                            if (requireAuth('save homes', () => toggleSave(item.id))) {
                              toggleSave(item.id);
                            }
                          }}
                        >
                          <Ionicons
                            name={saved ? 'bookmark' : 'bookmark-outline'}
                            size={15}
                            color={saved ? palette.accent : '#FFFFFF'}
                          />
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>

                  {/* Clean Card Body: Name -> Unit Rows w/ Right-Aligned Free Rent -> Area Location */}
                  <View style={styles.cardBody}>
                    <Text
                      style={[styles.buildingTitle, { color: palette.text }]}
                      numberOfLines={1}
                    >
                      {item.buildingName}
                    </Text>

                    <View style={{ gap: 4, marginTop: 6 }}>
                      {isAirbnb ? (
                        <View style={styles.unitPriceRow}>
                          <Text style={[styles.unitRowLabel, { color: palette.textSecondary }]}>
                            {item.units[0]?.type || 'Short Stay'}
                          </Text>
                          <Text style={[styles.rentHighlight, { color: palette.accent }]}>
                            {formatKES(item.nightlyRate || 0)}/night
                          </Text>
                        </View>
                      ) : (
                        item.units.map((u) => (
                          <View key={u.type} style={styles.unitPriceRow}>
                            <Text style={[styles.unitRowLabel, { color: palette.textSecondary }]}>
                              {u.type}
                            </Text>
                            <Text style={[styles.rentHighlight, { color: palette.text }]}>
                              {item.rentVisibility === 'location_and_rent' && !unlockedIds.includes(item.id)
                                ? 'Unlock to see rent'
                                : `${formatKES(u.monthlyRent)}/mo`}
                            </Text>
                          </View>
                        ))
                      )}
                    </View>

                    <View style={styles.areaLocRow}>
                      <Ionicons name="location-outline" size={13} color={palette.textMuted} />
                      <Text
                        style={[styles.areaLocText, { color: palette.textMuted }]}
                        numberOfLines={1}
                      >
                        {item.broadArea}, Nairobi
                      </Text>
                    </View>
                    <Text
                      style={{
                        fontSize: 11,
                        fontWeight: '600',
                        color: item.lastHeartbeatDaysAgo <= 3 ? palette.emerald : palette.textMuted,
                        marginTop: 4,
                      }}
                    >
                      {item.lastHeartbeatDaysAgo === 0
                        ? 'Confirmed today • Not a reservation'
                        : `Confirmed ${item.lastHeartbeatDaysAgo}d ago • Not a reservation`}
                    </Text>
                    {reason ? (
                      <Text
                        style={{
                          fontSize: 11,
                          fontWeight: '700',
                          color: palette.accent,
                          marginTop: 4,
                        }}
                        numberOfLines={1}
                      >
                        {reason}
                      </Text>
                    ) : null}
                  </View>
                </TouchableOpacity>
              );
            })
          )}
        </Animated.ScrollView>
      )}

      {/* Full-Screen Listing Detail Page (matching Next Hub reference design) */}
      <Modal
        visible={!!selectedListing}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={() => setSelectedListing(null)}
      >
        {selectedListing && (
          <ListingDetailScreen
            listing={selectedListing}
            onClose={() => setSelectedListing(null)}
            onSelectListing={(next) => setSelectedListing(next)}
            onOpenThread={onOpenThread}
          />
        )}
      </Modal>

      {/* Core Renter Filters Bottom Sheet */}
      <Modal
        visible={showFilterModal}
        animationType="slide"
        transparent
        onRequestClose={() => setShowFilterModal(false)}
      >
        <View
          style={{
            flex: 1,
            justifyContent: 'flex-end',
            backgroundColor: palette.overlay,
          }}
        >
          <View
            style={{
              backgroundColor: palette.surface,
              borderTopLeftRadius: Radii.xl,
              borderTopRightRadius: Radii.xl,
              padding: Spacing.xl,
              maxHeight: '85%',
            }}
          >
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: Spacing.md,
              }}
            >
              <Text style={{ fontSize: 18, fontWeight: '900', color: palette.text }}>
                Filter Homes
              </Text>
              <TouchableOpacity onPress={() => setShowFilterModal(false)}>
                <Ionicons name="close-circle" size={26} color={palette.textMuted} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {/* Area */}
              <Text style={{ fontSize: 12, fontWeight: '800', color: palette.textSecondary, marginBottom: 6 }}>
                Area
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: Spacing.md }}>
                {(['All', ...NAIROBI_AREAS] as ('All' | BroadArea)[]).map((a) => {
                  const active = areaFilter === a;
                  return (
                    <TouchableOpacity
                      key={`f-area-${a}`}
                      onPress={() => setAreaFilter(a)}
                      style={{
                        paddingHorizontal: 11,
                        paddingVertical: 6,
                        borderRadius: Radii.pill,
                        borderWidth: 1,
                        backgroundColor: active ? palette.primary : palette.bg,
                        borderColor: active ? palette.primary : palette.border,
                      }}
                    >
                      <Text style={{ fontSize: 12, fontWeight: '700', color: active ? palette.primaryFg : palette.text }}>
                        {a === 'All' ? 'All Areas' : a}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Unit Type */}
              <Text style={{ fontSize: 12, fontWeight: '800', color: palette.textSecondary, marginBottom: 6 }}>
                Unit Type
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: Spacing.md }}>
                {(['All', ...UNIT_TYPES] as ('All' | UnitType)[]).map((u) => {
                  const active = unitFilter === u;
                  return (
                    <TouchableOpacity
                      key={`f-unit-${u}`}
                      onPress={() => setUnitFilter(u)}
                      style={{
                        paddingHorizontal: 11,
                        paddingVertical: 6,
                        borderRadius: Radii.pill,
                        borderWidth: 1,
                        backgroundColor: active ? palette.primary : palette.bg,
                        borderColor: active ? palette.primary : palette.border,
                      }}
                    >
                      <Text style={{ fontSize: 12, fontWeight: '700', color: active ? palette.primaryFg : palette.text }}>
                        {u === 'All' ? 'Any Unit' : u}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Max Rent */}
              <Text style={{ fontSize: 12, fontWeight: '800', color: palette.textSecondary, marginBottom: 6 }}>
                Max Monthly Rent
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: Spacing.md }}>
                {[
                  { label: 'Any', val: null },
                  { label: '≤ KES 5k', val: 5000 },
                  { label: '≤ KES 10k', val: 10000 },
                  { label: '≤ KES 15k', val: 15000 },
                  { label: '≤ KES 25k', val: 25000 },
                ].map((opt) => {
                  const active = maxRentFilter === opt.val;
                  return (
                    <TouchableOpacity
                      key={`f-rent-${opt.label}`}
                      onPress={() => setMaxRentFilter(opt.val)}
                      style={{
                        paddingHorizontal: 11,
                        paddingVertical: 6,
                        borderRadius: Radii.pill,
                        borderWidth: 1,
                        backgroundColor: active ? palette.accent : palette.bg,
                        borderColor: active ? palette.accent : palette.border,
                      }}
                    >
                      <Text style={{ fontSize: 12, fontWeight: '700', color: active ? palette.primaryFg : palette.text }}>
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Freshness & Verification */}
              <Text style={{ fontSize: 12, fontWeight: '800', color: palette.textSecondary, marginBottom: 6 }}>
                Trust & Freshness
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: Spacing.lg }}>
                <TouchableOpacity
                  onPress={() => setFreshOnly((v) => !v)}
                  style={{
                    paddingHorizontal: 11,
                    paddingVertical: 7,
                    borderRadius: Radii.pill,
                    borderWidth: 1,
                    backgroundColor: freshOnly ? palette.emerald : palette.bg,
                    borderColor: freshOnly ? palette.emerald : palette.border,
                  }}
                >
                  <Text style={{ fontSize: 12, fontWeight: '700', color: freshOnly ? palette.primaryFg : palette.text }}>
                    {freshOnly ? '✓ Confirmed ≤ 3d' : 'Confirmed ≤ 3d'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setVisitedOnly((v) => !v)}
                  style={{
                    paddingHorizontal: 11,
                    paddingVertical: 7,
                    borderRadius: Radii.pill,
                    borderWidth: 1,
                    backgroundColor: visitedOnly ? palette.emerald : palette.bg,
                    borderColor: visitedOnly ? palette.emerald : palette.border,
                  }}
                >
                  <Text style={{ fontSize: 12, fontWeight: '700', color: visitedOnly ? palette.primaryFg : palette.text }}>
                    {visitedOnly ? '✓ Visited On-Site' : 'Visited On-Site Only'}
                  </Text>
                </TouchableOpacity>
              </View>
            </ScrollView>

            <View style={{ flexDirection: 'row', gap: 10, marginTop: 6 }}>
              <TouchableOpacity
                onPress={resetRenterFilters}
                style={{
                  flex: 1,
                  paddingVertical: 12,
                  borderRadius: Radii.pill,
                  alignItems: 'center',
                  borderWidth: 1,
                  borderColor: palette.borderStrong,
                  backgroundColor: palette.bg,
                }}
              >
                <Text style={{ fontSize: 14, fontWeight: '800', color: palette.text }}>
                  Reset
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setShowFilterModal(false)}
                style={{
                  flex: 2,
                  paddingVertical: 12,
                  borderRadius: Radii.pill,
                  alignItems: 'center',
                  backgroundColor: palette.primary,
                }}
              >
                <Text style={{ fontSize: 14, fontWeight: '800', color: palette.primaryFg }}>
                  Show {visibleListings.length} Homes
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  bgOrbTop: {
    position: 'absolute',
    width: 260,
    height: 260,
    borderRadius: 130,
    top: -80,
    right: -70,
  },
  bgOrbBottom: {
    position: 'absolute',
    width: 240,
    height: 240,
    borderRadius: 120,
    bottom: -60,
    left: -80,
  },
  mediaTopOverlay: {
    position: 'absolute',
    top: 12,
    left: 12,
    right: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  unitPriceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  unitRowLabel: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  areaLocRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 8,
  },
  areaLocText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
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
  carouselWrap: {
    height: 240,
    overflow: 'hidden',
    position: 'relative',
  },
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
  slideDotActive: { width: 18, backgroundColor: '#EA580C' },
  cardBody: {
    padding: Spacing.md + 2,
    gap: 2,
    zIndex: 1,
  },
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
  commBackBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    paddingVertical: 4,
  },
  commBackText: { fontSize: 14, fontWeight: '800' },
  commBanner: {
    borderRadius: Radii.xl,
    padding: Spacing.md + 2,
    borderWidth: 1,
    gap: 10,
  },
  commStatsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 2,
  },
  commStatPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radii.pill,
  },
  commStatText: { fontSize: 12, fontWeight: '800' },
  commGridHeading: { fontSize: 15, fontWeight: '900', marginTop: 4 },
  commGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: COMM_GRID_GAP,
  },
  commHouseCard: {
    borderRadius: Radii.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  commHouseImgWrap: {
    width: '100%',
    height: 112,
    position: 'relative',
    backgroundColor: '#1E293B',
  },
  commHouseImg: { width: '100%', height: '100%' },
  commHouseBadge: {
    position: 'absolute',
    top: 7,
    left: 7,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#059669',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: Radii.pill,
  },
  commHouseBadgeText: { color: '#FFFFFF', fontSize: 9.5, fontWeight: '900' },
  commHouseBody: { padding: 9, gap: 3 },
  commHouseTitle: { fontSize: 13, fontWeight: '900' },
  commHousePrice: { fontSize: 11.5, fontWeight: '700', color: '#EA580C' },
  commHousePinRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 3,
    marginTop: 2,
  },
  commHouseAddr: { fontSize: 10.5, lineHeight: 14, flex: 1 },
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
