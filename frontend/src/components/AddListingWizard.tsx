import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Image,
  Linking,
  Modal,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { SafeAreaView } from 'react-native-safe-area-context';
import { mockAdapter } from '../services/mockAdapter';
import { useNexa } from '../store/NexaStore';
import { formatKES, getSurfaces, Radii, Spacing, Typography } from '../theme';
import {
  Amenity,
  BroadArea,
  LandmarkCategory,
  NearbyLandmark,
  ProductCategory,
  RentVisibilityMode,
  ServicePricingMode,
  UnitType,
  UserRole,
} from '../types';

const DRAFT_KEY = 'nexahub.wizard_draft.v1';

const AREAS: BroadArea[] = [
  'Githurai 44',
  'Githurai 45',
  'Kasarani',
  'Ruaraka',
  'Roysambu',
  'Kahawa West',
  'Kahawa Sukari',
  'Zimmerman',
  'Juja',
  'Ruiru',
  'Westlands',
  'South B',
  'South C',
  'Ngong',
  'Rongai',
];

const UNIT_TYPES: UnitType[] = [
  'Single Room',
  'Double Room',
  'Bedsitter',
  '1-Bedroom',
  '2-Bedroom',
  '3-Bedroom',
];

const LANDMARK_CATEGORIES: LandmarkCategory[] = [
  'Stage',
  'School',
  'Hospital',
  'Supermarket',
  'Bank',
  'Shopping',
];

const AMENITIES: Amenity[] = [
  '24/7 Water',
  'Borehole Water',
  'Token Electricity',
  'Wi-Fi',
  'Parking',
  'Security / CCTV',
  'Electric Fence',
  'Perimeter Wall',
  'Gate Guard',
  'Backup Power',
  'Hot Shower',
  'Balcony',
  'Kitchen Cabinets',
  'Tiled Floors',
  'Built-in Wardrobe',
  'Laundry Area',
  'Garbage Collection',
  'Solar Water Heater',
  'Lift',
  'Pet Friendly',
  'Wheelchair Access',
  'Swimming Pool',
];

const PRODUCT_CATEGORIES: ProductCategory[] = [
  'Appliances',
  'TVs & Electronics',
  'Kitchenware',
  'Shoes',
  'Furniture',
];

const SERVICE_CATEGORIES: ProductCategory[] = [
  'Repairs & Fundi',
  'Cleaning',
  'Moving',
  'Salon & Kinyozi',
  'Massage & Spa',
];

interface Props {
  visible: boolean;
  onClose: () => void;
}

const ROLE_CONFIG: Record<
  UserRole,
  { title: string; subtitle: string; badge: string; icon: keyof typeof Ionicons.glyphMap; tint: string }
> = {
  seeker: {
    title: 'New Listing',
    subtitle: 'Create a listing',
    badge: 'Listing',
    icon: 'home-outline',
    tint: '#0F172A',
  },
  scout: {
    title: 'Scout Rent Offer',
    subtitle: 'Field-checked rental · unlock fee KES 100–200',
    badge: 'Scout',
    icon: 'compass-outline',
    tint: '#EA580C',
  },
  host: {
    title: 'Landlord Direct',
    subtitle: 'Direct owner listing · no viewing fee',
    badge: 'Landlord',
    icon: 'key-outline',
    tint: '#0F172A',
  },
  airbnb_host: {
    title: 'Airbnb Stay',
    subtitle: 'Short stay · nightly rate & 10% hold',
    badge: 'Airbnb',
    icon: 'bed-outline',
    tint: '#E11D48',
  },
  merchant: {
    title: 'Shop Product',
    subtitle: 'Physical item · Delivery Code escrow',
    badge: 'Merchant',
    icon: 'storefront-outline',
    tint: '#0284C7',
  },
  fundi_crew: {
    title: 'Nexa Service',
    subtitle: 'On-site or in-shop service listing',
    badge: 'Fundi',
    icon: 'construct-outline',
    tint: '#059669',
  },
};

const ROLE_STEPS: Record<UserRole, string[]> = {
  seeker: ['Place', 'Media', 'Home', 'Price', 'Publish'],
  scout: ['Plot & Pin', 'Tour', 'Units', 'Fees', 'Attest'],
  host: ['Property', 'Photos', 'Units', 'Terms', 'Publish'],
  airbnb_host: ['Stay Info', 'Gallery', 'Setup', 'Nightly', 'Publish'],
  merchant: ['Shop', 'Photos', 'Item', 'Price', 'Publish'],
  fundi_crew: ['Area', 'Work Pics', 'Scope', 'Rates', 'Publish'],
};

export const AddListingWizard: React.FC<Props> = ({ visible, onClose }) => {
  const {
    palette,
    role,
    userName,
    userSettings,
    places,
    addListing,
    addProduct,
    addService,
  } = useNexa();
  const surfaces = getSurfaces(palette);
  const roleCfg = ROLE_CONFIG[role];

  const isScout = role === 'scout';
  const isHost = role === 'host';
  const isAirbnb = role === 'airbnb_host';
  const isMerchant = role === 'merchant';
  const isService = role === 'fundi_crew';
  const flowKind: 'housing' | 'merchant' | 'service' = isMerchant
    ? 'merchant'
    : isService
    ? 'service'
    : 'housing';
  const steps = ROLE_STEPS[role];

  const [step, setStep] = useState(0);

  // Step 1 — Place / Shop / Service Area + multiple landmarks
  const [buildingName, setBuildingName] = useState('');
  const [plotNumber, setPlotNumber] = useState('');
  const [broadArea, setBroadArea] = useState<BroadArea>(
    userSettings.account.homeArea || 'Githurai 44'
  );
  const [landmarkCategory, setLandmarkCategory] = useState<LandmarkCategory>('Stage');
  const [landmarkInput, setLandmarkInput] = useState('');
  const [landmarks, setLandmarks] = useState<NearbyLandmark[]>([]);
  const [exactAddress, setExactAddress] = useState('');
  const [gpsPin, setGpsPin] = useState('');
  const [gpsLoading, setGpsLoading] = useState(false);
  const [serviceMode, setServiceMode] = useState<'on_site' | 'in_shop' | 'both'>('on_site');

  // Step 2 — Photos + Video tour
  const [mediaUris, setMediaUris] = useState<string[]>([]);
  const [videoUri, setVideoUri] = useState<string | undefined>(undefined);

  // Step 3 — Home / Item / Service details + Description
  const [selectedUnits, setSelectedUnits] = useState<UnitType[]>(['Bedsitter']);
  const [selectedAmenities, setSelectedAmenities] = useState<Amenity[]>([
    '24/7 Water',
    'Token Electricity',
  ]);
  const [maxGuests, setMaxGuests] = useState('2');
  const [itemTitle, setItemTitle] = useState('');
  const [itemDesc, setItemDesc] = useState('');
  const [productCategory, setProductCategory] = useState<ProductCategory>('Appliances');
  const [productCondition, setProductCondition] = useState<'New' | 'Refurbished' | 'Used'>('New');
  const [stockCount, setStockCount] = useState('5');
  const [serviceCategory, setServiceCategory] = useState<ProductCategory>('Repairs & Fundi');
  const [availabilityLabel, setAvailabilityLabel] = useState('Mon–Sat · 8 AM – 5 PM');

  // Step 4 — Price, Deposit, Hide Deposit & role rules
  const [rentByUnit, setRentByUnit] = useState<Record<string, string>>({ Bedsitter: '8000' });
  const [depositByUnit, setDepositByUnit] = useState<Record<string, string>>({ Bedsitter: '8000' });
  const [unlockFee, setUnlockFee] = useState(isHost ? '0' : '150');
  const [viewingFee, setViewingFee] = useState('500');
  const [rentVisibility, setRentVisibility] =
    useState<RentVisibilityMode>('location_only');
  const [hideDeposit, setHideDeposit] = useState(false);
  const [caretakerPhone, setCaretakerPhone] = useState('');
  const [permissionAttested, setPermissionAttested] = useState(false);

  const [nightlyRate, setNightlyRate] = useState('3500');
  const [cleaningFee, setCleaningFee] = useState('500');
  const [availableDates, setAvailableDates] = useState('Next 30 days');
  const [guestRules, setGuestRules] = useState('No smoking indoors · Quiet hours 10 PM');

  const [productPrice, setProductPrice] = useState('4500');
  const [deliveryType, setDeliveryType] = useState<'free' | 'flat'>('free');
  const [deliveryFee, setDeliveryFee] = useState('300');

  const [pricingMode, setPricingMode] = useState<ServicePricingMode>('fixed');
  const [servicePrice, setServicePrice] = useState('1500');

  // Live database duplicate check by BUILDING NAME OR PLOT NUMBER + broadArea
  const matchedPlace = useMemo(
    () =>
      flowKind === 'housing'
        ? mockAdapter.places.matchExistingPlace(places, plotNumber, broadArea, buildingName)
        : null,
    [flowKind, places, plotNumber, broadArea, buildingName]
  );

  // Restore draft on open
  useEffect(() => {
    if (!visible) return;
    AsyncStorage.getItem(DRAFT_KEY)
      .then((raw) => {
        if (!raw) return;
        const d = JSON.parse(raw);
        if (d.role !== role) return;
        if (d.buildingName) setBuildingName(d.buildingName);
        if (d.plotNumber) setPlotNumber(d.plotNumber);
        if (d.broadArea) setBroadArea(d.broadArea);
        if (Array.isArray(d.landmarks)) setLandmarks(d.landmarks);
        if (d.exactAddress) setExactAddress(d.exactAddress);
        if (d.gpsPin) setGpsPin(d.gpsPin);
        if (d.itemTitle) setItemTitle(d.itemTitle);
        if (d.itemDesc) setItemDesc(d.itemDesc);
      })
      .catch(() => {});
  }, [visible, role]);

  useEffect(() => {
    if (isHost) setUnlockFee('0');
    else if (isScout && (Number(unlockFee) < 100 || Number(unlockFee) > 200)) {
      setUnlockFee('150');
    }
  }, [isHost, isScout]);

  const saveDraft = async () => {
    await AsyncStorage.setItem(
      DRAFT_KEY,
      JSON.stringify({ role, buildingName, plotNumber, broadArea, landmarks, exactAddress, gpsPin, itemTitle, itemDesc })
    ).catch(() => {});
    Alert.alert('Draft Saved', 'Your progress is saved on this phone.');
  };

  const addLandmark = () => {
    const clean = landmarkInput.trim();
    if (!clean) return;
    setLandmarks((prev) => [...prev, { category: landmarkCategory, name: clean }]);
    setLandmarkInput('');
  };

  const removeLandmark = (idx: number) => {
    setLandmarks((prev) => prev.filter((_, i) => i !== idx));
  };

  const pickPhotos = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission Needed', 'Allow gallery access to add real photos.');
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: 5,
      quality: 0.8,
    });
    if (!res.canceled) {
      const uris = res.assets.map((a) => a.uri).filter(Boolean);
      setMediaUris((prev) => [...prev, ...uris].slice(0, 5));
    }
  };

  const pickVideo = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission Needed', 'Allow gallery access to attach a video tour.');
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['videos'],
      quality: 0.7,
    });
    if (!res.canceled && res.assets[0]?.uri) {
      setVideoUri(res.assets[0].uri);
    }
  };

  const toggleUnit = (u: UnitType) => {
    if (isAirbnb) {
      setSelectedUnits([u]);
      return;
    }
    setSelectedUnits((prev) =>
      prev.includes(u) ? (prev.length > 1 ? prev.filter((x) => x !== u) : prev) : [...prev, u]
    );
  };

  const toggleAmenity = (a: Amenity) => {
    setSelectedAmenities((prev) =>
      prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a]
    );
  };

  const validateStep = (): boolean => {
    if (step === 0) {
      if (flowKind === 'housing' && !matchedPlace && !buildingName.trim()) {
        Alert.alert('Add Place Name', 'Enter the building name or plot label.');
        return false;
      }
      if (flowKind !== 'housing' && !buildingName.trim()) {
        Alert.alert(
          isMerchant ? 'Add Shop Name' : 'Add Service Title',
          'Fill in the name before moving on.'
        );
        return false;
      }
    }
    if (step === 2) {
      if (flowKind === 'merchant' && !itemTitle.trim()) {
        Alert.alert('Add Product Title', 'Enter what you are selling.');
        return false;
      }
      if (flowKind === 'service' && !itemDesc.trim()) {
        Alert.alert('Add Scope Summary', 'Briefly describe what the service covers.');
        return false;
      }
    }
    if (step === 3 && isScout) {
      const fee = Number(unlockFee);
      if (Number.isNaN(fee) || fee < 100 || fee > 200) {
        Alert.alert('Unlock Cap', 'Scout location unlock fee must be between KES 100 and 200.');
        return false;
      }
      if (!permissionAttested) {
        Alert.alert(
          'Permission Required',
          'Confirm you have caretaker or landlord permission to list this property.'
        );
        return false;
      }
    }
    return true;
  };

  const handleNext = () => {
    if (!validateStep()) return;
    if (step < steps.length - 1) setStep((s) => s + 1);
  };

  const handlePublish = async () => {
    if (flowKind === 'merchant') {
      const res = addProduct({
        title: itemTitle.trim(),
        category: productCategory,
        condition: productCondition,
        price: Math.max(0, Number(productPrice) || 0),
        stock: Math.max(1, Number(stockCount) || 1),
        merchantId: `merchant-${userName.toLowerCase().replace(/\s+/g, '')}`,
        merchantName: buildingName.trim() || `${userName}'s Shop`,
        shopArea: broadArea,
        deliveryType,
        deliveryFee: deliveryType === 'free' ? 0 : Math.max(0, Number(deliveryFee) || 0),
        imageUrl: mediaUris[0] || '#0284C7',
        mediaUris: mediaUris.length ? mediaUris : undefined,
        videoUri,
        description: itemDesc.trim() || `${productCondition} item available in ${broadArea}.`,
      });
      if (res.ok) {
        await AsyncStorage.removeItem(DRAFT_KEY).catch(() => {});
        Alert.alert('Product Published', res.message);
        setStep(0);
        onClose();
      }
      return;
    }

    if (flowKind === 'service') {
      const res = addService({
        title: buildingName.trim(),
        category: serviceCategory,
        description: itemDesc.trim(),
        providerId: `crew-${userName.toLowerCase().replace(/\s+/g, '')}`,
        providerName: userName,
        serviceArea: broadArea,
        serviceMode,
        pricingMode,
        basePrice: pricingMode === 'quote' ? 0 : Math.max(0, Number(servicePrice) || 0),
        availabilityLabel,
        imageUrl: mediaUris[0] || '#059669',
        mediaUris: mediaUris.length ? mediaUris : undefined,
        videoUri,
        status: 'under_review',
      });
      if (res.ok) {
        await AsyncStorage.removeItem(DRAFT_KEY).catch(() => {});
        Alert.alert(
          'Service Published',
          `${res.message} Find it under Market → Nexa Services.`
        );
        setStep(0);
        onClose();
      }
      return;
    }

    const finalBuilding = matchedPlace?.buildingName || buildingName.trim();
    const finalPlot =
      matchedPlace?.plotNumber || plotNumber.trim() || `Plot-${Date.now().toString().slice(-3)}`;
    const units = isAirbnb
      ? [
          {
            type: selectedUnits[0] || 'Bedsitter',
            monthlyRent: 0,
            deposit: 0,
            quantity: 1,
            availability: 'available' as const,
          },
        ]
      : selectedUnits.map((t) => ({
          type: t,
          monthlyRent: Math.max(0, Number(rentByUnit[t] ?? '8000') || 0),
          deposit: Math.max(0, Number(depositByUnit[t] ?? rentByUnit[t] ?? '8000') || 0),
          quantity: 1,
          availability: 'available' as const,
        }));

    const check = mockAdapter.listings.canSubmitDraft({
      buildingName: finalBuilding,
      broadArea,
      unitsCount: units.length,
    });
    if (!check.ok) {
      Alert.alert('Missing Details', check.error || 'Complete required fields.');
      return;
    }

    const finalLandmarks =
      landmarks.length > 0
        ? landmarks
        : matchedPlace?.landmarks || [{ category: 'Stage', name: `${broadArea} Stage` }];

    const res = addListing({
      kind: isAirbnb ? 'airbnb' : 'plot_apartment',
      postedByRole: isAirbnb ? 'airbnb_host' : isHost ? 'host' : 'scout',
      ownerId: `user-${role}`,
      ownerName: userName,
      ownerHandle: `@${userSettings.account.username || 'nexauser'}`,
      verified: false,
      buildingName: finalBuilding,
      plotNumber: finalPlot,
      broadArea,
      landmarks: finalLandmarks,
      exactAddress: exactAddress.trim() || matchedPlace?.exactAddress || `${finalBuilding}, ${broadArea}`,
      gpsLabel: gpsPin.trim() || matchedPlace?.gpsLabel || `${broadArea} pin`,
      units,
      amenities: selectedAmenities.length ? selectedAmenities : matchedPlace?.amenities || [],
      imageUrl: matchedPlace?.imageUrl || roleCfg.tint,
      mediaUris: mediaUris.length ? mediaUris : matchedPlace?.mediaUris,
      videoUri,
      caption:
        itemDesc.trim() ||
        (isAirbnb
          ? `Stay at ${finalBuilding} (${broadArea})`
          : `${selectedUnits.join(', ')} at ${finalBuilding}`),
      unlockFee: isAirbnb
        ? 0
        : isHost
        ? Math.max(0, Number(unlockFee) || 0)
        : Math.min(200, Math.max(100, Number(unlockFee) || 150)),
      rentVisibility: isScout ? rentVisibility : 'location_only',
      hideDeposit: isScout ? hideDeposit : false,
      viewingFee: isScout ? Math.max(0, Number(viewingFee) || 0) : 0,
      privateCaretakerPhone: isScout ? caretakerPhone.trim() : undefined,
      permissionAttested: isScout ? permissionAttested : undefined,
      nightlyRate: isAirbnb ? Math.max(0, Number(nightlyRate) || 0) : undefined,
      cleaningFee: isAirbnb ? Math.max(0, Number(cleaningFee) || 0) : undefined,
      maxGuests: isAirbnb ? Math.max(1, Number(maxGuests) || 2) : undefined,
      availableDates: isAirbnb ? availableDates.trim() : undefined,
      guestRules: isAirbnb ? guestRules.trim() : undefined,
      status: mockAdapter.listings.nextStatusOnSubmit(false),
    });

    if (!res.ok) {
      Alert.alert('Could Not Publish', res.message);
      return;
    }
    await AsyncStorage.removeItem(DRAFT_KEY).catch(() => {});
    Alert.alert(res.upgraded ? 'Place Updated' : 'Submitted', res.message);
    setStep(0);
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView edges={['top', 'bottom']} style={[styles.container, surfaces.paper]}>
        {/* Role-specific Identity Header */}
        <View style={[styles.header, { borderBottomColor: palette.border, borderTopWidth: 4, borderTopColor: roleCfg.tint }]}>
          <TouchableOpacity onPress={onClose} style={styles.headerBtn}>
            <Ionicons name="close" size={22} color={palette.text} />
          </TouchableOpacity>
          <View style={{ alignItems: 'center', flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Ionicons name={roleCfg.icon} size={16} color={roleCfg.tint} />
              <Text style={[Typography.name, { color: palette.text }]}>{roleCfg.title}</Text>
            </View>
            <Text style={[Typography.caption, { color: palette.textMuted }]} numberOfLines={1}>
              {roleCfg.subtitle}
            </Text>
          </View>
          <TouchableOpacity onPress={saveDraft} style={styles.headerBtn}>
            <Text style={[Typography.caption, { color: roleCfg.tint, fontWeight: '800' }]}>
              Draft
            </Text>
          </TouchableOpacity>
        </View>

        {/* Progress Strip */}
        <View style={styles.progressRow}>
          {steps.map((label, idx) => {
            const active = idx === step;
            const done = idx < step;
            return (
              <TouchableOpacity
                key={label}
                style={styles.progressItem}
                onPress={() => idx <= step && setStep(idx)}
              >
                <View
                  style={[
                    styles.progressBar,
                    {
                      backgroundColor: done
                        ? palette.emerald
                        : active
                        ? roleCfg.tint
                        : palette.border,
                    },
                  ]}
                />
                <Text
                  style={[
                    Typography.caption,
                    {
                      fontSize: 10.5,
                      color: active ? palette.text : palette.textMuted,
                      fontWeight: active ? '800' : '600',
                    },
                  ]}
                >
                  {label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
          {/* STEP 1 — PLACE / SHOP / AREA + NAME CHECK + MULTI-LANDMARKS */}
          {step === 0 && (
            <View style={[styles.section, surfaces.card]}>
              {flowKind === 'housing' && matchedPlace && (
                <View
                  style={[
                    styles.matchBanner,
                    { backgroundColor: palette.emeraldSoft, borderColor: palette.emerald },
                  ]}
                >
                  <Ionicons name="business" size={18} color={palette.emerald} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 13, fontWeight: '800', color: palette.emeraldText }}>
                      Already listed: {matchedPlace.buildingName}
                    </Text>
                    <Text style={[Typography.caption, { color: palette.emeraldText }]}>
                      Matched by name/plot in {matchedPlace.broadArea}. Your offer will attach to this Place.
                    </Text>
                  </View>
                </View>
              )}

              <Text style={[styles.label, { color: palette.textMuted }]}>
                {isMerchant ? 'SHOP NAME' : isService ? 'SERVICE TITLE' : 'BUILDING / COURT NAME (LIVE CHECK)'}
              </Text>
              <TextInput
                style={[styles.input, { color: palette.text, borderColor: palette.border, backgroundColor: palette.bg }]}
                placeholder={
                  isMerchant
                    ? 'e.g. Kamau Electronics'
                    : isService
                    ? 'e.g. Quick-Fix Plumbing & Taps'
                    : 'e.g. Upendo Court'
                }
                placeholderTextColor={palette.textMuted}
                value={buildingName}
                onChangeText={setBuildingName}
              />

              {flowKind === 'housing' && (
                <>
                  <Text style={[styles.label, { color: palette.textMuted }]}>PLOT NUMBER</Text>
                  <TextInput
                    style={[styles.input, { color: palette.text, borderColor: palette.border, backgroundColor: palette.bg }]}
                    placeholder="e.g. Plot 44B"
                    placeholderTextColor={palette.textMuted}
                    value={plotNumber}
                    onChangeText={setPlotNumber}
                  />
                  <Text style={[styles.label, { color: palette.textMuted }]}>
                    EXACT ADDRESS / GATE DIRECTIONS (LOCKED)
                  </Text>
                  <TextInput
                    style={[styles.input, { color: palette.text, borderColor: palette.border, backgroundColor: palette.bg }]}
                    placeholder="e.g. Mwihoko Rd, 2nd green gate after shell"
                    placeholderTextColor={palette.textMuted}
                    value={exactAddress}
                    onChangeText={setExactAddress}
                  />
                  <Text style={[styles.label, { color: palette.textMuted }]}>
                    EXACT LOCATION PIN / MAPS LINK (LOCKED)
                  </Text>
                  <TextInput
                    style={[styles.input, { color: palette.text, borderColor: palette.border, backgroundColor: palette.bg }]}
                    placeholder="e.g. -1.2014, 36.9158 or Google Maps pin URL"
                    placeholderTextColor={palette.textMuted}
                    value={gpsPin}
                    onChangeText={setGpsPin}
                  />
                  <View style={{ flexDirection: 'row', gap: 8, marginTop: 6, marginBottom: 8 }}>
                    <TouchableOpacity
                      activeOpacity={0.85}
                      disabled={gpsLoading}
                      onPress={async () => {
                        setGpsLoading(true);
                        try {
                          const perm = await Location.requestForegroundPermissionsAsync();
                          if (perm.status !== 'granted') {
                            Alert.alert(
                              'Location Permission Needed',
                              'Allow location access to pin this property accurately, or tap Open Google Maps to drop a pin manually.'
                            );
                            return;
                          }
                          const pos = await Location.getCurrentPositionAsync({
                            accuracy: Location.Accuracy.High,
                          });
                          const coords = `${pos.coords.latitude.toFixed(6)}, ${pos.coords.longitude.toFixed(6)}`;
                          setGpsPin(coords);
                          Alert.alert('Exact Pin Captured', `GPS set to ${coords}. Seekers will receive this exact location after confirmation & payment.`);
                        } catch {
                          Alert.alert('GPS Unavailable', 'Could not read your current location. Turn on GPS or use Google Maps to pin manually.');
                        } finally {
                          setGpsLoading(false);
                        }
                      }}
                      accessibilityRole="button"
                      accessibilityLabel="Use my current location as property pin"
                      style={{
                        flex: 1,
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 6,
                        paddingVertical: 11,
                        paddingHorizontal: 10,
                        borderRadius: Radii.md,
                        backgroundColor: palette.emerald,
                        opacity: gpsLoading ? 0.65 : 1,
                      }}
                    >
                      <Ionicons name="locate" size={16} color="#FFFFFF" />
                      <Text style={{ fontSize: 12, fontWeight: '800', color: '#FFFFFF' }}>
                        {gpsLoading ? 'Getting GPS...' : 'Use My Location'}
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      activeOpacity={0.85}
                      onPress={() => {
                        const rawPin = gpsPin.trim();
                        const query = [exactAddress.trim(), buildingName.trim(), broadArea, 'Nairobi']
                          .filter(Boolean)
                          .join(', ');
                        const mapsUrl = /^https?:\/\//i.test(rawPin)
                          ? rawPin
                          : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(rawPin || query)}`;
                        Linking.openURL(mapsUrl).catch(() =>
                          Alert.alert('Could Not Open Maps', 'Please open Google Maps manually and copy the pin link or coordinates.')
                        );
                      }}
                      accessibilityRole="button"
                      accessibilityLabel="Open Google Maps to pin exact location"
                      style={{
                        flex: 1,
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 6,
                        paddingVertical: 11,
                        paddingHorizontal: 10,
                        borderRadius: Radii.md,
                        borderWidth: 1,
                        borderColor: palette.emerald,
                        backgroundColor: palette.emeraldSoft || 'rgba(5,150,105,0.08)',
                      }}
                    >
                      <Ionicons name="map-outline" size={16} color={palette.emerald} />
                      <Text style={{ fontSize: 12, fontWeight: '800', color: palette.emeraldText }}>
                        Open Maps
                      </Text>
                    </TouchableOpacity>
                  </View>
                  <Text style={[Typography.caption, { color: palette.emeraldText }]}>
                    Seekers pay for this exact pin. Use your live location while at the plot or drop a pin in Google Maps and paste the coordinates/link. Hidden publicly until confirmed & unlocked.
                  </Text>
                </>
              )}

              <Text style={[styles.label, { color: palette.textMuted }]}>BROAD AREA</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
                {AREAS.map((a) => {
                  const active = broadArea === a;
                  return (
                    <TouchableOpacity
                      key={a}
                      onPress={() => setBroadArea(a)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: active ? palette.primary : palette.bg,
                          borderColor: active ? palette.primary : palette.border,
                        },
                      ]}
                    >
                      <Text style={{ fontSize: 12, fontWeight: '700', color: active ? palette.primaryFg : palette.text }}>
                        {a}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              {isService ? (
                <>
                  <Text style={[styles.label, { color: palette.textMuted }]}>SERVICE MODE</Text>
                  <View style={styles.chipRow}>
                    {(['on_site', 'in_shop', 'both'] as const).map((m) => {
                      const active = serviceMode === m;
                      return (
                        <TouchableOpacity
                          key={m}
                          onPress={() => setServiceMode(m)}
                          style={[
                            styles.chip,
                            {
                              backgroundColor: active ? palette.primary : palette.bg,
                              borderColor: active ? palette.primary : palette.border,
                            },
                          ]}
                        >
                          <Text style={{ fontSize: 12, fontWeight: '700', color: active ? palette.primaryFg : palette.text }}>
                            {m === 'on_site' ? 'On-site' : m === 'in_shop' ? 'In-shop' : 'Both'}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </>
              ) : (
                <>
                  <Text style={[styles.label, { color: palette.textMuted }]}>
                    NEARBY LANDMARKS ({landmarks.length})
                  </Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
                    {LANDMARK_CATEGORIES.map((cat) => {
                      const active = landmarkCategory === cat;
                      return (
                        <TouchableOpacity
                          key={cat}
                          onPress={() => setLandmarkCategory(cat)}
                          style={[
                            styles.chip,
                            {
                              backgroundColor: active ? palette.accentSoft : palette.bg,
                              borderColor: active ? palette.accent : palette.border,
                            },
                          ]}
                        >
                          <Text style={{ fontSize: 11.5, fontWeight: '700', color: active ? palette.accent : palette.text }}>
                            {cat}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <TextInput
                      style={[
                        styles.input,
                        { flex: 1, color: palette.text, borderColor: palette.border, backgroundColor: palette.bg },
                      ]}
                      placeholder={`e.g. ${landmarkCategory === 'Stage' ? 'Githurai Roundabout' : landmarkCategory === 'School' ? 'Michuki School' : 'Naivas Supermarket'}`}
                      placeholderTextColor={palette.textMuted}
                      value={landmarkInput}
                      onChangeText={setLandmarkInput}
                    />
                    <TouchableOpacity
                      onPress={addLandmark}
                      style={[styles.addBtn, { backgroundColor: palette.primary }]}
                    >
                      <Text style={{ fontSize: 12.5, fontWeight: '800', color: palette.primaryFg }}>
                        + Add
                      </Text>
                    </TouchableOpacity>
                  </View>
                  {landmarks.length > 0 && (
                    <View style={styles.wrapRow}>
                      {landmarks.map((lm, i) => (
                        <TouchableOpacity
                          key={`${lm.name}-${i}`}
                          onPress={() => removeLandmark(i)}
                          style={[styles.chip, { backgroundColor: palette.surfaceMuted, borderColor: palette.border }]}
                        >
                          <Text style={{ fontSize: 11.5, fontWeight: '700', color: palette.text }}>
                            {lm.category}: {lm.name} ×
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  )}
                </>
              )}
            </View>
          )}

          {/* STEP 2 — PHOTOS + VIDEO TOUR */}
          {step === 1 && (
            <View style={[styles.section, surfaces.card]}>
              <Text style={[Typography.name, { color: palette.text }]}>Photos & Video Tour</Text>
              <Text style={[Typography.body, { color: palette.textMuted }]}>
                Upload up to 5 real photos and an optional short video walkthrough.
              </Text>
              <TouchableOpacity
                onPress={pickPhotos}
                style={[styles.uploadBox, { borderColor: palette.borderStrong, backgroundColor: palette.bg }]}
              >
                <Ionicons name="images-outline" size={26} color={roleCfg.tint} />
                <Text style={{ fontSize: 13.5, fontWeight: '800', color: palette.text }}>
                  Pick Photos ({mediaUris.length}/5)
                </Text>
              </TouchableOpacity>
              {mediaUris.length > 0 && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
                  {mediaUris.map((uri) => (
                    <Image key={uri} source={{ uri }} style={styles.thumb} />
                  ))}
                </ScrollView>
              )}

              <TouchableOpacity
                onPress={pickVideo}
                style={[
                  styles.uploadBox,
                  {
                    borderColor: videoUri ? palette.emerald : palette.borderStrong,
                    backgroundColor: videoUri ? palette.emeraldSoft : palette.bg,
                  },
                ]}
              >
                <Ionicons
                  name={videoUri ? 'videocam' : 'videocam-outline'}
                  size={26}
                  color={videoUri ? palette.emerald : roleCfg.tint}
                />
                <Text
                  style={{
                    fontSize: 13.5,
                    fontWeight: '800',
                    color: videoUri ? palette.emeraldText : palette.text,
                  }}
                >
                  {videoUri ? 'Video Tour Attached (Tap to replace)' : 'Attach Short Video Tour (Optional)'}
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {/* STEP 3 — ROLE DETAILS, FULL AMENITIES & DESCRIPTION */}
          {step === 2 && flowKind === 'housing' && (
            <View style={[styles.section, surfaces.card]}>
              <Text style={[styles.label, { color: palette.textMuted }]}>
                {isAirbnb ? 'UNIT TYPE (STAY)' : 'SELECT AVAILABLE UNITS'}
              </Text>
              <View style={styles.wrapRow}>
                {UNIT_TYPES.map((u) => {
                  const active = selectedUnits.includes(u);
                  return (
                    <TouchableOpacity
                      key={u}
                      onPress={() => toggleUnit(u)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: active ? palette.primary : palette.bg,
                          borderColor: active ? palette.primary : palette.border,
                        },
                      ]}
                    >
                      <Text style={{ fontSize: 12, fontWeight: '700', color: active ? palette.primaryFg : palette.text }}>
                        {u}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {isAirbnb && (
                <>
                  <Text style={[styles.label, { color: palette.textMuted }]}>MAX GUESTS</Text>
                  <TextInput
                    style={[styles.input, { color: palette.text, borderColor: palette.border, backgroundColor: palette.bg }]}
                    keyboardType="number-pad"
                    value={maxGuests}
                    onChangeText={setMaxGuests}
                  />
                </>
              )}

              <Text style={[styles.label, { color: palette.textMuted }]}>
                AMENITIES ({selectedAmenities.length} selected)
              </Text>
              <View style={styles.wrapRow}>
                {AMENITIES.map((a) => {
                  const active = selectedAmenities.includes(a);
                  return (
                    <TouchableOpacity
                      key={a}
                      onPress={() => toggleAmenity(a)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: active ? palette.emeraldSoft : palette.bg,
                          borderColor: active ? palette.emerald : palette.border,
                        },
                      ]}
                    >
                      <Text style={{ fontSize: 11.5, fontWeight: '700', color: active ? palette.emeraldText : palette.text }}>
                        {a}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={[styles.label, { color: palette.textMuted }]}>DESCRIPTION</Text>
              <TextInput
                style={[
                  styles.input,
                  { minHeight: 82, textAlignVertical: 'top', color: palette.text, borderColor: palette.border, backgroundColor: palette.bg },
                ]}
                multiline
                placeholder="Water schedule, token meter, road access, quietness, rules..."
                placeholderTextColor={palette.textMuted}
                value={itemDesc}
                onChangeText={setItemDesc}
              />
            </View>
          )}

          {step === 2 && flowKind === 'merchant' && (
            <View style={[styles.section, surfaces.card]}>
              <Text style={[styles.label, { color: palette.textMuted }]}>PRODUCT TITLE</Text>
              <TextInput
                style={[styles.input, { color: palette.text, borderColor: palette.border, backgroundColor: palette.bg }]}
                placeholder="e.g. Ramtons 2-Burner Gas Cooker"
                placeholderTextColor={palette.textMuted}
                value={itemTitle}
                onChangeText={setItemTitle}
              />
              <Text style={[styles.label, { color: palette.textMuted }]}>CATEGORY</Text>
              <View style={styles.wrapRow}>
                {PRODUCT_CATEGORIES.map((c) => {
                  const active = productCategory === c;
                  return (
                    <TouchableOpacity
                      key={c}
                      onPress={() => setProductCategory(c)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: active ? palette.primary : palette.bg,
                          borderColor: active ? palette.primary : palette.border,
                        },
                      ]}
                    >
                      <Text style={{ fontSize: 12, fontWeight: '700', color: active ? palette.primaryFg : palette.text }}>
                        {c}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              <Text style={[styles.label, { color: palette.textMuted }]}>CONDITION</Text>
              <View style={styles.chipRow}>
                {(['New', 'Refurbished', 'Used'] as const).map((cond) => {
                  const active = productCondition === cond;
                  return (
                    <TouchableOpacity
                      key={cond}
                      onPress={() => setProductCondition(cond)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: active ? palette.primary : palette.bg,
                          borderColor: active ? palette.primary : palette.border,
                        },
                      ]}
                    >
                      <Text style={{ fontSize: 12, fontWeight: '700', color: active ? palette.primaryFg : palette.text }}>
                        {cond}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              <Text style={[styles.label, { color: palette.textMuted }]}>STOCK COUNT</Text>
              <TextInput
                style={[styles.input, { color: palette.text, borderColor: palette.border, backgroundColor: palette.bg }]}
                keyboardType="number-pad"
                value={stockCount}
                onChangeText={setStockCount}
              />
              <Text style={[styles.label, { color: palette.textMuted }]}>DESCRIPTION</Text>
              <TextInput
                style={[
                  styles.input,
                  { minHeight: 80, textAlignVertical: 'top', color: palette.text, borderColor: palette.border, backgroundColor: palette.bg },
                ]}
                multiline
                placeholder="Brand, size, warranty, pickup notes..."
                placeholderTextColor={palette.textMuted}
                value={itemDesc}
                onChangeText={setItemDesc}
              />
            </View>
          )}

          {step === 2 && flowKind === 'service' && (
            <View style={[styles.section, surfaces.card]}>
              <Text style={[styles.label, { color: palette.textMuted }]}>CATEGORY</Text>
              <View style={styles.wrapRow}>
                {SERVICE_CATEGORIES.map((c) => {
                  const active = serviceCategory === c;
                  return (
                    <TouchableOpacity
                      key={c}
                      onPress={() => setServiceCategory(c)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: active ? palette.primary : palette.bg,
                          borderColor: active ? palette.primary : palette.border,
                        },
                      ]}
                    >
                      <Text style={{ fontSize: 12, fontWeight: '700', color: active ? palette.primaryFg : palette.text }}>
                        {c}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              <Text style={[styles.label, { color: palette.textMuted }]}>DESCRIPTION & SCOPE</Text>
              <TextInput
                style={[
                  styles.input,
                  { minHeight: 86, textAlignVertical: 'top', color: palette.text, borderColor: palette.border, backgroundColor: palette.bg },
                ]}
                multiline
                placeholder="What is included, tools carried, typical duration..."
                placeholderTextColor={palette.textMuted}
                value={itemDesc}
                onChangeText={setItemDesc}
              />
              <Text style={[styles.label, { color: palette.textMuted }]}>AVAILABILITY WINDOW</Text>
              <TextInput
                style={[styles.input, { color: palette.text, borderColor: palette.border, backgroundColor: palette.bg }]}
                value={availabilityLabel}
                onChangeText={setAvailabilityLabel}
              />
            </View>
          )}

          {/* STEP 4 — ROLE-SPECIFIC PRICE, DEPOSIT & VISIBILITY RULES */}
          {step === 3 && (isScout || isHost) && (
            <View style={[styles.section, surfaces.card]}>
              {selectedUnits.map((u) => (
                <View key={u} style={[styles.unitPriceBox, { borderColor: palette.border, backgroundColor: palette.bg }]}>
                  <Text style={{ fontSize: 13, fontWeight: '800', color: palette.text }}>{u}</Text>
                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.label, { color: palette.textMuted }]}>RENT / MO (KES)</Text>
                      <TextInput
                        style={[styles.input, { color: palette.text, borderColor: palette.border, backgroundColor: palette.surface }]}
                        keyboardType="number-pad"
                        value={rentByUnit[u] ?? '8000'}
                        onChangeText={(v) => setRentByUnit((prev) => ({ ...prev, [u]: v }))}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.label, { color: palette.textMuted }]}>DEPOSIT (KES)</Text>
                      <TextInput
                        style={[styles.input, { color: palette.text, borderColor: palette.border, backgroundColor: palette.surface }]}
                        keyboardType="number-pad"
                        value={depositByUnit[u] ?? rentByUnit[u] ?? '8000'}
                        onChangeText={(v) => setDepositByUnit((prev) => ({ ...prev, [u]: v }))}
                      />
                    </View>
                  </View>
                </View>
              ))}

              <Text style={[styles.label, { color: palette.textMuted }]}>
                {isScout ? 'LOCATION UNLOCK FEE (KES 100–200)' : 'OPTIONAL UNLOCK FEE (DEFAULT 0)'}
              </Text>
              <TextInput
                style={[styles.input, { color: palette.text, borderColor: palette.border, backgroundColor: palette.bg }]}
                keyboardType="number-pad"
                value={unlockFee}
                onChangeText={setUnlockFee}
              />

              {isScout && (
                <>
                  <Text style={[styles.label, { color: palette.textMuted }]}>VIEWING FEE (KES)</Text>
                  <TextInput
                    style={[styles.input, { color: palette.text, borderColor: palette.border, backgroundColor: palette.bg }]}
                    keyboardType="number-pad"
                    value={viewingFee}
                    onChangeText={setViewingFee}
                  />
                  <Text style={[Typography.caption, { color: palette.emeraldText }]}>
                    Paying the unlock fee reveals the exact location pin (plus rent and/or deposit if hidden) and credits toward the viewing fee.
                  </Text>
                  <View style={styles.switchRow}>
                    <Text style={{ fontSize: 13, fontWeight: '700', color: palette.text }}>
                      Hide rent until unlocked
                    </Text>
                    <Switch
                      value={rentVisibility === 'location_and_rent'}
                      onValueChange={(v) =>
                        setRentVisibility(v ? 'location_and_rent' : 'location_only')
                      }
                      trackColor={{ false: palette.borderStrong, true: roleCfg.tint }}
                    />
                  </View>
                  <View style={styles.switchRow}>
                    <Text style={{ fontSize: 13, fontWeight: '700', color: palette.text }}>
                      Hide deposit until unlocked
                    </Text>
                    <Switch
                      value={hideDeposit}
                      onValueChange={setHideDeposit}
                      trackColor={{ false: palette.borderStrong, true: roleCfg.tint }}
                    />
                  </View>
                  <Text style={[styles.label, { color: palette.textMuted }]}>
                    PRIVATE CARETAKER PHONE (INTERNAL ONLY)
                  </Text>
                  <TextInput
                    style={[styles.input, { color: palette.text, borderColor: palette.border, backgroundColor: palette.bg }]}
                    keyboardType="phone-pad"
                    placeholder="+254 7XX XXX XXX"
                    placeholderTextColor={palette.textMuted}
                    value={caretakerPhone}
                    onChangeText={setCaretakerPhone}
                  />
                  <View style={styles.switchRow}>
                    <Text style={{ flex: 1, fontSize: 12.5, fontWeight: '700', color: palette.text }}>
                      I have caretaker/landlord permission to list this property
                    </Text>
                    <Switch
                      value={permissionAttested}
                      onValueChange={setPermissionAttested}
                      trackColor={{ false: palette.borderStrong, true: palette.emerald }}
                    />
                  </View>
                </>
              )}

              {isHost && (
                <Text style={[Typography.caption, { color: palette.emeraldText }]}>
                  This is a direct owner listing. Unlock fee is optional (starts at 0), with no viewing fee or caretaker phone.
                </Text>
              )}
            </View>
          )}

          {step === 3 && isAirbnb && (
            <View style={[styles.section, surfaces.card]}>
              <Text style={[styles.label, { color: palette.textMuted }]}>NIGHTLY RATE (KES)</Text>
              <TextInput
                style={[styles.input, { color: palette.text, borderColor: palette.border, backgroundColor: palette.bg }]}
                keyboardType="number-pad"
                value={nightlyRate}
                onChangeText={setNightlyRate}
              />
              <Text style={[styles.label, { color: palette.textMuted }]}>CLEANING FEE (KES)</Text>
              <TextInput
                style={[styles.input, { color: palette.text, borderColor: palette.border, backgroundColor: palette.bg }]}
                keyboardType="number-pad"
                value={cleaningFee}
                onChangeText={setCleaningFee}
              />
              <Text style={[styles.label, { color: palette.textMuted }]}>AVAILABLE DATES</Text>
              <TextInput
                style={[styles.input, { color: palette.text, borderColor: palette.border, backgroundColor: palette.bg }]}
                value={availableDates}
                onChangeText={setAvailableDates}
              />
              <Text style={[styles.label, { color: palette.textMuted }]}>GUEST RULES</Text>
              <TextInput
                style={[styles.input, { color: palette.text, borderColor: palette.border, backgroundColor: palette.bg }]}
                value={guestRules}
                onChangeText={setGuestRules}
              />
              <Text style={[Typography.caption, { color: palette.emeraldText }]}>
                No unlock fee, no viewing fee. Guest hold is 10% of nightly + cleaning.
              </Text>
            </View>
          )}

          {step === 3 && isMerchant && (
            <View style={[styles.section, surfaces.card]}>
              <Text style={[styles.label, { color: palette.textMuted }]}>UNIT PRICE (KES)</Text>
              <TextInput
                style={[styles.input, { color: palette.text, borderColor: palette.border, backgroundColor: palette.bg }]}
                keyboardType="number-pad"
                value={productPrice}
                onChangeText={setProductPrice}
              />
              <Text style={[styles.label, { color: palette.textMuted }]}>DELIVERY</Text>
              <View style={styles.chipRow}>
                {(['free', 'flat'] as const).map((dt) => {
                  const active = deliveryType === dt;
                  return (
                    <TouchableOpacity
                      key={dt}
                      onPress={() => setDeliveryType(dt)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: active ? palette.primary : palette.bg,
                          borderColor: active ? palette.primary : palette.border,
                        },
                      ]}
                    >
                      <Text style={{ fontSize: 12, fontWeight: '700', color: active ? palette.primaryFg : palette.text }}>
                        {dt === 'free' ? 'Free Delivery' : 'Flat Fee'}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              {deliveryType === 'flat' && (
                <>
                  <Text style={[styles.label, { color: palette.textMuted }]}>DELIVERY FEE (KES)</Text>
                  <TextInput
                    style={[styles.input, { color: palette.text, borderColor: palette.border, backgroundColor: palette.bg }]}
                    keyboardType="number-pad"
                    value={deliveryFee}
                    onChangeText={setDeliveryFee}
                  />
                </>
              )}
            </View>
          )}

          {step === 3 && isService && (
            <View style={[styles.section, surfaces.card]}>
              <Text style={[styles.label, { color: palette.textMuted }]}>PRICING MODE</Text>
              <View style={styles.chipRow}>
                {(['fixed', 'hourly', 'quote'] as const).map((pm) => {
                  const active = pricingMode === pm;
                  return (
                    <TouchableOpacity
                      key={pm}
                      onPress={() => setPricingMode(pm)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: active ? palette.primary : palette.bg,
                          borderColor: active ? palette.primary : palette.border,
                        },
                      ]}
                    >
                      <Text style={{ fontSize: 12, fontWeight: '700', color: active ? palette.primaryFg : palette.text }}>
                        {pm === 'fixed' ? 'Fixed' : pm === 'hourly' ? 'Hourly' : 'Quote'}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              {pricingMode !== 'quote' && (
                <>
                  <Text style={[styles.label, { color: palette.textMuted }]}>
                    {pricingMode === 'hourly' ? 'HOURLY RATE (KES)' : 'BASE PRICE (KES)'}
                  </Text>
                  <TextInput
                    style={[styles.input, { color: palette.text, borderColor: palette.border, backgroundColor: palette.bg }]}
                    keyboardType="number-pad"
                    value={servicePrice}
                    onChangeText={setServicePrice}
                  />
                </>
              )}
            </View>
          )}

          {/* STEP 5 — PREVIEW & PUBLISH */}
          {step === 4 && (
            <View style={[styles.section, surfaces.card]}>
              <View style={styles.previewHeader}>
                <View style={[styles.roleBadge, { backgroundColor: `${roleCfg.tint}1A` }]}>
                  <Text style={{ fontSize: 11, fontWeight: '800', color: roleCfg.tint }}>
                    {roleCfg.badge}
                  </Text>
                </View>
                <Text style={[Typography.caption, { color: palette.textMuted }]}>
                  Status on publish: Under Review
                </Text>
              </View>
              <Text style={[Typography.name, { color: palette.text }]}>
                {isMerchant
                  ? itemTitle || 'Untitled Product'
                  : matchedPlace?.buildingName || buildingName || 'Untitled'}
              </Text>
              <Text style={[Typography.caption, { color: palette.textSecondary }]}>
                {broadArea}
                {landmarks.length > 0 ? ` · ${landmarks.map((l) => l.name).join(', ')}` : ''}
              </Text>
              {flowKind === 'housing' && !isAirbnb && (
                <>
                  <Text style={[Typography.price, { color: palette.text }]}>
                    {selectedUnits[0]}:{' '}
                    {isScout && rentVisibility === 'location_and_rent'
                      ? 'Hidden until unlock'
                      : `${formatKES(Number(rentByUnit[selectedUnits[0]] ?? '8000') || 0)}/mo`}
                  </Text>
                  <Text style={[Typography.caption, { color: palette.textMuted }]}>
                    Deposit:{' '}
                    {isScout && hideDeposit
                      ? 'Hidden until unlock'
                      : formatKES(Number(depositByUnit[selectedUnits[0]] ?? rentByUnit[selectedUnits[0]] ?? '8000') || 0)}
                  </Text>
                </>
              )}
              {isAirbnb && (
                <Text style={[Typography.price, { color: palette.text }]}>
                  Stay: {formatKES(Number(nightlyRate) || 0)}/night · Up to {maxGuests} guests
                </Text>
              )}
              {isMerchant && (
                <Text style={[Typography.price, { color: palette.text }]}>
                  {formatKES(Number(productPrice) || 0)} · Stock: {stockCount}
                </Text>
              )}
              {isService && (
                <Text style={[Typography.price, { color: palette.text }]}>
                  {pricingMode === 'quote'
                    ? 'Custom quote'
                    : `${formatKES(Number(servicePrice) || 0)}${pricingMode === 'hourly' ? '/hr' : ''}`}
                </Text>
              )}
              {itemDesc.trim().length > 0 && (
                <Text style={[Typography.body, { color: palette.textSecondary }]}>
                  {itemDesc.trim()}
                </Text>
              )}
              <Text style={[Typography.caption, { color: palette.textMuted }]}>
                Media: {mediaUris.length} photo(s){videoUri ? ' + 1 video tour' : ''}
              </Text>
            </View>
          )}
        </ScrollView>

        {/* Sticky Glass Footer */}
        <View style={[styles.footer, surfaces.glass]}>
          <TouchableOpacity
            onPress={() => (step === 0 ? onClose() : setStep((s) => s - 1))}
            style={[styles.footerBtn, { backgroundColor: palette.surfaceMuted }]}
          >
            <Text style={{ fontSize: 13.5, fontWeight: '800', color: palette.text }}>
              {step === 0 ? 'Cancel' : 'Back'}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={step === steps.length - 1 ? handlePublish : handleNext}
            style={[
              styles.footerBtn,
              {
                flex: 1.6,
                backgroundColor: step === steps.length - 1 ? palette.emerald : palette.primary,
              },
            ]}
          >
            <Text style={{ fontSize: 13.5, fontWeight: '800', color: palette.primaryFg }}>
              {step === steps.length - 1 ? 'Publish' : 'Next'}
            </Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
  },
  headerBtn: { minWidth: 44, alignItems: 'center' },
  progressRow: {
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
  },
  progressItem: { flex: 1, gap: 4, alignItems: 'center' },
  progressBar: { height: 4, width: '100%', borderRadius: Radii.pill },
  body: { padding: Spacing.lg, paddingBottom: 120, gap: Spacing.md },
  section: { padding: Spacing.lg, gap: Spacing.sm },
  unitPriceBox: {
    borderWidth: 1,
    borderRadius: Radii.md,
    padding: Spacing.md,
    gap: 6,
  },
  matchBanner: {
    flexDirection: 'row',
    gap: 10,
    padding: Spacing.md,
    borderRadius: Radii.md,
    borderWidth: 1,
    alignItems: 'center',
    marginBottom: 4,
  },
  label: { fontSize: 11, fontWeight: '800', letterSpacing: 0.6, marginTop: 4 },
  input: {
    borderWidth: 1,
    borderRadius: Radii.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  addBtn: {
    borderRadius: Radii.md,
    paddingHorizontal: 14,
    justifyContent: 'center',
  },
  chipRow: { flexDirection: 'row', gap: 8, paddingVertical: 2 },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingVertical: 2 },
  chip: {
    borderWidth: 1,
    borderRadius: Radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  uploadBox: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderRadius: Radii.lg,
    paddingVertical: 20,
    alignItems: 'center',
    gap: 6,
  },
  thumb: { width: 88, height: 88, borderRadius: Radii.md },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 6,
  },
  previewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  roleBadge: {
    borderRadius: Radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  footer: {
    position: 'absolute',
    left: Spacing.lg,
    right: Spacing.lg,
    bottom: Spacing.lg,
    flexDirection: 'row',
    gap: 10,
    padding: 8,
    borderRadius: Radii.pill,
  },
  footerBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: Radii.pill,
  },
});
