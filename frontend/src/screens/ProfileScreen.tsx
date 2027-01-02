import React, { useState } from 'react';
import {
  Alert,
  Modal,
  ScrollView,
  Share,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import * as Updates from 'expo-updates';
import { LinearGradient } from 'expo-linear-gradient';
import { AppHeader } from '../components/AppHeader';
import { getPhotosForListing } from '../components/AutoImageCarousel';
import { Badge } from '../components/Badge';
import {
  AMENITIES_LIST,
  NAIROBI_AREAS,
  ROLE_META,
  UNIT_TYPES,
} from '../data/mockData';
import { AddListingWizard } from '../components/AddListingWizard';
import { ProfileSubpageKey, ProfileSubpages } from '../components/ProfileSubpages';
import { mockAdapter } from '../services/mockAdapter';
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

type ProfileTab = 'posted' | 'activity' | 'saved' | 'starred' | 'following' | 'groups';

const BANNER_PRESETS: { id: string; colors: readonly [string, string] }[] = [
  { id: 'violet_teal', colors: ['#A855F7', '#14B8A6'] },
  { id: 'sunset', colors: ['#F97316', '#EC4899'] },
  { id: 'ocean', colors: ['#0284C7', '#059669'] },
  { id: 'obsidian', colors: ['#1E293B', '#4F46E5'] },
];

export const ProfileScreen: React.FC = () => {
  const {
    themeMode,
    palette,
    toggleTheme,
    userName,
    setUserName,
    userPhone,
    setUserPhone,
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
    products,
    bookings,
    orders,
    toggleAvailability,
    releaseCheckInPin,
    confirmDeliveryCode,
    addListing,
    addProduct,
    isGuest,
    dataSaver,
    toggleDataSaver,
    activatedRoles,
    activateRole,
    userSettings,
    updateUserSettings,
  } = useNexa();

  const isScout = role === 'scout';
  const isHost = role === 'host';
  const isAirbnb = role === 'airbnb_host';
  const isMerchant = role === 'merchant';
  const isFundi = role === 'fundi_crew';
  const isCreator = isScout || isHost || isAirbnb || isMerchant || isFundi;
  const meta = ROLE_META[role];

  const [pinDrafts, setPinDrafts] = useState<Record<string, string>>({});
  const [showWizard, setShowWizard] = useState(false);
  const [showAddListing, setShowAddListing] = useState(false);
  const [showAddProduct, setShowAddProduct] = useState(false);
  const [showSettingsSheet, setShowSettingsSheet] = useState(false);
  const [showEditProfileModal, setShowEditProfileModal] = useState(false);
  const [activeSubpage, setActiveSubpage] = useState<ProfileSubpageKey>(null);
  const [settingsQuery, setSettingsQuery] = useState('');
  const [updateBusy, setUpdateBusy] = useState(false);
  const [updateStatus, setUpdateStatus] = useState('v2.0.0 · Tap to check for updates');

  const openSubpage = (key: ProfileSubpageKey) => {
    setShowSettingsSheet(false);
    setActiveSubpage(key);
  };

  const handleCheckForUpdates = async () => {
    if (!Updates.isEnabled) {
      setUpdateStatus('v2.0.0 · Updates active in built APK/Play Store app');
      Alert.alert('App Updates', 'Over-the-air updates run inside built APK or Play Store releases.');
      return;
    }
    setUpdateBusy(true);
    setUpdateStatus('Checking for updates...');
    try {
      const check = await Updates.checkForUpdateAsync();
      if (!check.isAvailable) {
        setUpdateStatus('v2.0.0 · Up to date');
        Alert.alert('Up to date', 'You already have the latest Nexa Hub update.');
        return;
      }
      setUpdateStatus('Downloading update...');
      await Updates.fetchUpdateAsync();
      setUpdateStatus('Update ready · Restart to apply');
      Alert.alert('Update Ready', 'Restart Nexa Hub now to apply the latest update?', [
        { text: 'Later', style: 'cancel' },
        { text: 'Restart Now', onPress: () => void Updates.reloadAsync() },
      ]);
    } catch {
      setUpdateStatus('v2.0.0 · Update check failed');
      Alert.alert('Update Check Failed', 'Check your internet connection and try again.');
    } finally {
      setUpdateBusy(false);
    }
  };

  // Read persisted profile, notification & privacy fields directly from UserSettings
  const { username, bio, homeArea, avatarUri, bannerUri, bannerPresetId } = userSettings.account;
  const { bookings: pushBookings, chats: pushChats, offers: pushOffers } = userSettings.notifications;
  const { privateProfile, allowMessagesFrom: allowMsgRequests } = userSettings.privacy;

  // Ephemeral modal drafts (committed to UserSettings on Save)
  const [usernameDraft, setUsernameDraft] = useState(username);
  const [nameDraft, setNameDraft] = useState(userName);
  const [phoneDraft, setPhoneDraft] = useState(userPhone);
  const [bioDraft, setBioDraft] = useState(bio);
  const [areaDraft, setAreaDraft] = useState<BroadArea>(homeArea);
  const [avatarDraft, setAvatarDraft] = useState<string | null>(avatarUri);
  const [bannerDraft, setBannerDraft] = useState<string | null>(bannerUri);
  const [bannerPresetDraft, setBannerPresetDraft] = useState<string>(bannerPresetId);

  // Active profile content tab
  const [activeTab, setActiveTab] = useState<ProfileTab>(isCreator ? 'posted' : 'saved');
  const effectiveTab: ProfileTab =
    !isCreator && (activeTab === 'posted' || activeTab === 'activity')
      ? 'saved'
      : isCreator && (activeTab === 'starred' || activeTab === 'following' || activeTab === 'groups')
      ? 'posted'
      : activeTab;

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

  const savedListings = listings.filter((l) => savedIds.includes(l.id));
  const starredListings = listings.filter((l) => starredIds.includes(l.id));
  const handleSlug = `@${username.replace(/^@/, '') || 'nexauser'}`;

  const q = settingsQuery.trim().toLowerCase();
  const matchesSetting = (...terms: string[]) =>
    !q || terms.some((t) => t.toLowerCase().includes(q));

  const openEditProfile = () => {
    setNameDraft(userName);
    setUsernameDraft(username);
    setPhoneDraft(userPhone);
    setBioDraft(bio);
    setAreaDraft(homeArea);
    setAvatarDraft(avatarUri);
    setBannerDraft(bannerUri);
    setBannerPresetDraft(bannerPresetId);
    setShowSettingsSheet(false);
    setShowEditProfileModal(true);
  };

  const pickProfileImage = async (target: 'avatar' | 'banner') => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(
        'Photo Permission Needed',
        'Allow gallery access in your phone settings to upload a photo.'
      );
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: target === 'avatar' ? [1, 1] : [16, 6],
      quality: 0.85,
    });
    if (!result.canceled && result.assets[0]?.uri) {
      if (target === 'avatar') setAvatarDraft(result.assets[0].uri);
      else setBannerDraft(result.assets[0].uri);
    }
  };

  const handleSaveProfile = () => {
    const cleanUser = usernameDraft.trim().toLowerCase().replace(/[^a-z0-9._]/g, '');
    updateUserSettings({
      account: {
        name: nameDraft.trim() || userName,
        phone: phoneDraft.trim() || userPhone,
        username: cleanUser || username,
        bio: bioDraft.trim(),
        homeArea: areaDraft,
        avatarUri: avatarDraft,
        bannerUri: bannerDraft,
        bannerPresetId: bannerPresetDraft,
      },
    });
    setShowEditProfileModal(false);
  };

  const handleShareProfile = async () => {
    const text = `${userName} (${handleSlug}) • ${meta.label}\n${homeArea}, Nairobi • on Nexa Hub`;
    try {
      await Share.share({ message: text });
    } catch {
      Alert.alert('Share Profile', text);
    }
  };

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
      ownerHandle: handleSlug,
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

  const roles: UserRole[] = ['seeker', 'scout', 'merchant', 'fundi_crew', 'host', 'airbnb_host'];
  const isDark = palette.mode === 'dark';
  const bgGradient: readonly [string, string, string] = [palette.bg, palette.bg, palette.bg];
  const selectedPreset =
    BANNER_PRESETS.find((p) => p.id === bannerPresetId) || BANNER_PRESETS[0];
  const coverGradient: readonly [string, string] = isDark && bannerPresetId === 'violet_teal'
    ? ['#1E293B', '#0F172A']
    : selectedPreset.colors;
  const drawerBg = palette.bg;
  const profileAccent = palette.accent;

  const stats = isCreator
    ? [
        { num: isMerchant ? products.length : listings.length, label: isMerchant ? 'Products' : 'Listings', tab: 'posted' as ProfileTab },
        { num: bookings.length + orders.length, label: 'Active', tab: 'activity' as ProfileTab },
        { num: savedIds.length, label: 'Saved', tab: 'saved' as ProfileTab },
        { num: followingIds.length, label: 'Following', tab: 'saved' as ProfileTab },
      ]
    : [
        { num: savedIds.length, label: 'Saved', tab: 'saved' as ProfileTab },
        { num: starredIds.length, label: 'Starred', tab: 'starred' as ProfileTab },
        { num: followingIds.length, label: 'Following', tab: 'following' as ProfileTab },
        { num: joinedCommunityIds.length, label: 'Groups', tab: 'groups' as ProfileTab },
      ];

  const tabs: { key: ProfileTab; label: string; icon: keyof typeof Ionicons.glyphMap }[] = isCreator
    ? [
        { key: 'posted', label: isMerchant ? 'Products' : 'Posted', icon: 'grid-outline' },
        { key: 'activity', label: 'Activity', icon: 'pulse-outline' },
        { key: 'saved', label: 'Saved', icon: 'bookmark-outline' },
      ]
    : [
        { key: 'saved', label: 'Saved', icon: 'bookmark-outline' },
        { key: 'starred', label: 'Starred', icon: 'star-outline' },
        { key: 'following', label: 'Following', icon: 'people-outline' },
        { key: 'groups', label: 'Groups', icon: 'compass-outline' },
      ];

  if (isGuest) {
    return (
      <View
        style={[
          styles.container,
          { backgroundColor: palette.bg, padding: Spacing.xl, justifyContent: 'center' },
        ]}
      >
        <View
          style={{
            backgroundColor: palette.surface,
            borderRadius: Radii.xl,
            borderWidth: 1,
            borderColor: palette.border,
            padding: Spacing.xl,
            alignItems: 'center',
          }}
        >
          <View
            style={{
              width: 56,
              height: 56,
              borderRadius: 28,
              backgroundColor: palette.accentSoft,
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: Spacing.md,
            }}
          >
            <Ionicons name="person-outline" size={26} color={palette.accent} />
          </View>
          <Text style={{ fontSize: 19, fontWeight: '900', color: palette.text, marginBottom: 6 }}>
            Browsing as Guest
          </Text>
          <Text
            style={{
              fontSize: 13.5,
              lineHeight: 20,
              color: palette.textSecondary,
              textAlign: 'center',
              marginBottom: Spacing.lg,
            }}
          >
            Create an account or sign in to save homes, unlock exact locations, book viewings, chat with Scouts, or list properties.
          </Text>
          <TouchableOpacity
            style={[styles.primaryBtn, { width: '100%', backgroundColor: palette.primary }]}
            onPress={() => setStage('auth')}
          >
            <Text style={[styles.primaryBtnText, { color: palette.primaryFg }]}>
              Sign In / Create Account
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <LinearGradient
      colors={bgGradient}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.container}
    >
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollPad}
        showsVerticalScrollIndicator={false}
      >
        {/* Top Bar: Profile | right-side Nexa Logo + two-line Settings/Activity button */}
        <View style={{ marginBottom: Spacing.md }}>
          <AppHeader
            title="Profile"
            eyebrow={meta.short.toUpperCase()}
            rightIcon="reorder-two-outline"
            onRightPress={() => {
              setSettingsQuery('');
              setShowSettingsSheet(true);
            }}
          />
        </View>

        {/* Full-Height Slide-In Settings & Activity Drawer (Instagram + FB + X + Snap structure) */}
        <Modal
          visible={showSettingsSheet}
          animationType="fade"
          transparent
          onRequestClose={() => setShowSettingsSheet(false)}
        >
          <View style={[styles.drawerBackdrop, { backgroundColor: palette.overlay }]}>
            <TouchableOpacity
              style={{ flex: 1 }}
              activeOpacity={1}
              onPress={() => setShowSettingsSheet(false)}
            />
            <View
              style={[
                styles.drawerPanel,
                { backgroundColor: drawerBg, borderLeftColor: palette.border },
              ]}
            >
              <View style={styles.drawerHeader}>
                <Text style={[styles.modalTitle, { color: palette.text }]}>
                  Settings & Activity
                </Text>
                <TouchableOpacity onPress={() => setShowSettingsSheet(false)}>
                  <Ionicons name="close-circle" size={28} color={palette.textMuted} />
                </TouchableOpacity>
              </View>

              {/* Search Settings bar (Instagram style) */}
              <View
                style={[
                  styles.searchBox,
                  { backgroundColor: palette.surface, borderColor: palette.border },
                ]}
              >
                <Ionicons name="search-outline" size={16} color={palette.textMuted} />
                <TextInput
                  style={[styles.searchInput, { color: palette.text }]}
                  value={settingsQuery}
                  onChangeText={setSettingsQuery}
                  placeholder="Search settings, privacy, wallet..."
                  placeholderTextColor={palette.textMuted}
                />
                {settingsQuery.length > 0 && (
                  <TouchableOpacity onPress={() => setSettingsQuery('')}>
                    <Ionicons name="close-circle" size={16} color={palette.textMuted} />
                  </TouchableOpacity>
                )}
              </View>

              <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingBottom: 34 }}
              >
                {/* Wallet right at the top of Settings (balance only -> opens full Wallet page) */}
                {matchesSetting('wallet', 'balance', 'payout', 'm-pesa', 'money', 'deposit', 'withdraw') && (
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel={`Open Nexa Wallet, balance ${formatKES(walletBalance)}`}
                    style={[
                      styles.drawerWalletCard,
                      {
                        backgroundColor: palette.surface,
                        borderColor: palette.border,
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                      },
                    ]}
                    onPress={() => openSubpage('wallet')}
                  >
                    <View>
                      <Text style={[styles.walletLabel, { color: palette.textMuted }]}>
                        NEXA WALLET BALANCE
                      </Text>
                      <Text style={[styles.walletAmount, { color: palette.text }]}>
                        {formatKES(walletBalance)}
                      </Text>
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Text style={{ fontSize: 12.5, fontWeight: '800', color: profileAccent }}>
                        Open
                      </Text>
                      <Ionicons name="chevron-forward" size={18} color={profileAccent} />
                    </View>
                  </TouchableOpacity>
                )}

                {/* 1. ACCOUNTS CENTER (No account-type switching — locked to user's own role) */}
                {matchesSetting('account', 'name', 'phone', 'bio', 'password', 'security', 'device', 'session') && (
                  <>
                    <Text style={[styles.drawerSection, { color: palette.textMuted }]}>
                      ACCOUNTS CENTER
                    </Text>
                    <View
                      style={[
                        styles.card,
                        { backgroundColor: palette.surface, borderColor: palette.border, paddingVertical: 4 },
                      ]}
                    >
                      {matchesSetting('name', 'phone', 'bio', 'area', 'profile', 'account', 'edit', 'photo', 'banner') && (
                        <TouchableOpacity
                          accessibilityRole="button"
                          accessibilityLabel="Edit Profile and Photos"
                          style={[styles.settingRow, { borderTopWidth: 0 }]}
                          onPress={openEditProfile}
                        >
                          <View style={styles.settingLeft}>
                            <Ionicons name="person-circle-outline" size={20} color={profileAccent} />
                            <View style={{ flex: 1 }}>
                              <Text style={[styles.settingTitle, { color: palette.text }]}>
                                Edit Profile & Photos
                              </Text>
                              <Text style={[styles.settingSub, { color: palette.textSecondary }]} numberOfLines={1}>
                                {userName} • {handleSlug} • {homeArea}
                              </Text>
                            </View>
                          </View>
                          <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
                        </TouchableOpacity>
                      )}

                      {matchesSetting('password', 'security', '2fa', 'otp', 'login') && (
                        <TouchableOpacity
                          accessibilityRole="button"
                          accessibilityLabel="Password and Security"
                          style={[styles.settingRow, { borderTopColor: palette.border }]}
                          onPress={() => openSubpage('security')}
                        >
                          <View style={styles.settingLeft}>
                            <Ionicons name="lock-closed-outline" size={19} color={palette.textSecondary} />
                            <View>
                              <Text style={[styles.settingTitle, { color: palette.text }]}>
                                Password & Security
                              </Text>
                              <Text style={[styles.settingSub, { color: palette.textMuted }]}>
                                Phone OTP • Google OAuth • Role locked
                              </Text>
                            </View>
                          </View>
                          <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
                        </TouchableOpacity>
                      )}

                      {matchesSetting('device', 'session', 'logged in', 'security') && (
                        <TouchableOpacity
                          accessibilityRole="button"
                          accessibilityLabel="Linked Devices and Sessions"
                          style={[styles.settingRow, { borderTopColor: palette.border }]}
                          onPress={() => openSubpage('devices')}
                        >
                          <View style={styles.settingLeft}>
                            <Ionicons name="phone-portrait-outline" size={19} color={palette.textSecondary} />
                            <Text style={[styles.settingTitle, { color: palette.text }]}>
                              Linked Devices & Sessions
                            </Text>
                          </View>
                          <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
                        </TouchableOpacity>
                      )}
                    </View>
                  </>
                )}

                {/* 2. HOW YOU USE NEXA (Your Activity, Notifications, Theme, Data) */}
                {matchesSetting('activity', 'saved', 'theme', 'dark', 'mode', 'notification', 'push', 'alert', 'data', 'saver', 'welcome') && (
                  <>
                    <Text style={[styles.drawerSection, { color: palette.textMuted }]}>
                      HOW YOU USE NEXA
                    </Text>
                    <View
                      style={[
                        styles.card,
                        { backgroundColor: palette.surface, borderColor: palette.border, paddingVertical: 4 },
                      ]}
                    >
                      {matchesSetting('activity', 'saved', 'order', 'booking') && (
                        <View style={[styles.settingRow, { borderTopWidth: 0 }]}>
                          <View style={styles.settingLeft}>
                            <Ionicons name="time-outline" size={19} color={palette.textSecondary} />
                            <Text style={[styles.settingTitle, { color: palette.text }]}>
                              Your Activity
                            </Text>
                          </View>
                          <Text style={[styles.settingSub, { color: profileAccent, fontWeight: '800' }]}>
                            {savedIds.length} saved • {bookings.length + orders.length} active
                          </Text>
                        </View>
                      )}

                      {matchesSetting('theme', 'dark', 'mode', 'display', 'light') && (
                        <View style={[styles.settingRow, { borderTopColor: palette.border }]}>
                          <View style={styles.settingLeft}>
                            <Ionicons
                              name={themeMode === 'dark' ? 'moon' : 'sunny'}
                              size={19}
                              color={palette.accent}
                            />
                            <Text style={[styles.settingTitle, { color: palette.text }]}>
                              Dark Mode
                            </Text>
                          </View>
                          <Switch
                            value={themeMode === 'dark'}
                            onValueChange={toggleTheme}
                            trackColor={{ false: palette.borderStrong, true: profileAccent }}
                          />
                        </View>
                      )}

                      {matchesSetting('notification', 'push', 'alert', 'booking') && (
                        <View style={[styles.settingRow, { borderTopColor: palette.border }]}>
                          <View style={styles.settingLeft}>
                            <Ionicons name="notifications-outline" size={19} color={palette.textSecondary} />
                            <Text style={[styles.settingTitle, { color: palette.text }]}>
                              Bookings & PIN Alerts
                            </Text>
                          </View>
                          <Switch
                            value={pushBookings}
                            onValueChange={(v) => updateUserSettings({ notifications: { bookings: v } })}
                            trackColor={{ false: palette.borderStrong, true: profileAccent }}
                          />
                        </View>
                      )}

                      {matchesSetting('notification', 'chat', 'message') && (
                        <View style={[styles.settingRow, { borderTopColor: palette.border }]}>
                          <View style={styles.settingLeft}>
                            <Ionicons name="chatbubble-ellipses-outline" size={19} color={palette.textSecondary} />
                            <Text style={[styles.settingTitle, { color: palette.text }]}>
                              Chat Notifications
                            </Text>
                          </View>
                          <Switch
                            value={pushChats}
                            onValueChange={(v) => updateUserSettings({ notifications: { chats: v } })}
                            trackColor={{ false: palette.borderStrong, true: profileAccent }}
                          />
                        </View>
                      )}

                      {matchesSetting('offer', 'deal', 'promo', 'alert') && (
                        <View style={[styles.settingRow, { borderTopColor: palette.border }]}>
                          <View style={styles.settingLeft}>
                            <Ionicons name="pricetag-outline" size={19} color={palette.textSecondary} />
                            <Text style={[styles.settingTitle, { color: palette.text }]}>
                              Offers & Deal Alerts{!mockAdapter.notifications.isOsPushConnected ? ' (saved on phone)' : ''}
                            </Text>
                          </View>
                          <Switch
                            value={pushOffers}
                            onValueChange={(v) => updateUserSettings({ notifications: { offers: v } })}
                            trackColor={{ false: palette.borderStrong, true: profileAccent }}
                          />
                        </View>
                      )}

                      {matchesSetting('data', 'saver', 'media', 'bandwidth') && (
                        <View style={[styles.settingRow, { borderTopColor: palette.border }]}>
                          <View style={styles.settingLeft}>
                            <Ionicons name="cellular-outline" size={19} color={palette.textSecondary} />
                            <View>
                              <Text style={[styles.settingTitle, { color: palette.text }]}>
                                Data Saver
                              </Text>
                              <Text style={[styles.settingSub, { color: palette.textMuted }]}>
                                Lighter previews on mobile data
                              </Text>
                            </View>
                          </View>
                          <Switch
                            value={dataSaver}
                            onValueChange={toggleDataSaver}
                            trackColor={{ false: palette.borderStrong, true: profileAccent }}
                          />
                        </View>
                      )}

                      {matchesSetting('welcome', 'walkthrough', 'tour') && (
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
                      )}
                    </View>
                  </>
                )}

                {/* 3. WHO CAN SEE & INTERACT (IG / FB / Snapchat Privacy) */}
                {matchesSetting('privacy', 'private', 'block', 'message', 'location', 'who can') && (
                  <>
                    <Text style={[styles.drawerSection, { color: palette.textMuted }]}>
                      WHO CAN SEE & INTERACT
                    </Text>
                    <View
                      style={[
                        styles.card,
                        { backgroundColor: palette.surface, borderColor: palette.border, paddingVertical: 4 },
                      ]}
                    >
                      {matchesSetting('private', 'privacy', 'account') && (
                        <View style={[styles.settingRow, { borderTopWidth: 0 }]}>
                          <View style={styles.settingLeft}>
                            <Ionicons name="eye-off-outline" size={19} color={palette.textSecondary} />
                            <Text style={[styles.settingTitle, { color: palette.text }]}>
                              Private Profile
                            </Text>
                          </View>
                          <Switch
                            value={privateProfile}
                            onValueChange={(v) => updateUserSettings({ privacy: { privateProfile: v } })}
                            trackColor={{ false: palette.borderStrong, true: profileAccent }}
                          />
                        </View>
                      )}

                      {matchesSetting('message', 'chat', 'who can', 'interact') && (
                        <TouchableOpacity
                          style={[styles.settingRow, { borderTopColor: palette.border }]}
                          onPress={() =>
                            updateUserSettings({
                              privacy: {
                                allowMessagesFrom:
                                  allowMsgRequests === 'Everyone' ? 'Verified Only' : 'Everyone',
                              },
                            })
                          }
                        >
                          <View style={styles.settingLeft}>
                            <Ionicons name="mail-outline" size={19} color={palette.textSecondary} />
                            <Text style={[styles.settingTitle, { color: palette.text }]}>
                              Who Can Message Me
                            </Text>
                          </View>
                          <Text style={[styles.settingSub, { color: profileAccent, fontWeight: '700' }]}>
                            {allowMsgRequests}
                          </Text>
                        </TouchableOpacity>
                      )}

                      {matchesSetting('location', 'gps', 'privacy', 'address') && (
                        <TouchableOpacity
                          style={[styles.settingRow, { borderTopColor: palette.border }]}
                          onPress={() =>
                            Alert.alert(
                              'Location Privacy',
                              'Exact plot addresses and caretaker numbers stay hidden until unlocked or booked. Only broad areas (e.g. Githurai 44) are shown publicly.'
                            )
                          }
                        >
                          <View style={styles.settingLeft}>
                            <Ionicons name="location-outline" size={19} color={palette.emerald} />
                            <View>
                              <Text style={[styles.settingTitle, { color: palette.text }]}>
                                Location Privacy
                              </Text>
                              <Text style={[styles.settingSub, { color: palette.emerald }]}>
                                Exact address hidden by default
                              </Text>
                            </View>
                          </View>
                          <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
                        </TouchableOpacity>
                      )}

                      {matchesSetting('block', 'restricted', 'report') && (
                        <TouchableOpacity
                          style={[styles.settingRow, { borderTopColor: palette.border }]}
                          onPress={() =>
                            Alert.alert('Blocked Accounts', 'You have 0 blocked accounts.')
                          }
                        >
                          <View style={styles.settingLeft}>
                            <Ionicons name="ban-outline" size={19} color={palette.textSecondary} />
                            <Text style={[styles.settingTitle, { color: palette.text }]}>
                              Blocked Accounts
                            </Text>
                          </View>
                          <Text style={[styles.settingSub, { color: palette.textMuted }]}>0</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  </>
                )}

                {/* 4. HELP, SUPPORT & LEGAL */}
                {matchesSetting('help', 'support', 'dispute', 'privacy', 'policy', 'terms', 'legal', 'earb', 'cbk', 'compliance') && (
                  <>
                    <Text style={[styles.drawerSection, { color: palette.textMuted }]}>
                      ACCESSIBILITY, HELP &amp; LEGAL
                    </Text>
                    <View
                      style={[
                        styles.card,
                        { backgroundColor: palette.surface, borderColor: palette.border, paddingVertical: 4 },
                      ]}
                    >
                      {matchesSetting('accessibility', 'font', 'text', 'screen reader', 'talkback', 'voiceover', 'contrast') && (
                        <TouchableOpacity
                          accessibilityRole="button"
                          accessibilityLabel="Open Accessibility settings"
                          style={[styles.settingRow, { borderTopWidth: 0 }]}
                          onPress={() => openSubpage('accessibility')}
                        >
                          <View style={styles.settingLeft}>
                            <Ionicons name="accessibility-outline" size={19} color={profileAccent} />
                            <Text style={[styles.settingTitle, { color: palette.text }]}>
                              Accessibility
                            </Text>
                          </View>
                          <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
                        </TouchableOpacity>
                      )}

                      {matchesSetting('help', 'support', 'dispute', 'report') && (
                        <TouchableOpacity
                          accessibilityRole="button"
                          accessibilityLabel="Open Help Center and Disputes"
                          style={[styles.settingRow, { borderTopColor: palette.border }]}
                          onPress={() => openSubpage('help')}
                        >
                          <View style={styles.settingLeft}>
                            <Ionicons name="help-buoy-outline" size={19} color={palette.textSecondary} />
                            <Text style={[styles.settingTitle, { color: palette.text }]}>
                              Help Center &amp; Disputes
                            </Text>
                          </View>
                          <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
                        </TouchableOpacity>
                      )}

                      {matchesSetting('privacy', 'policy', 'data', 'dpa') && (
                        <TouchableOpacity
                          accessibilityRole="button"
                          accessibilityLabel="Open Privacy Policy"
                          style={[styles.settingRow, { borderTopColor: palette.border }]}
                          onPress={() => openSubpage('privacy')}
                        >
                          <View style={styles.settingLeft}>
                            <Ionicons name="shield-outline" size={19} color={palette.textSecondary} />
                            <Text style={[styles.settingTitle, { color: palette.text }]}>
                              Privacy Policy
                            </Text>
                          </View>
                          <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
                        </TouchableOpacity>
                      )}

                      {matchesSetting('terms', 'fees', 'service') && (
                        <TouchableOpacity
                          accessibilityRole="button"
                          accessibilityLabel="Open Terms and Fee Schedule"
                          style={[styles.settingRow, { borderTopColor: palette.border }]}
                          onPress={() => openSubpage('terms')}
                        >
                          <View style={styles.settingLeft}>
                            <Ionicons name="document-text-outline" size={19} color={palette.textSecondary} />
                            <Text style={[styles.settingTitle, { color: palette.text }]}>
                              Terms &amp; Fee Schedule
                            </Text>
                          </View>
                          <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
                        </TouchableOpacity>
                      )}

                      {matchesSetting('refund', 'dispute', 'cancel', 'money back') && (
                        <TouchableOpacity
                          accessibilityRole="button"
                          accessibilityLabel="Open Refund Policy"
                          style={[styles.settingRow, { borderTopColor: palette.border }]}
                          onPress={() => openSubpage('refund')}
                        >
                          <View style={styles.settingLeft}>
                            <Ionicons name="refresh-circle-outline" size={19} color={palette.textSecondary} />
                            <Text style={[styles.settingTitle, { color: palette.text }]}>
                              Refund Policy
                            </Text>
                          </View>
                          <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
                        </TouchableOpacity>
                      )}

                      {matchesSetting('cookie', 'storage', 'tracker', 'privacy') && (
                        <TouchableOpacity
                          accessibilityRole="button"
                          accessibilityLabel="Open Cookie and Storage Policy"
                          style={[styles.settingRow, { borderTopColor: palette.border }]}
                          onPress={() => openSubpage('cookies')}
                        >
                          <View style={styles.settingLeft}>
                            <Ionicons name="layers-outline" size={19} color={palette.textSecondary} />
                            <Text style={[styles.settingTitle, { color: palette.text }]}>
                              Cookie &amp; Storage Policy
                            </Text>
                          </View>
                          <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
                        </TouchableOpacity>
                      )}

                      {matchesSetting('verification', 'legal', 'compliance', 'earb', 'cbk') && (
                        <TouchableOpacity
                          accessibilityRole="button"
                          accessibilityLabel="Open Verification and Legal Notice"
                          style={[styles.settingRow, { borderTopColor: palette.border }]}
                          onPress={() => openSubpage('legal')}
                        >
                          <View style={styles.settingLeft}>
                            <Ionicons name="information-circle-outline" size={19} color={palette.textSecondary} />
                            <Text style={[styles.settingTitle, { color: palette.text }]}>
                              Verification &amp; Legal Notice
                            </Text>
                          </View>
                          <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
                        </TouchableOpacity>
                      )}
                    </View>
                  </>
                )}

                {matchesSetting('update', 'version', 'download', 'ota', 'app') && (
                  <View
                    style={{
                      borderRadius: Radii.lg,
                      borderWidth: 1,
                      overflow: 'hidden',
                      backgroundColor: palette.surface,
                      borderColor: palette.border,
                      marginBottom: Spacing.sm,
                    }}
                  >
                    <TouchableOpacity
                      accessibilityRole="button"
                      accessibilityLabel="Check for App Updates"
                      disabled={updateBusy}
                      style={[styles.settingRow, { borderTopWidth: 0, opacity: updateBusy ? 0.65 : 1 }]}
                      onPress={() => void handleCheckForUpdates()}
                    >
                      <View style={styles.settingLeft}>
                        <Ionicons name="cloud-download-outline" size={19} color={profileAccent} />
                        <View>
                          <Text style={[styles.settingTitle, { color: palette.text }]}>
                            {updateBusy ? 'Updating...' : 'Check for App Updates'}
                          </Text>
                          <Text style={[styles.settingSub, { color: palette.textMuted }]}>
                            {updateStatus}
                          </Text>
                        </View>
                      </View>
                      <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
                    </TouchableOpacity>
                  </View>
                )}

                {/* 5. LOGIN & DANGER ZONE */}
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="Log out"
                  style={[styles.logoutBtn, { backgroundColor: palette.dangerSoft }]}
                  onPress={() => {
                    setShowSettingsSheet(false);
                    logout();
                  }}
                >
                  <Ionicons name="log-out-outline" size={18} color={palette.danger} />
                  <Text style={[styles.logoutText, { color: palette.danger }]}>Log Out</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="Delete Account and Data"
                  style={{ alignItems: 'center', paddingVertical: 12 }}
                  onPress={() => openSubpage('delete_account')}
                >
                  <Text style={{ fontSize: 12, fontWeight: '700', color: palette.textMuted }}>
                    Delete Account &amp; Data
                  </Text>
                </TouchableOpacity>
              </ScrollView>
            </View>
          </View>
        </Modal>

        {/* Social-Grade Profile Header Card (X/FB Banner + IG Avatar + Bio + Stats + Actions) */}
        <View
          style={[
            styles.profileHero,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          {/* Cover Banner (tappable to open Edit Profile) */}
          <TouchableOpacity activeOpacity={0.9} onPress={openEditProfile}>
            {bannerUri ? (
              <View style={styles.coverBanner}>
                <Image
                  source={{ uri: bannerUri }}
                  style={StyleSheet.absoluteFill}
                  contentFit="cover"
                />
                <View style={styles.coverBadge}>
                  <Ionicons name={meta.icon as keyof typeof Ionicons.glyphMap} size={12} color="#FFFFFF" />
                  <Text style={styles.coverBadgeText}>{meta.short}</Text>
                </View>
              </View>
            ) : (
              <LinearGradient
                colors={coverGradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.coverBanner}
              >
                <View style={styles.coverBadge}>
                  <Ionicons name={meta.icon as keyof typeof Ionicons.glyphMap} size={12} color="#FFFFFF" />
                  <Text style={styles.coverBadgeText}>{meta.short}</Text>
                </View>
              </LinearGradient>
            )}
          </TouchableOpacity>

          <View style={styles.profileBody}>
            {/* Overlapping Avatar + Quick Stats */}
            <View style={styles.avatarStatsRow}>
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={openEditProfile}
                style={[
                  styles.avatarLarge,
                  { backgroundColor: palette.accentSoft, borderColor: palette.surface },
                ]}
              >
                {avatarUri ? (
                  <Image
                    source={{ uri: avatarUri }}
                    style={{ width: '100%', height: '100%', borderRadius: 34 }}
                    contentFit="cover"
                  />
                ) : (
                  <Ionicons
                    name={meta.icon as keyof typeof Ionicons.glyphMap}
                    size={30}
                    color={profileAccent}
                  />
                )}
                <View style={[styles.onlineDot, { backgroundColor: palette.emerald, borderColor: palette.surface }]} />
              </TouchableOpacity>

              <View style={styles.inlineStats}>
                {stats.map((st) => (
                  <TouchableOpacity
                    key={st.label}
                    style={styles.inlineStatItem}
                    onPress={() => setActiveTab(st.tab)}
                  >
                    <Text style={[styles.statNum, { color: palette.text }]}>{st.num}</Text>
                    <Text style={[styles.statLabel, { color: palette.textSecondary }]}>
                      {st.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Name, Handle, Bio, Location & Joined */}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 }}>
              <Text style={[styles.name, { color: palette.text }]}>{userName}</Text>
              <Ionicons name="checkmark-circle" size={16} color={profileAccent} />
            </View>
            <Text style={[styles.handleText, { color: palette.textMuted }]}>
              {handleSlug} • {meta.label}
            </Text>
            <Text style={[styles.bioText, { color: palette.textSecondary }]}>{bio}</Text>

            <View style={styles.metaLine}>
              <View style={styles.metaItem}>
                <Ionicons name="location-outline" size={13} color={palette.textMuted} />
                <Text style={[styles.metaItemText, { color: palette.textMuted }]}>{homeArea}</Text>
              </View>
              <View style={styles.metaItem}>
                <Ionicons name="calendar-outline" size={13} color={palette.textMuted} />
                <Text style={[styles.metaItemText, { color: palette.textMuted }]}>Joined 2026</Text>
              </View>
            </View>

            {/* Action Buttons Row (IG / FB / Snap parity) */}
            <View style={styles.actionBtnRow}>
              <TouchableOpacity
                style={[styles.actionBtn, { backgroundColor: profileAccent }]}
                onPress={openEditProfile}
              >
                <Ionicons name="create-outline" size={15} color="#FFFFFF" />
                <Text style={[styles.actionBtnText, { color: '#FFFFFF' }]}>Edit Profile</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.actionBtn,
                  { backgroundColor: palette.bg, borderColor: palette.borderStrong, borderWidth: 1 },
                ]}
                onPress={handleShareProfile}
              >
                <Ionicons name="share-social-outline" size={15} color={palette.text} />
                <Text style={[styles.actionBtnText, { color: palette.text }]}>Share</Text>
              </TouchableOpacity>
              {isCreator && (
                <TouchableOpacity
                  style={[
                    styles.actionIconBtn,
                    { backgroundColor: palette.primary },
                  ]}
                  onPress={() =>
                    setShowWizard(true)
                  }
                >
                  <Ionicons name="add" size={20} color={palette.primaryFg} />
                </TouchableOpacity>
              )}
            </View>
          </View>
        </View>

        {/* Compact Nexa Wallet Balance Card (opens full Wallet page) */}
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={`Open Nexa Wallet, balance ${formatKES(walletBalance)}`}
          style={[
            styles.card,
            {
              backgroundColor: palette.surface,
              borderColor: palette.border,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: Spacing.md,
              paddingVertical: 14,
            },
          ]}
          onPress={() => openSubpage('wallet')}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View
              style={{
                width: 40,
                height: 40,
                borderRadius: 12,
                backgroundColor: palette.accentSoft,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons name="wallet-outline" size={20} color={profileAccent} />
            </View>
            <View>
              <Text style={{ fontSize: 11, fontWeight: '800', color: palette.textMuted, letterSpacing: 0.6 }}>
                NEXA WALLET
              </Text>
              <Text style={{ fontSize: 18, fontWeight: '900', color: palette.text }}>
                {formatKES(walletBalance)}
              </Text>
            </View>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Text style={{ fontSize: 12.5, fontWeight: '800', color: profileAccent }}>
              Open Wallet
            </Text>
            <Ionicons name="chevron-forward" size={18} color={profileAccent} />
          </View>
        </TouchableOpacity>

        {/* Profile Content Tabs Bar (Instagram / X style) */}
        <View
          style={[
            styles.tabsBar,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          {tabs.map((t) => {
            const active = effectiveTab === t.key;
            return (
              <TouchableOpacity
                key={t.key}
                style={[
                  styles.tabItem,
                  active && { borderBottomColor: profileAccent, borderBottomWidth: 2.5 },
                ]}
                onPress={() => setActiveTab(t.key)}
              >
                <Ionicons
                  name={t.icon}
                  size={16}
                  color={active ? profileAccent : palette.textMuted}
                />
                <Text
                  style={[
                    styles.tabLabel,
                    { color: active ? palette.text : palette.textSecondary },
                  ]}
                >
                  {t.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* TAB CONTENT: POSTED (IG-style 2-column visual grid for Scouts/Hosts/Airbnb/Merchants) */}
        {effectiveTab === 'posted' && (isScout || isHost || isAirbnb) && (
          <View style={{ marginBottom: Spacing.md }}>
            <TouchableOpacity
              style={[styles.primaryBtn, { backgroundColor: palette.primary, marginBottom: Spacing.md }]}
              onPress={() => setShowWizard(true)}
            >
              <Ionicons name={isAirbnb ? 'bed-outline' : 'add-circle-outline'} size={18} color={palette.primaryFg} />
              <Text style={[styles.primaryBtnText, { color: palette.primaryFg }]}>
                {isAirbnb ? 'Add Airbnb Stay' : 'Add Plot / Apartment Listing'}
              </Text>
            </TouchableOpacity>

            <View style={styles.photoGrid}>
              {listings.map((l) => {
                const thumbUri = getPhotosForListing(l)[0];
                return (
                  <View
                    key={`grid-${l.id}`}
                    style={[
                      styles.gridTile,
                      { backgroundColor: palette.surface, borderColor: palette.border },
                    ]}
                  >
                    <Image
                      source={{ uri: thumbUri }}
                      style={styles.gridImg}
                      contentFit="cover"
                    />
                    <View style={styles.gridMeta}>
                      <Text style={[styles.savedName, { color: palette.text }]} numberOfLines={1}>
                        {l.buildingName}
                      </Text>
                      <Text style={[styles.savedMeta, { color: palette.textSecondary }]} numberOfLines={1}>
                        {l.broadArea} •{' '}
                        {l.kind === 'airbnb'
                          ? `${formatKES(l.nightlyRate || 0)}/nt`
                          : formatKES(l.units[0]?.monthlyRent || 0)}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>
          </View>
        )}

        {effectiveTab === 'posted' && isMerchant && (
          <View style={{ marginBottom: Spacing.md }}>
            <TouchableOpacity
              style={[styles.primaryBtn, { backgroundColor: palette.primary, marginBottom: Spacing.md }]}
              onPress={() => setShowAddProduct(true)}
            >
              <Ionicons name="add-circle-outline" size={18} color={palette.primaryFg} />
              <Text style={[styles.primaryBtnText, { color: palette.primaryFg }]}>
                Add Product to Shop
              </Text>
            </TouchableOpacity>

            <View style={styles.photoGrid}>
              {products.map((p) => {
                const isImg = p.imageUrl.startsWith('http');
                return (
                  <View
                    key={`mgrid-${p.id}`}
                    style={[
                      styles.gridTile,
                      { backgroundColor: palette.surface, borderColor: palette.border },
                    ]}
                  >
                    <View
                      style={[
                        styles.gridImg,
                        {
                          backgroundColor: isImg ? '#E2E8F0' : p.imageUrl,
                          alignItems: 'center',
                          justifyContent: 'center',
                        },
                      ]}
                    >
                      {isImg ? (
                        <Image
                          source={{ uri: p.imageUrl }}
                          style={{ width: '100%', height: '100%' }}
                          contentFit="cover"
                        />
                      ) : (
                        <Ionicons name="bag-handle-outline" size={28} color="#FFFFFF" />
                      )}
                    </View>
                    <View style={styles.gridMeta}>
                      <Text style={[styles.savedName, { color: palette.text }]} numberOfLines={1}>
                        {p.title}
                      </Text>
                      <Text style={{ fontSize: 12, fontWeight: '800', color: profileAccent }}>
                        {formatKES(p.price)}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>
          </View>
        )}

        {/* TAB CONTENT: ACTIVITY (Scout Progress, Heartbeat, Bookings PINs, Orders Codes) */}
        {effectiveTab === 'activity' && isCreator && (
          <View>
            {isScout && (
              <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
                <Text style={[styles.cardTitle, { color: palette.text }]}>
                  Paid Community Progress
                </Text>
                <Text style={[styles.cardSub, { color: palette.textSecondary }]}>
                  {scoutListingsCount} / 100 verified listings to unlock your {homeArea} Community
                </Text>
                <View style={[styles.progressTrack, { backgroundColor: palette.surfaceMuted }]}>
                  <View
                    style={[
                      styles.progressFill,
                      { width: `${Math.min(100, scoutListingsCount)}%`, backgroundColor: profileAccent },
                    ]}
                  />
                </View>
              </View>
            )}

            {(isScout || isHost) && (
              <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
                <Text style={[styles.cardTitle, { color: palette.text }]}>
                  Availability Heartbeat
                </Text>
                {listings.slice(0, 3).map((l) => (
                  <View key={l.id} style={[styles.availRow, { borderTopColor: palette.border }]}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.availName, { color: palette.text }]}>{l.buildingName}</Text>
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

            {bookings.length > 0 && (
              <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
                <Text style={[styles.cardTitle, { color: palette.text }]}>
                  Home Bookings • Check-In PIN
                </Text>
                {bookings.map((b) => (
                  <View key={b.id} style={[styles.escrowItem, { borderTopColor: palette.border }]}>
                    <Text style={[styles.escrowItemTitle, { color: palette.text }]}>
                      {b.buildingName} ({b.broadArea})
                    </Text>
                    <Text style={[styles.escrowItemMeta, { color: palette.textSecondary }]}>
                      {formatKES(b.amountHeld)} • {b.status.toUpperCase()} • PIN:{' '}
                      <Text style={{ fontWeight: '800', color: palette.accent }}>{b.checkInPin}</Text>
                    </Text>
                    {b.status === 'held' && (
                      <View style={styles.verifyRow}>
                        <TextInput
                          style={[
                            styles.pinInput,
                            { backgroundColor: palette.bg, borderColor: palette.borderStrong, color: palette.text },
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

            {orders.length > 0 && (
              <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
                <Text style={[styles.cardTitle, { color: palette.text }]}>
                  Shop Orders • Delivery Code
                </Text>
                {orders.map((o) => (
                  <View key={o.id} style={[styles.escrowItem, { borderTopColor: palette.border }]}>
                    <Text style={[styles.escrowItemTitle, { color: palette.text }]}>
                      {o.productTitle}
                    </Text>
                    <Text style={[styles.escrowItemMeta, { color: palette.textSecondary }]}>
                      {formatKES(o.totalAmount)} • 50% Reserved: {formatKES(o.reservedAmount)} • Code:{' '}
                      <Text style={{ fontWeight: '800', color: palette.emerald }}>{o.deliveryCode}</Text>
                    </Text>
                    {o.status === 'in_transit' && (
                      <View style={styles.verifyRow}>
                        <TextInput
                          style={[
                            styles.pinInput,
                            { backgroundColor: palette.bg, borderColor: palette.borderStrong, color: palette.text },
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
          </View>
        )}

        {/* TAB CONTENT: SAVED */}
        {effectiveTab === 'saved' && (
          <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
            <Text style={[styles.cardTitle, { color: palette.text }]}>
              Saved Homes ({savedListings.length})
            </Text>
            {savedListings.length === 0 ? (
              <Text style={[styles.cardSub, { color: palette.textSecondary, marginBottom: 0 }]}>
                Tap the bookmark icon on any listing in Home to save it here.
              </Text>
            ) : (
              savedListings.map((l) => (
                <View key={l.id} style={[styles.savedRow, { borderTopColor: palette.border }]}>
                  <Image
                    source={{ uri: getPhotosForListing(l)[0] }}
                    style={styles.postedThumb}
                    contentFit="cover"
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.savedName, { color: palette.text }]}>{l.buildingName}</Text>
                    <Text style={[styles.savedMeta, { color: palette.textSecondary }]}>
                      {l.broadArea} • {l.ownerName}
                    </Text>
                  </View>
                  <Ionicons name="bookmark" size={16} color={profileAccent} />
                </View>
              ))
            )}
          </View>
        )}

        {/* TAB CONTENT: STARRED */}
        {effectiveTab === 'starred' && (
          <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
            <Text style={[styles.cardTitle, { color: palette.text }]}>
              Starred Listings ({starredListings.length})
            </Text>
            {starredListings.length === 0 ? (
              <Text style={[styles.cardSub, { color: palette.textSecondary, marginBottom: 0 }]}>
                Star listings you love to compare them later.
              </Text>
            ) : (
              starredListings.map((l) => (
                <View key={`star-${l.id}`} style={[styles.savedRow, { borderTopColor: palette.border }]}>
                  <Image
                    source={{ uri: getPhotosForListing(l)[0] }}
                    style={styles.postedThumb}
                    contentFit="cover"
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.savedName, { color: palette.text }]}>{l.buildingName}</Text>
                    <Text style={[styles.savedMeta, { color: palette.textSecondary }]}>
                      {l.broadArea} • {l.ownerName}
                    </Text>
                  </View>
                  <Ionicons name="star" size={16} color={palette.accent} />
                </View>
              ))
            )}
          </View>
        )}

        {/* TAB CONTENT: FOLLOWING */}
        {effectiveTab === 'following' && (
          <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
            <Text style={[styles.cardTitle, { color: palette.text }]}>
              Following ({followingIds.length})
            </Text>
            {followingIds.length === 0 ? (
              <Text style={[styles.cardSub, { color: palette.textSecondary, marginBottom: 0 }]}>
                Follow Scouts, Landlords, and Merchants to see their fresh listings first.
              </Text>
            ) : (
              followingIds.map((fid) => (
                <View key={`fol-${fid}`} style={[styles.savedRow, { borderTopColor: palette.border }]}>
                  <View style={[styles.smallAvatar, { backgroundColor: palette.accentSoft }]}>
                    <Ionicons name="person" size={16} color={profileAccent} />
                  </View>
                  <Text style={[styles.savedName, { color: palette.text, flex: 1 }]}>{fid}</Text>
                  <Badge label="Following" tone="muted" small />
                </View>
              ))
            )}
          </View>
        )}

        {/* TAB CONTENT: GROUPS */}
        {effectiveTab === 'groups' && (
          <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
            <Text style={[styles.cardTitle, { color: palette.text }]}>
              Communities & Groups ({joinedCommunityIds.length})
            </Text>
            {joinedCommunityIds.length === 0 ? (
              <Text style={[styles.cardSub, { color: palette.textSecondary, marginBottom: 0 }]}>
                Join local Scout communities from Home to get early room alerts.
              </Text>
            ) : (
              joinedCommunityIds.map((cid) => (
                <View key={`grp-${cid}`} style={[styles.savedRow, { borderTopColor: palette.border }]}>
                  <View style={[styles.smallAvatar, { backgroundColor: palette.emeraldSoft }]}>
                    <Ionicons name="compass" size={16} color={palette.emerald} />
                  </View>
                  <Text style={[styles.savedName, { color: palette.text, flex: 1 }]}>{cid}</Text>
                  <Badge label="Member" tone="emerald" small />
                </View>
              ))
            )}
          </View>
        )}

        {/* Dedicated Full-Screen Edit Profile Modal */}
        <Modal
          visible={showEditProfileModal}
          animationType="slide"
          onRequestClose={() => setShowEditProfileModal(false)}
        >
          <View style={[styles.container, { backgroundColor: palette.bg }]}>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingHorizontal: Spacing.lg,
                paddingTop: 52,
                paddingBottom: 14,
                borderBottomWidth: 1,
                borderBottomColor: palette.border,
                backgroundColor: palette.surface,
              }}
            >
              <TouchableOpacity onPress={() => setShowEditProfileModal(false)}>
                <Text style={{ fontSize: 15, fontWeight: '700', color: palette.textSecondary }}>
                  Cancel
                </Text>
              </TouchableOpacity>
              <Text style={{ fontSize: 16, fontWeight: '900', color: palette.text }}>
                Edit Profile
              </Text>
              <TouchableOpacity onPress={handleSaveProfile}>
                <Text style={{ fontSize: 15, fontWeight: '900', color: profileAccent }}>
                  Save
                </Text>
              </TouchableOpacity>
            </View>

            <ScrollView
              contentContainerStyle={{ paddingBottom: 48 }}
              showsVerticalScrollIndicator={false}
            >
              {/* Banner Editor */}
              <TouchableOpacity
                activeOpacity={0.9}
                onPress={() => pickProfileImage('banner')}
                style={{ height: 140, justifyContent: 'center', alignItems: 'center' }}
              >
                {bannerDraft ? (
                  <Image
                    source={{ uri: bannerDraft }}
                    style={StyleSheet.absoluteFill}
                    contentFit="cover"
                  />
                ) : (
                  <LinearGradient
                    colors={
                      (BANNER_PRESETS.find((p) => p.id === bannerPresetDraft) || BANNER_PRESETS[0])
                        .colors
                    }
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={StyleSheet.absoluteFill}
                  />
                )}
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6,
                    backgroundColor: 'rgba(15,23,42,0.58)',
                    paddingHorizontal: 14,
                    paddingVertical: 8,
                    borderRadius: Radii.pill,
                  }}
                >
                  <Ionicons name="camera-outline" size={16} color="#FFFFFF" />
                  <Text style={{ color: '#FFFFFF', fontSize: 12.5, fontWeight: '800' }}>
                    {bannerDraft ? 'Change Banner Photo' : 'Add Banner Photo'}
                  </Text>
                </View>
              </TouchableOpacity>

              <View style={{ paddingHorizontal: Spacing.lg }}>
                {/* Avatar Editor overlapping banner */}
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'flex-end',
                    justifyContent: 'space-between',
                    marginTop: -40,
                    marginBottom: Spacing.md,
                  }}
                >
                  <TouchableOpacity
                    activeOpacity={0.9}
                    onPress={() => pickProfileImage('avatar')}
                    style={{
                      width: 86,
                      height: 86,
                      borderRadius: 43,
                      borderWidth: 4,
                      borderColor: palette.bg,
                      backgroundColor: palette.accentSoft,
                      alignItems: 'center',
                      justifyContent: 'center',
                      overflow: 'hidden',
                    }}
                  >
                    {avatarDraft ? (
                      <Image
                        source={{ uri: avatarDraft }}
                        style={{ width: '100%', height: '100%' }}
                        contentFit="cover"
                      />
                    ) : (
                      <Ionicons
                        name={meta.icon as keyof typeof Ionicons.glyphMap}
                        size={36}
                        color={profileAccent}
                      />
                    )}
                    <View
                      style={{
                        position: 'absolute',
                        bottom: 0,
                        left: 0,
                        right: 0,
                        backgroundColor: 'rgba(15,23,42,0.58)',
                        paddingVertical: 3,
                        alignItems: 'center',
                      }}
                    >
                      <Ionicons name="camera" size={13} color="#FFFFFF" />
                    </View>
                  </TouchableOpacity>

                  <View style={{ flexDirection: 'row', gap: 10, paddingBottom: 6 }}>
                    {avatarDraft && (
                      <TouchableOpacity onPress={() => setAvatarDraft(null)}>
                        <Text style={{ fontSize: 12, fontWeight: '700', color: palette.danger }}>
                          Remove Photo
                        </Text>
                      </TouchableOpacity>
                    )}
                    {bannerDraft && (
                      <TouchableOpacity onPress={() => setBannerDraft(null)}>
                        <Text style={{ fontSize: 12, fontWeight: '700', color: palette.danger }}>
                          Remove Banner
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>

                {/* Banner Color Presets */}
                <Text style={[styles.label, { color: palette.textSecondary }]}>
                  Banner Theme Preset
                </Text>
                <View style={{ flexDirection: 'row', gap: 10, marginBottom: Spacing.md }}>
                  {BANNER_PRESETS.map((preset) => {
                    const selected = !bannerDraft && bannerPresetDraft === preset.id;
                    return (
                      <TouchableOpacity
                        key={preset.id}
                        onPress={() => {
                          setBannerDraft(null);
                          setBannerPresetDraft(preset.id);
                        }}
                        style={{
                          width: 40,
                          height: 28,
                          borderRadius: 8,
                          overflow: 'hidden',
                          borderWidth: selected ? 2.5 : 1,
                          borderColor: selected ? palette.text : palette.border,
                        }}
                      >
                        <LinearGradient
                          colors={preset.colors}
                          start={{ x: 0, y: 0 }}
                          end={{ x: 1, y: 1 }}
                          style={StyleSheet.absoluteFill}
                        />
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <Text style={[styles.label, { color: palette.textSecondary }]}>Display Name</Text>
                <TextInput
                  style={[
                    styles.input,
                    { backgroundColor: palette.surface, borderColor: palette.borderStrong, color: palette.text },
                  ]}
                  value={nameDraft}
                  onChangeText={setNameDraft}
                  placeholder="Your full name"
                  placeholderTextColor={palette.textMuted}
                />

                <Text style={[styles.label, { color: palette.textSecondary }]}>Username</Text>
                <TextInput
                  style={[
                    styles.input,
                    { backgroundColor: palette.surface, borderColor: palette.borderStrong, color: palette.text },
                  ]}
                  value={usernameDraft}
                  onChangeText={setUsernameDraft}
                  autoCapitalize="none"
                  placeholder="username"
                  placeholderTextColor={palette.textMuted}
                />

                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={[styles.label, { color: palette.textSecondary }]}>Bio</Text>
                  <Text style={{ fontSize: 11, color: palette.textMuted }}>
                    {bioDraft.length}/100
                  </Text>
                </View>
                <TextInput
                  style={[
                    styles.input,
                    {
                      backgroundColor: palette.surface,
                      borderColor: palette.borderStrong,
                      color: palette.text,
                      minHeight: 72,
                      textAlignVertical: 'top',
                    },
                  ]}
                  value={bioDraft}
                  onChangeText={setBioDraft}
                  placeholder="Tell people what you're looking for or offering..."
                  placeholderTextColor={palette.textMuted}
                  multiline
                  maxLength={100}
                />

                <Text style={[styles.label, { color: palette.textSecondary }]}>Phone Number</Text>
                <TextInput
                  style={[
                    styles.input,
                    { backgroundColor: palette.surface, borderColor: palette.borderStrong, color: palette.text },
                  ]}
                  value={phoneDraft}
                  onChangeText={setPhoneDraft}
                  keyboardType="phone-pad"
                  placeholder="+2547..."
                  placeholderTextColor={palette.textMuted}
                />

                <Text style={[styles.label, { color: palette.textSecondary }]}>Home Area</Text>
                <View style={styles.chipsWrap}>
                  {NAIROBI_AREAS.map((a) => (
                    <TouchableOpacity
                      key={`edit-area-${a}`}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: areaDraft === a ? profileAccent : palette.surface,
                          borderColor: areaDraft === a ? profileAccent : palette.borderStrong,
                        },
                      ]}
                      onPress={() => setAreaDraft(a)}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          { color: areaDraft === a ? '#FFFFFF' : palette.textSecondary },
                        ]}
                      >
                        {a}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            </ScrollView>
          </View>
        </Modal>

        {/* Add Listing Modal */}
        <AddListingWizard visible={showWizard} onClose={() => setShowWizard(false)} />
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
        <ProfileSubpages
          page={activeSubpage}
          onClose={() => setActiveSubpage(null)}
          onNavigate={setActiveSubpage}
          palette={palette}
          userName={userName}
          userPhone={userPhone}
          roleLabel={meta.label}
          walletBalance={walletBalance}
          payoutDestination={payoutDestination}
          onSetPayoutDestination={setPayoutDestination}
          bookings={bookings}
          orders={orders}
          onLogout={logout}
        />
      </ScrollView>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollPad: { padding: Spacing.lg, paddingBottom: 110 },
  profileHero: {
    borderRadius: Radii.xl,
    borderWidth: 1,
    overflow: 'hidden',
    marginBottom: Spacing.md,
  },
  coverBanner: {
    height: 76,
    padding: 12,
    alignItems: 'flex-end',
    justifyContent: 'flex-start',
  },
  coverBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(15,23,42,0.42)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radii.pill,
  },
  coverBadgeText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  profileBody: { paddingHorizontal: Spacing.lg, paddingBottom: Spacing.lg },
  avatarStatsRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginTop: -30,
    gap: 12,
  },
  avatarLarge: {
    width: 68,
    height: 68,
    borderRadius: 34,
    borderWidth: 3.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  onlineDot: {
    position: 'absolute',
    right: 1,
    bottom: 1,
    width: 15,
    height: 15,
    borderRadius: 8,
    borderWidth: 2,
  },
  inlineStats: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingBottom: 6,
  },
  inlineStatItem: { alignItems: 'center' },
  statNum: { fontSize: 16, fontWeight: '900' },
  statLabel: { fontSize: 10.5, fontWeight: '600' },
  name: { fontSize: 19, fontWeight: '900' },
  handleText: { fontSize: 12, fontWeight: '600', marginTop: 1 },
  bioText: { fontSize: 13, lineHeight: 18, marginTop: 6 },
  metaLine: { flexDirection: 'row', gap: 14, marginTop: 8, marginBottom: 12 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaItemText: { fontSize: 11.5, fontWeight: '600' },
  actionBtnRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: Radii.pill,
  },
  actionBtnText: { fontSize: 13, fontWeight: '800' },
  actionIconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rolePill: {
    paddingVertical: 7,
    paddingHorizontal: 13,
    borderRadius: Radii.pill,
    borderWidth: 1,
    marginRight: 8,
  },
  rolePillText: { fontSize: 11.5, fontWeight: '700' },
  tabsBar: {
    flexDirection: 'row',
    borderRadius: Radii.lg,
    borderWidth: 1,
    marginBottom: Spacing.md,
    overflow: 'hidden',
  },
  tabItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 11,
  },
  tabLabel: { fontSize: 12, fontWeight: '800' },
  photoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  gridTile: {
    width: '48.3%',
    borderRadius: Radii.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  gridImg: { width: '100%', height: 112 },
  gridMeta: { padding: 9, gap: 2 },
  walletLabel: { fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  walletAmount: { fontSize: 20, fontWeight: '900', marginTop: 2 },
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
    marginBottom: Spacing.sm,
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
  smallAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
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
    paddingVertical: 12,
    borderTopWidth: 1,
  },
  settingLeft: { flexDirection: 'row', alignItems: 'center', gap: 11, flex: 1, paddingRight: 8 },
  settingTitle: { fontSize: 13.5, fontWeight: '700' },
  settingSub: { fontSize: 11 },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: Radii.pill,
    marginTop: Spacing.sm,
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
  drawerBackdrop: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  drawerPanel: {
    width: '88%',
    height: '100%',
    borderLeftWidth: 1,
    paddingHorizontal: Spacing.lg,
    paddingTop: 52,
  },
  drawerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: Radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: Spacing.md,
  },
  searchInput: { flex: 1, fontSize: 13, paddingVertical: 0 },
  drawerWalletCard: {
    borderRadius: Radii.xl,
    borderWidth: 1,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  drawerSection: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 1,
    marginBottom: 6,
    marginTop: 4,
    paddingHorizontal: 4,
  },
  postedThumb: {
    width: 48,
    height: 48,
    borderRadius: Radii.sm,
    overflow: 'hidden',
  },
});
