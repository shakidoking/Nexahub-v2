import React, { useState } from 'react';
import {
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppHeader } from '../components/AppHeader';
import { Badge } from '../components/Badge';
import {
  AMENITIES_LIST,
  NAIROBI_AREAS,
  ROLE_META,
  UNIT_TYPES,
} from '../data/mockData';
import { useNexa } from '../store/NexaStore';
import { formatKES, Radii, Spacing } from '../theme';
import {
  Amenity,
  BroadArea,
  ProductCategory,
  RentVisibilityMode,
  UnitType,
  UserRole,
} from '../types';

export const ProfileScreen: React.FC = () => {
  const {
    themeMode,
    palette,
    toggleTheme,
    userName,
    userPhone,
    role,
    setRole,
    setStage,
    logout,
    walletBalance,
    scoutListingsCount,
    payoutDestination,
    setPayoutDestination,
    starredIds,
    savedIds,
    followingIds,
    joinedCommunityIds,
    listings,
    bookings,
    orders,
    toggleAvailability,
    releaseCheckInPin,
    confirmDeliveryCode,
    addListing,
    addProduct,
  } = useNexa();

  const [pinDrafts, setPinDrafts] = useState<Record<string, string>>({});
  const [showAddListing, setShowAddListing] = useState(false);
  const [showAddProduct, setShowAddProduct] = useState(false);
  const [showSettingsSheet, setShowSettingsSheet] = useState(false);

  // Add Listing state (role-gated)
  const [buildingName, setBuildingName] = useState('');
  const [plotNumber, setPlotNumber] = useState('');
  const [broadArea, setBroadArea] = useState<BroadArea>('Githurai 44');
  const [landmarkName, setLandmarkName] = useState('Michuki School');
  const [selectedUnits, setSelectedUnits] = useState<UnitType[]>(['Bedsitter']);
  const [rentInput, setRentInput] = useState('8000');
  const [selectedAmenities, setSelectedAmenities] = useState<Amenity[]>(['24/7 Water']);
  const [unlockFee, setUnlockFee] = useState('150');
  const [viewingFee, setViewingFee] = useState('500');
  const [rentVisibility, setRentVisibility] =
    useState<RentVisibilityMode>('location_only');
  const [caretakerPhone, setCaretakerPhone] = useState('');
  const [permissionChecked, setPermissionChecked] = useState(false);
  const [nightlyRate, setNightlyRate] = useState('3500');

  // Add Product state (Merchant only)
  const [prodTitle, setProdTitle] = useState('');
  const [prodPrice, setProdPrice] = useState('4500');
  const [prodCategory, setProdCategory] = useState<ProductCategory>('Appliances');
  const [prodArea, setProdArea] = useState<BroadArea>('Ruaraka');
  const [deliveryType, setDeliveryType] = useState<'free' | 'flat'>('free');
  const [deliveryFee, setDeliveryFee] = useState('300');

  const isScout = role === 'scout';
  const isHost = role === 'host';
  const isAirbnb = role === 'airbnb_host';
  const isMerchant = role === 'merchant';
  const meta = ROLE_META[role];
  const savedListings = listings.filter((l) => savedIds.includes(l.id));

  const handlePublishListing = () => {
    if (!buildingName.trim() || !plotNumber.trim()) {
      Alert.alert('Missing Details', 'Enter both Building Name and Plot Number.');
      return;
    }
    if (isScout && !permissionChecked) {
      Alert.alert(
        'Permission Required',
        'Scouts must confirm the Permission Attestation before publishing.'
      );
      return;
    }
    if (isScout && !caretakerPhone.trim()) {
      Alert.alert(
        'Caretaker Contact Required',
        'Add the Host/Caretaker phone number for Nexa Hub internal verification (never shown to Seekers).'
      );
      return;
    }
    const clampedUnlock = Math.min(200, Math.max(isHost ? 0 : 100, Number(unlockFee) || 0));
    const parsedRent = Number(rentInput) || 8000;

    const res = addListing({
      kind: isAirbnb ? 'airbnb' : 'plot_apartment',
      postedByRole: isAirbnb ? 'airbnb_host' : isHost ? 'host' : 'scout',
      ownerId: isAirbnb ? 'me-abnb' : isHost ? 'me-host' : 'me-scout',
      ownerName: `${userName} (${meta.short})`,
      ownerHandle: `@${userName.toLowerCase().replace(/\s+/g, '')}`,
      verified: true,
      buildingName: buildingName.trim(),
      plotNumber: plotNumber.trim(),
      broadArea,
      landmarks: [{ category: 'School', name: landmarkName.trim() || 'Local Stage' }],
      exactAddress: `${broadArea}, ${buildingName.trim()} (${plotNumber.trim()})`,
      gpsLabel: '-1.2044, 36.9102',
      units: selectedUnits.map((t) => ({
        type: t,
        monthlyRent: isAirbnb ? 0 : parsedRent,
        deposit: isAirbnb ? 0 : parsedRent,
      })),
      amenities: selectedAmenities,
      imageUrl: isAirbnb ? '#3B2F2F' : '#1B3A4B',
      caption: isAirbnb
        ? `Direct Host stay in ${broadArea}. Book straight with the owner.`
        : `Fresh listing in ${broadArea} near ${landmarkName || 'main stage'}.`,
      unlockFee: isAirbnb ? 0 : isHost ? Number(unlockFee) || 0 : clampedUnlock,
      rentVisibility,
      viewingFee: isHost || isAirbnb ? 0 : Number(viewingFee) || 400,
      privateCaretakerPhone: isScout ? caretakerPhone.trim() : undefined,
      permissionAttested: isScout ? true : undefined,
      nightlyRate: isAirbnb ? Number(nightlyRate) || 3500 : undefined,
      cleaningFee: isAirbnb ? 700 : undefined,
      maxGuests: isAirbnb ? 2 : undefined,
      availableDates: isAirbnb ? 'Flexible Dates' : undefined,
    });

    Alert.alert(res.ok ? (res.upgraded ? 'Plot Upgraded' : 'Published!') : 'Duplicate Check', res.message);
    if (res.ok) {
      setShowAddListing(false);
      setBuildingName('');
      setPlotNumber('');
      setCaretakerPhone('');
      setPermissionChecked(false);
    }
  };

  const handlePublishProduct = () => {
    if (!prodTitle.trim()) {
      Alert.alert('Missing Title', 'Enter a product title.');
      return;
    }
    const res = addProduct({
      title: prodTitle.trim(),
      category: prodCategory,
      condition: 'New',
      price: Number(prodPrice) || 1000,
      stock: 5,
      merchantId: 'me-merch',
      merchantName: `${userName}'s Shop`,
      shopArea: prodArea,
      deliveryType,
      deliveryFee: deliveryType === 'flat' ? Number(deliveryFee) || 0 : 0,
      imageUrl: '#1E293B',
      description: `Listed by ${userName}'s Shop in ${prodArea}. Trusted Fund protected.`,
    });
    Alert.alert('Published to Shop', res.message);
    setShowAddProduct(false);
    setProdTitle('');
  };

  const roles: UserRole[] = ['seeker', 'scout', 'merchant', 'host', 'airbnb_host'];

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: palette.bg }]}
      contentContainerStyle={styles.scrollPad}
    >
      {/* Unified Header: Profile | centered Nexa Hub | two-line Settings/Activity button */}
      <View style={{ marginBottom: Spacing.md }}>
        <AppHeader
          title="Profile"
          eyebrow={meta.short.toUpperCase()}
          rightIcon="reorder-two-outline"
          onRightPress={() => setShowSettingsSheet(true)}
        />
      </View>

      {/* Settings & Activity Sheet (opened via top-right two-line icon) */}
      <Modal visible={showSettingsSheet} animationType="slide" transparent>
        <View style={[styles.modalBackdrop, { backgroundColor: palette.overlay }]}>
          <View style={[styles.modalSheet, { backgroundColor: palette.bg }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: palette.text }]}>
                Settings & Activity
              </Text>
              <TouchableOpacity onPress={() => setShowSettingsSheet(false)}>
                <Ionicons name="close-circle" size={28} color={palette.textMuted} />
              </TouchableOpacity>
            </View>

            <View
              style={[
                styles.card,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}
            >
              <View style={[styles.settingRow, { borderTopWidth: 0 }]}>
                <View style={styles.settingLeft}>
                  <Ionicons
                    name={themeMode === 'dark' ? 'moon' : 'sunny'}
                    size={19}
                    color={palette.accent}
                  />
                  <View>
                    <Text style={[styles.settingTitle, { color: palette.text }]}>
                      Dark Mode
                    </Text>
                    <Text style={[styles.settingSub, { color: palette.textSecondary }]}>
                      Currently {themeMode === 'light' ? 'Light' : 'Dark'} mode
                    </Text>
                  </View>
                </View>
                <Switch
                  value={themeMode === 'dark'}
                  onValueChange={toggleTheme}
                  trackColor={{ false: palette.borderStrong, true: palette.accent }}
                />
              </View>

              <TouchableOpacity
                style={[styles.settingRow, { borderTopColor: palette.border }]}
                onPress={() => {
                  setShowSettingsSheet(false);
                  setStage('welcome');
                }}
              >
                <View style={styles.settingLeft}>
                  <Ionicons name="sparkles-outline" size={19} color={palette.textSecondary} />
                  <Text style={[styles.settingTitle, { color: palette.text }]}>
                    Replay Welcome Walkthrough
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.settingRow, { borderTopColor: palette.border }]}
                onPress={() =>
                  Alert.alert(
                    'Privacy & Intermediary Terms',
                    'Scouts confirm Permission Attestation before listing. Private caretaker phone numbers stay strictly internal.'
                  )
                }
              >
                <View style={styles.settingLeft}>
                  <Ionicons name="document-text-outline" size={19} color={palette.textSecondary} />
                  <Text style={[styles.settingTitle, { color: palette.text }]}>
                    Privacy & Intermediary Terms
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.logoutBtn, { backgroundColor: palette.dangerSoft }]}
                onPress={() => {
                  setShowSettingsSheet(false);
                  logout();
                }}
              >
                <Ionicons name="log-out-outline" size={18} color={palette.danger} />
                <Text style={[styles.logoutText, { color: palette.danger }]}>Log Out</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Identity & Wallet Card */}
      <View
        style={[
          styles.heroCard,
          { backgroundColor: palette.surface, borderColor: palette.border },
        ]}
      >
        <View style={styles.heroTop}>
          <View style={[styles.avatar, { backgroundColor: palette.accentSoft }]}>
            <Ionicons
              name={meta.icon as keyof typeof Ionicons.glyphMap}
              size={24}
              color={palette.accent}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.name, { color: palette.text }]}>{userName}</Text>
            <Text style={[styles.roleLabel, { color: palette.accent }]}>
              {meta.label} • {userPhone}
            </Text>
          </View>
        </View>
        <View
          style={[
            styles.walletStrip,
            { backgroundColor: palette.bg, borderColor: palette.border },
          ]}
        >
          <View>
            <Text style={[styles.walletLabel, { color: palette.textMuted }]}>
              NEXA WALLET (DEMO)
            </Text>
            <Text style={[styles.walletAmount, { color: palette.text }]}>
              {formatKES(walletBalance)}
            </Text>
          </View>
          <Badge label="Trusted Fund Ready" tone="emerald" icon="shield-checkmark" small />
        </View>
      </View>

      {/* 4 Stats incl. Saved */}
      <View style={styles.statsRow}>
        {[
          { num: savedIds.length, label: 'Saved' },
          { num: starredIds.length, label: 'Starred' },
          { num: followingIds.length, label: 'Following' },
          { num: joinedCommunityIds.length, label: 'Groups' },
        ].map((st) => (
          <View
            key={st.label}
            style={[
              styles.statBox,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}
          >
            <Text style={[styles.statNum, { color: palette.text }]}>{st.num}</Text>
            <Text style={[styles.statLabel, { color: palette.textSecondary }]}>
              {st.label}
            </Text>
          </View>
        ))}
      </View>

      {/* Role Switcher */}
      <Text style={[styles.sectionTitle, { color: palette.textSecondary }]}>
        Switch Active Role (Preview All Profiles)
      </Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ marginBottom: Spacing.lg }}
      >
        {roles.map((r) => {
          const active = role === r;
          return (
            <TouchableOpacity
              key={r}
              style={[
                styles.rolePill,
                {
                  backgroundColor: active ? palette.primary : palette.surface,
                  borderColor: active ? palette.primary : palette.borderStrong,
                },
              ]}
              onPress={() => setRole(r)}
            >
              <Text
                style={[
                  styles.rolePillText,
                  { color: active ? palette.primaryFg : palette.textSecondary },
                ]}
              >
                {ROLE_META[r].short}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Role-specific Tools */}
      {isScout && (
        <View
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <Text style={[styles.cardTitle, { color: palette.text }]}>
            Paid Community Progress
          </Text>
          <Text style={[styles.cardSub, { color: palette.textSecondary }]}>
            {scoutListingsCount} / 100 verified listings to unlock your Githurai 44 Community
          </Text>
          <View
            style={[styles.progressTrack, { backgroundColor: palette.surfaceMuted }]}
          >
            <View
              style={[
                styles.progressFill,
                {
                  width: `${Math.min(100, scoutListingsCount)}%`,
                  backgroundColor: palette.accent,
                },
              ]}
            />
          </View>
          <TouchableOpacity
            style={[styles.primaryBtn, { backgroundColor: palette.primary }]}
            onPress={() => setShowAddListing(true)}
          >
            <Ionicons name="add-circle-outline" size={18} color={palette.primaryFg} />
            <Text style={[styles.primaryBtnText, { color: palette.primaryFg }]}>
              Add Plot / Apartment Listing
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {isHost && (
        <View
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <Text style={[styles.cardTitle, { color: palette.text }]}>
            Landlord / Owner Tools
          </Text>
          <Text style={[styles.cardSub, { color: palette.textSecondary }]}>
            List your own plots directly. FREE exact GPS pin & rent—no Scout booking fee.
          </Text>
          <TouchableOpacity
            style={[styles.primaryBtn, { backgroundColor: palette.primary }]}
            onPress={() => setShowAddListing(true)}
          >
            <Ionicons name="add-circle-outline" size={18} color={palette.primaryFg} />
            <Text style={[styles.primaryBtnText, { color: palette.primaryFg }]}>
              Add My Plot / Apartment
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {isAirbnb && (
        <View
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <Text style={[styles.cardTitle, { color: palette.text }]}>
            Airbnb Host Studio
          </Text>
          <Text style={[styles.cardSub, { color: palette.textSecondary }]}>
            Exclusive to Airbnb Hosts—no Scouts. Guests book directly with you.
          </Text>
          <TouchableOpacity
            style={[styles.primaryBtn, { backgroundColor: palette.primary }]}
            onPress={() => setShowAddListing(true)}
          >
            <Ionicons name="bed-outline" size={18} color={palette.primaryFg} />
            <Text style={[styles.primaryBtnText, { color: palette.primaryFg }]}>
              Add Airbnb Stay
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {isMerchant && (
        <View
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <Text style={[styles.cardTitle, { color: palette.text }]}>
            Merchant Shop Tools
          </Text>
          <Text style={[styles.cardSub, { color: palette.textSecondary }]}>
            Default payout when Delivery Code confirms:
          </Text>
          <View style={styles.payoutRow}>
            {(['M-Pesa', 'Nexa Wallet'] as const).map((dest) => (
              <TouchableOpacity
                key={dest}
                style={[
                  styles.payoutBtn,
                  {
                    backgroundColor:
                      payoutDestination === dest ? palette.primary : palette.bg,
                    borderColor:
                      payoutDestination === dest
                        ? palette.primary
                        : palette.borderStrong,
                  },
                ]}
                onPress={() => setPayoutDestination(dest)}
              >
                <Text
                  style={[
                    styles.payoutText,
                    {
                      color:
                        payoutDestination === dest
                          ? palette.primaryFg
                          : palette.textSecondary,
                    },
                  ]}
                >
                  {dest}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          <TouchableOpacity
            style={[styles.primaryBtn, { backgroundColor: palette.primary }]}
            onPress={() => setShowAddProduct(true)}
          >
            <Ionicons name="add-circle-outline" size={18} color={palette.primaryFg} />
            <Text style={[styles.primaryBtnText, { color: palette.primaryFg }]}>
              Add Product to Shop
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Saved Listings */}
      <View
        style={[
          styles.card,
          { backgroundColor: palette.surface, borderColor: palette.border },
        ]}
      >
        <Text style={[styles.cardTitle, { color: palette.text }]}>
          Saved Homes ({savedListings.length})
        </Text>
        {savedListings.length === 0 ? (
          <Text style={[styles.cardSub, { color: palette.textSecondary, marginBottom: 0 }]}>
            Tap the bookmark icon on any listing in Home to save it here.
          </Text>
        ) : (
          savedListings.map((l) => (
            <View
              key={l.id}
              style={[styles.savedRow, { borderTopColor: palette.border }]}
            >
              <Ionicons name="bookmark" size={16} color={palette.accent} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.savedName, { color: palette.text }]}>
                  {l.buildingName}
                </Text>
                <Text style={[styles.savedMeta, { color: palette.textSecondary }]}>
                  {l.broadArea} • {l.ownerName}
                </Text>
              </View>
            </View>
          ))
        )}
      </View>

      {/* Active Home Bookings (Check-In PIN) */}
      {bookings.length > 0 && (
        <View
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <Text style={[styles.cardTitle, { color: palette.text }]}>
            Home Bookings • Check-In PIN
          </Text>
          {bookings.map((b) => (
            <View
              key={b.id}
              style={[styles.escrowItem, { borderTopColor: palette.border }]}
            >
              <Text style={[styles.escrowItemTitle, { color: palette.text }]}>
                {b.buildingName} ({b.broadArea})
              </Text>
              <Text style={[styles.escrowItemMeta, { color: palette.textSecondary }]}>
                {formatKES(b.amountHeld)} • {b.status.toUpperCase()} • PIN:{' '}
                <Text style={{ fontWeight: '800', color: palette.accent }}>
                  {b.checkInPin}
                </Text>
              </Text>
              {b.status === 'held' && (
                <View style={styles.verifyRow}>
                  <TextInput
                    style={[
                      styles.pinInput,
                      {
                        backgroundColor: palette.bg,
                        borderColor: palette.borderStrong,
                        color: palette.text,
                      },
                    ]}
                    value={pinDrafts[b.id] || ''}
                    onChangeText={(v) => setPinDrafts((p) => ({ ...p, [b.id]: v }))}
                    placeholder="Enter Check-In PIN"
                    placeholderTextColor={palette.textMuted}
                    keyboardType="number-pad"
                  />
                  <TouchableOpacity
                    style={[styles.verifyBtn, { backgroundColor: palette.emerald }]}
                    onPress={() => {
                      const res = releaseCheckInPin(b.id, pinDrafts[b.id] || '');
                      Alert.alert(res.ok ? 'Released' : 'Check PIN', res.message);
                    }}
                  >
                    <Text style={styles.verifyBtnText}>Release</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          ))}
        </View>
      )}

      {/* Active Shop Orders (Delivery Code + 50% Reserved) */}
      {orders.length > 0 && (
        <View
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <Text style={[styles.cardTitle, { color: palette.text }]}>
            Shop Orders • Delivery Code
          </Text>
          {orders.map((o) => (
            <View
              key={o.id}
              style={[styles.escrowItem, { borderTopColor: palette.border }]}
            >
              <Text style={[styles.escrowItemTitle, { color: palette.text }]}>
                {o.productTitle}
              </Text>
              <Text style={[styles.escrowItemMeta, { color: palette.textSecondary }]}>
                {formatKES(o.totalAmount)} • 50% Reserved: {formatKES(o.reservedAmount)} • Code:{' '}
                <Text style={{ fontWeight: '800', color: palette.emerald }}>
                  {o.deliveryCode}
                </Text>
              </Text>
              {o.status === 'in_transit' && (
                <View style={styles.verifyRow}>
                  <TextInput
                    style={[
                      styles.pinInput,
                      {
                        backgroundColor: palette.bg,
                        borderColor: palette.borderStrong,
                        color: palette.text,
                      },
                    ]}
                    value={pinDrafts[o.id] || ''}
                    onChangeText={(v) => setPinDrafts((p) => ({ ...p, [o.id]: v }))}
                    placeholder="Delivery Code"
                    placeholderTextColor={palette.textMuted}
                    keyboardType="number-pad"
                  />
                  <TouchableOpacity
                    style={[styles.verifyBtn, { backgroundColor: palette.emerald }]}
                    onPress={() => {
                      const res = confirmDeliveryCode(o.id, pinDrafts[o.id] || '');
                      Alert.alert(res.ok ? 'Delivered!' : 'Check Code', res.message);
                    }}
                  >
                    <Text style={styles.verifyBtnText}>Confirm</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          ))}
        </View>
      )}

      {/* Availability Heartbeat (Scout / Host) */}
      {(isScout || isHost) && (
        <View
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <Text style={[styles.cardTitle, { color: palette.text }]}>
            Availability Heartbeat
          </Text>
          {listings.slice(0, 3).map((l) => (
            <View
              key={l.id}
              style={[styles.availRow, { borderTopColor: palette.border }]}
            >
              <View style={{ flex: 1 }}>
                <Text style={[styles.availName, { color: palette.text }]}>
                  {l.buildingName}
                </Text>
                <Text style={[styles.availMeta, { color: palette.textSecondary }]}>
                  {l.broadArea} • Checked {l.lastHeartbeatDaysAgo}d ago
                </Text>
              </View>
              <TouchableOpacity
                style={[
                  styles.availBtn,
                  {
                    backgroundColor:
                      l.availability === 'available'
                        ? palette.emeraldSoft
                        : palette.dangerSoft,
                  },
                ]}
                onPress={() => toggleAvailability(l.id)}
              >
                <Text
                  style={[
                    styles.availBtnText,
                    {
                      color:
                        l.availability === 'available'
                          ? palette.emeraldText
                          : palette.danger,
                    },
                  ]}
                >
                  {l.availability === 'available' ? 'Available' : 'Mark Available'}
                </Text>
              </TouchableOpacity>
            </View>
          ))}
        </View>
      )}

      {/* Settings & Logout */}
      <View
        style={[
          styles.card,
          { backgroundColor: palette.surface, borderColor: palette.border },
        ]}
      >
        <Text style={[styles.cardTitle, { color: palette.text }]}>Settings</Text>

        <View style={[styles.settingRow, { borderTopColor: palette.border }]}>
          <View style={styles.settingLeft}>
            <Ionicons
              name={themeMode === 'dark' ? 'moon' : 'sunny'}
              size={19}
              color={palette.accent}
            />
            <View>
              <Text style={[styles.settingTitle, { color: palette.text }]}>
                Dark Mode
              </Text>
              <Text style={[styles.settingSub, { color: palette.textSecondary }]}>
                Currently using {themeMode === 'light' ? 'Light' : 'Dark'} mode
              </Text>
            </View>
          </View>
          <Switch
            value={themeMode === 'dark'}
            onValueChange={toggleTheme}
            trackColor={{ false: palette.borderStrong, true: palette.accent }}
          />
        </View>

        <TouchableOpacity
          style={[styles.settingRow, { borderTopColor: palette.border }]}
          onPress={() => setStage('welcome')}
        >
          <View style={styles.settingLeft}>
            <Ionicons name="sparkles-outline" size={19} color={palette.textSecondary} />
            <Text style={[styles.settingTitle, { color: palette.text }]}>
              Replay Welcome Walkthrough
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.settingRow, { borderTopColor: palette.border }]}
          onPress={() =>
            Alert.alert(
              'Privacy & Intermediary Terms',
              'Nexa Hub connects Seekers, Scouts, Hosts, and local Merchants. Scouts must confirm Permission Attestation before listing, and private caretaker phone numbers stay strictly internal.'
            )
          }
        >
          <View style={styles.settingLeft}>
            <Ionicons
              name="document-text-outline"
              size={19}
              color={palette.textSecondary}
            />
            <Text style={[styles.settingTitle, { color: palette.text }]}>
              Privacy & Intermediary Terms
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.logoutBtn, { backgroundColor: palette.dangerSoft }]}
          onPress={() =>
            Alert.alert('Log Out', 'Are you sure you want to log out of Nexa Hub?', [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Log Out', style: 'destructive', onPress: logout },
            ])
          }
        >
          <Ionicons name="log-out-outline" size={18} color={palette.danger} />
          <Text style={[styles.logoutText, { color: palette.danger }]}>Log Out</Text>
        </TouchableOpacity>
      </View>

      {/* Add Listing Modal */}
      <Modal visible={showAddListing} animationType="slide" transparent>
        <View style={[styles.modalBackdrop, { backgroundColor: palette.overlay }]}>
          <View style={[styles.modalSheet, { backgroundColor: palette.bg }]}>
            <ScrollView>
              <View style={styles.modalHeader}>
                <Text style={[styles.modalTitle, { color: palette.text }]}>
                  {isAirbnb ? 'Add Airbnb Stay' : 'Add Plot / Apartment'}
                </Text>
                <TouchableOpacity onPress={() => setShowAddListing(false)}>
                  <Ionicons name="close-circle" size={28} color={palette.textMuted} />
                </TouchableOpacity>
              </View>

              <Text style={[styles.label, { color: palette.textSecondary }]}>Building / Plot Name</Text>
              <TextInput
                style={[styles.input, { backgroundColor: palette.surface, borderColor: palette.borderStrong, color: palette.text }]}
                value={buildingName}
                onChangeText={setBuildingName}
                placeholder="e.g., Upendo Court"
                placeholderTextColor={palette.textMuted}
              />

              <Text style={[styles.label, { color: palette.textSecondary }]}>Plot / Building Number</Text>
              <TextInput
                style={[styles.input, { backgroundColor: palette.surface, borderColor: palette.borderStrong, color: palette.text }]}
                value={plotNumber}
                onChangeText={setPlotNumber}
                placeholder="e.g., G44-305"
                placeholderTextColor={palette.textMuted}
              />

              <Text style={[styles.label, { color: palette.textSecondary }]}>Broad Area</Text>
              <View style={styles.chipsWrap}>
                {NAIROBI_AREAS.map((a) => (
                  <TouchableOpacity
                    key={a}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: broadArea === a ? palette.primary : palette.surface,
                        borderColor: broadArea === a ? palette.primary : palette.borderStrong,
                      },
                    ]}
                    onPress={() => setBroadArea(a)}
                  >
                    <Text style={[styles.chipText, { color: broadArea === a ? palette.primaryFg : palette.textSecondary }]}>{a}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={[styles.label, { color: palette.textSecondary }]}>Nearby Landmark</Text>
              <TextInput
                style={[styles.input, { backgroundColor: palette.surface, borderColor: palette.borderStrong, color: palette.text }]}
                value={landmarkName}
                onChangeText={setLandmarkName}
              />

              <Text style={[styles.label, { color: palette.textSecondary }]}>Unit Types (Multi-select)</Text>
              <View style={styles.chipsWrap}>
                {UNIT_TYPES.map((u) => {
                  const active = selectedUnits.includes(u);
                  return (
                    <TouchableOpacity
                      key={u}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: active ? palette.primary : palette.surface,
                          borderColor: active ? palette.primary : palette.borderStrong,
                        },
                      ]}
                      onPress={() =>
                        setSelectedUnits((prev) =>
                          prev.includes(u) ? prev.filter((x) => x !== u) : [...prev, u]
                        )
                      }
                    >
                      <Text style={[styles.chipText, { color: active ? palette.primaryFg : palette.textSecondary }]}>{u}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={[styles.label, { color: palette.textSecondary }]}>Amenities</Text>
              <View style={styles.chipsWrap}>
                {AMENITIES_LIST.map((am) => {
                  const active = selectedAmenities.includes(am);
                  return (
                    <TouchableOpacity
                      key={am}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: active ? palette.accent : palette.surface,
                          borderColor: active ? palette.accent : palette.borderStrong,
                        },
                      ]}
                      onPress={() =>
                        setSelectedAmenities((prev) =>
                          prev.includes(am) ? prev.filter((x) => x !== am) : [...prev, am]
                        )
                      }
                    >
                      <Text style={[styles.chipText, { color: active ? '#FFFFFF' : palette.textSecondary }]}>{am}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {isAirbnb ? (
                <>
                  <Text style={[styles.label, { color: palette.textSecondary }]}>Nightly Rate (KES)</Text>
                  <TextInput style={[styles.input, { backgroundColor: palette.surface, borderColor: palette.borderStrong, color: palette.text }]} value={nightlyRate} onChangeText={setNightlyRate} keyboardType="number-pad" />
                </>
              ) : (
                <>
                  <Text style={[styles.label, { color: palette.textSecondary }]}>Monthly Rent (KES)</Text>
                  <TextInput style={[styles.input, { backgroundColor: palette.surface, borderColor: palette.borderStrong, color: palette.text }]} value={rentInput} onChangeText={setRentInput} keyboardType="number-pad" />
                  <Text style={[styles.label, { color: palette.textSecondary }]}>
                    Location Unlock Fee {isScout ? '(Capped KES 100–200)' : '(0 = Free GPS Pin)'}
                  </Text>
                  <TextInput style={[styles.input, { backgroundColor: palette.surface, borderColor: palette.borderStrong, color: palette.text }]} value={unlockFee} onChangeText={setUnlockFee} keyboardType="number-pad" />
                </>
              )}

              {isScout && (
                <>
                  <Text style={[styles.label, { color: palette.textSecondary }]}>Rent Visibility Mode</Text>
                  <View style={styles.chipsWrap}>
                    <TouchableOpacity
                      style={[styles.chip, { backgroundColor: rentVisibility === 'location_only' ? palette.primary : palette.surface, borderColor: palette.borderStrong }]}
                      onPress={() => setRentVisibility('location_only')}
                    >
                      <Text style={[styles.chipText, { color: rentVisibility === 'location_only' ? palette.primaryFg : palette.textSecondary }]}>Show Rent Freely</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.chip, { backgroundColor: rentVisibility === 'location_and_rent' ? palette.primary : palette.surface, borderColor: palette.borderStrong }]}
                      onPress={() => setRentVisibility('location_and_rent')}
                    >
                      <Text style={[styles.chipText, { color: rentVisibility === 'location_and_rent' ? palette.primaryFg : palette.textSecondary }]}>Hide Rent inside Unlock</Text>
                    </TouchableOpacity>
                  </View>

                  <Text style={[styles.label, { color: palette.textSecondary }]}>Booked Viewing Fee (KES)</Text>
                  <TextInput style={[styles.input, { backgroundColor: palette.surface, borderColor: palette.borderStrong, color: palette.text }]} value={viewingFee} onChangeText={setViewingFee} keyboardType="number-pad" />

                  <Text style={[styles.label, { color: palette.textSecondary }]}>
                    Private Caretaker Phone (Internal Only)
                  </Text>
                  <TextInput style={[styles.input, { backgroundColor: palette.surface, borderColor: palette.borderStrong, color: palette.text }]} value={caretakerPhone} onChangeText={setCaretakerPhone} keyboardType="phone-pad" placeholder="+2547..." placeholderTextColor={palette.textMuted} />

                  <TouchableOpacity
                    style={styles.checkRow}
                    onPress={() => setPermissionChecked((v) => !v)}
                  >
                    <Ionicons
                      name={permissionChecked ? 'checkbox' : 'square-outline'}
                      size={22}
                      color={permissionChecked ? palette.emerald : palette.textSecondary}
                    />
                    <Text style={[styles.checkText, { color: palette.textSecondary }]}>
                      Permission Attestation: I confirm I received permission from the Host/Caretaker to film and list this property.
                    </Text>
                  </TouchableOpacity>
                </>
              )}

              <TouchableOpacity
                style={[styles.primaryBtn, { backgroundColor: palette.accent }]}
                onPress={handlePublishListing}
              >
                <Text style={[styles.primaryBtnText, { color: '#FFFFFF' }]}>
                  Publish Listing
                </Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Add Product Modal */}
      <Modal visible={showAddProduct} animationType="slide" transparent>
        <View style={[styles.modalBackdrop, { backgroundColor: palette.overlay }]}>
          <View style={[styles.modalSheet, { backgroundColor: palette.bg }]}>
            <ScrollView>
              <View style={styles.modalHeader}>
                <Text style={[styles.modalTitle, { color: palette.text }]}>
                  Add Product to Shop
                </Text>
                <TouchableOpacity onPress={() => setShowAddProduct(false)}>
                  <Ionicons name="close-circle" size={28} color={palette.textMuted} />
                </TouchableOpacity>
              </View>
              <Text style={[styles.label, { color: palette.textSecondary }]}>Product Title</Text>
              <TextInput style={[styles.input, { backgroundColor: palette.surface, borderColor: palette.borderStrong, color: palette.text }]} value={prodTitle} onChangeText={setProdTitle} placeholder="e.g., LG 32-inch Smart TV" placeholderTextColor={palette.textMuted} />
              <Text style={[styles.label, { color: palette.textSecondary }]}>Price (KES)</Text>
              <TextInput style={[styles.input, { backgroundColor: palette.surface, borderColor: palette.borderStrong, color: palette.text }]} value={prodPrice} onChangeText={setProdPrice} keyboardType="number-pad" />
              <Text style={[styles.label, { color: palette.textSecondary }]}>Shop Neighborhood</Text>
              <View style={styles.chipsWrap}>
                {NAIROBI_AREAS.map((a) => (
                  <TouchableOpacity
                    key={a}
                    style={[styles.chip, { backgroundColor: prodArea === a ? palette.accent : palette.surface, borderColor: palette.borderStrong }]}
                    onPress={() => setProdArea(a)}
                  >
                    <Text style={[styles.chipText, { color: prodArea === a ? '#FFFFFF' : palette.textSecondary }]}>{a}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <Text style={[styles.label, { color: palette.textSecondary }]}>Delivery</Text>
              <View style={styles.chipsWrap}>
                <TouchableOpacity
                  style={[styles.chip, { backgroundColor: deliveryType === 'free' ? palette.emerald : palette.surface, borderColor: palette.borderStrong }]}
                  onPress={() => setDeliveryType('free')}
                >
                  <Text style={[styles.chipText, { color: deliveryType === 'free' ? '#FFFFFF' : palette.textSecondary }]}>Free Delivery</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.chip, { backgroundColor: deliveryType === 'flat' ? palette.primary : palette.surface, borderColor: palette.borderStrong }]}
                  onPress={() => setDeliveryType('flat')}
                >
                  <Text style={[styles.chipText, { color: deliveryType === 'flat' ? palette.primaryFg : palette.textSecondary }]}>Flat Fee</Text>
                </TouchableOpacity>
              </View>
              {deliveryType === 'flat' && (
                <TextInput style={[styles.input, { backgroundColor: palette.surface, borderColor: palette.borderStrong, color: palette.text }]} value={deliveryFee} onChangeText={setDeliveryFee} keyboardType="number-pad" placeholder="Delivery fee (KES)" placeholderTextColor={palette.textMuted} />
              )}
              <TouchableOpacity
                style={[styles.primaryBtn, { backgroundColor: palette.accent }]}
                onPress={handlePublishProduct}
              >
                <Text style={[styles.primaryBtnText, { color: '#FFFFFF' }]}>
                  Publish to Shop
                </Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollPad: { padding: Spacing.lg, paddingBottom: 110 },
  heroCard: {
    borderRadius: Radii.xl,
    padding: Spacing.lg,
    borderWidth: 1,
    marginBottom: Spacing.md,
  },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: Spacing.md },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { fontSize: 19, fontWeight: '900' },
  roleLabel: { fontSize: 12, fontWeight: '700' },
  walletStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderRadius: Radii.md,
    borderWidth: 1,
    padding: Spacing.md,
  },
  walletLabel: { fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  walletAmount: { fontSize: 20, fontWeight: '900', marginTop: 2 },
  statsRow: { flexDirection: 'row', gap: 8, marginBottom: Spacing.lg },
  statBox: {
    flex: 1,
    borderRadius: Radii.md,
    paddingVertical: Spacing.md,
    alignItems: 'center',
    borderWidth: 1,
  },
  statNum: { fontSize: 18, fontWeight: '900' },
  statLabel: { fontSize: 11, fontWeight: '600' },
  sectionTitle: { fontSize: 12, fontWeight: '800', marginBottom: 8 },
  rolePill: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: Radii.pill,
    borderWidth: 1,
    marginRight: 8,
  },
  rolePillText: { fontSize: 12, fontWeight: '700' },
  card: {
    borderRadius: Radii.xl,
    padding: Spacing.lg,
    borderWidth: 1,
    marginBottom: Spacing.md,
  },
  cardTitle: { fontSize: 15, fontWeight: '800', marginBottom: 4 },
  cardSub: { fontSize: 12, marginBottom: Spacing.md, lineHeight: 18 },
  progressTrack: {
    height: 10,
    borderRadius: 5,
    overflow: 'hidden',
    marginBottom: Spacing.md,
  },
  progressFill: { height: '100%' },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: Radii.pill,
    marginTop: 4,
  },
  primaryBtnText: { fontSize: 14, fontWeight: '800' },
  payoutRow: { flexDirection: 'row', gap: 8, marginBottom: Spacing.md },
  payoutBtn: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  payoutText: { fontSize: 13, fontWeight: '700' },
  savedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    borderTopWidth: 1,
  },
  savedName: { fontSize: 13, fontWeight: '800' },
  savedMeta: { fontSize: 11 },
  escrowItem: { paddingVertical: 10, borderTopWidth: 1 },
  escrowItemTitle: { fontSize: 13, fontWeight: '800' },
  escrowItemMeta: { fontSize: 12, marginTop: 2 },
  verifyRow: { flexDirection: 'row', gap: 8, marginTop: 8 },
  pinInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: Radii.md,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
  },
  verifyBtn: { paddingHorizontal: 14, justifyContent: 'center', borderRadius: Radii.md },
  verifyBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  availRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderTopWidth: 1,
  },
  availName: { fontSize: 13, fontWeight: '700' },
  availMeta: { fontSize: 11 },
  availBtn: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: Radii.pill },
  availBtnText: { fontSize: 11, fontWeight: '800' },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 13,
    borderTopWidth: 1,
  },
  settingLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  settingTitle: { fontSize: 14, fontWeight: '700' },
  settingSub: { fontSize: 11 },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: Radii.pill,
    marginTop: Spacing.md,
  },
  logoutText: { fontSize: 14, fontWeight: '800' },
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
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  modalTitle: { fontSize: 19, fontWeight: '900' },
  label: { fontSize: 12, fontWeight: '700', marginBottom: 6, marginTop: 4 },
  input: {
    borderWidth: 1,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    fontSize: 14,
    marginBottom: Spacing.sm,
  },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: Spacing.sm },
  chip: {
    paddingVertical: 6,
    paddingHorizontal: 11,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  chipText: { fontSize: 12, fontWeight: '700' },
  checkRow: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', marginVertical: Spacing.sm },
  checkText: { flex: 1, fontSize: 12, lineHeight: 17 },
});
