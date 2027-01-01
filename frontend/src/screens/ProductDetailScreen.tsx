import React, { useMemo, useRef, useState } from 'react';
import {
  Alert,
  Dimensions,
  Modal,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  DateTimeSlotPicker,
  getDefaultDateMMDDYYYY,
  TIME_OF_DAY_SLOTS,
} from '../components/DateTimeSlotPicker';
import { useNexa } from '../store/NexaStore';
import { formatKES, Radii, Spacing } from '../theme';
import { Product } from '../types';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

const SERVICE_CATS = new Set([
  'Salon & Kinyozi',
  'Massage & Spa',
  'Food & Hotels',
  'Cleaning',
  'Moving',
  'Repairs & Fundi',
]);

interface Props {
  product: Product;
  onClose: () => void;
  onSelectProduct: (next: Product) => void;
  onOpenThread: (threadId: string) => void;
}

export const ProductDetailScreen: React.FC<Props> = ({
  product,
  onClose,
  onSelectProduct,
  onOpenThread,
}) => {
  const {
    palette,
    products,
    createShopOrder,
    bookService,
    addToCart,
    toggleSaveProduct,
    isProductSaved,
    openOrFindThread,
  } = useNexa();

  const isDark = palette.mode === 'dark';
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [lightboxVisible, setLightboxVisible] = useState(false);
  const [sellerModalVisible, setSellerModalVisible] = useState(false);
  const [bookingDate, setBookingDate] = useState(() => getDefaultDateMMDDYYYY(1));
  const [bookingTimeSlot, setBookingTimeSlot] = useState<string>(TIME_OF_DAY_SLOTS[0]);
  const [showServicePicker, setShowServicePicker] = useState(false);

  const isService = SERVICE_CATS.has(product.category);
  const saved = isProductSaved(product.id);
  const deliveryFee = product.deliveryType === 'flat' ? product.deliveryFee : 0;
  const totalAmount = product.price + deliveryFee;
  const reservedAmount = Math.round(totalAmount * 0.5);

  const sellerItems = useMemo(
    () => products.filter((p) => p.merchantId === product.merchantId),
    [products, product.merchantId]
  );

  const similarItems = useMemo(
    () =>
      products
        .filter(
          (p) => p.id !== product.id && SERVICE_CATS.has(p.category) === isService
        )
        .slice(0, 4),
    [products, product.id, isService]
  );

  const isImageUrl = product.imageUrl.startsWith('http');
  const bgGradient: readonly [string, string, string] = isDark
    ? ['#0B1726', '#0F172A', '#07221B']
    : ['#E0F2FE', '#F8FAFC', '#ECFDF5'];
  const cardSurface = isDark ? palette.surface : '#FFFFFF';
  const softBorder = isDark ? palette.border : '#E2E8F0';

  const handleShare = async () => {
    try {
      await Share.share({
        message: `${product.title} — ${formatKES(product.price)} from ${product.merchantName} (${product.shopArea}) on Nexa Hub`,
      });
    } catch {}
  };

  const handleBuyOrBook = () => {
    if (isService) {
      if (!showServicePicker) {
        setShowServicePicker(true);
        return;
      }
      const scheduled = `${bookingDate} • ${bookingTimeSlot}`;
      const res = bookService(product.id, scheduled);
      if (!res.ok) {
        Alert.alert('Booking Failed', res.message);
        return;
      }
      Alert.alert(
        'Service Booked • Trusted Fund',
        `${product.title} booked for ${scheduled}.\n\nDelivery Code: ${res.order?.deliveryCode}\n\nShare ONLY after service completion.`
      );
      setShowServicePicker(false);
      onClose();
      return;
    }
    const res = createShopOrder(product.id);
    if (!res.ok) {
      Alert.alert('Order Failed', res.message);
      return;
    }
    Alert.alert(
      'Trusted Fund Active',
      `100% (${formatKES(res.order?.totalAmount || totalAmount)}) held in Nexa Hub.\n\nMerchant sees ${formatKES(
        res.order?.reservedAmount || reservedAmount
      )} (50% Reserved).\n\nDelivery Code: ${res.order?.deliveryCode}\n\nShare ONLY after inspecting your item.`
    );
    onClose();
  };

  const handleChat = () => {
    const id = openOrFindThread({
      channel: 'shop',
      title: product.title,
      subtitle: `${product.merchantName} • Delivery Code`,
      counterpartName: product.merchantName,
      counterpartRole: 'merchant',
      verified: true,
    });
    onClose();
    onOpenThread(id);
  };

  return (
    <LinearGradient
      colors={bgGradient}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.safe}
    >
      <SafeAreaView style={styles.safe} edges={['top']}>
        {/* Top Bar */}
        <View style={styles.topBar}>
          <TouchableOpacity style={styles.backBtn} onPress={onClose}>
            <Ionicons name="chevron-back" size={19} color={palette.text} />
            <Text style={[styles.backText, { color: palette.text }]}>
              Back to market
            </Text>
          </TouchableOpacity>
          <View style={styles.topIcons}>
            <TouchableOpacity
              style={[
                styles.roundIconBtn,
                { backgroundColor: cardSurface, borderColor: softBorder },
              ]}
              onPress={() => toggleSaveProduct(product.id)}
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
          {/* Hero Photo */}
          <TouchableOpacity
            activeOpacity={0.92}
            onPress={() => isImageUrl && setLightboxVisible(true)}
            style={[
              styles.heroWrap,
              { backgroundColor: isImageUrl ? '#0F172A' : product.imageUrl },
            ]}
          >
            {isImageUrl ? (
              <Image
                source={{ uri: product.imageUrl }}
                style={styles.heroImg}
                contentFit="cover"
              />
            ) : (
              <Ionicons name="storefront-outline" size={56} color="#FFFFFF" />
            )}
            <View style={styles.heroBadgeRow}>
              <View style={styles.ratingPill}>
                <Ionicons name="star" size={12} color="#FBBF24" />
                <Text style={styles.ratingPillText}>{product.rating.toFixed(1)}</Text>
              </View>
              {isImageUrl && (
                <View style={styles.zoomHint}>
                  <Ionicons name="expand-outline" size={13} color="#FFFFFF" />
                </View>
              )}
            </View>
          </TouchableOpacity>

          {/* Details Card */}
          <View
            style={[styles.card, { backgroundColor: cardSurface, borderColor: softBorder }]}
          >
            <View style={styles.metaRow}>
              <View style={styles.catBadge}>
                <Text style={styles.catBadgeText}>{product.category}</Text>
              </View>
              <Text style={[styles.areaText, { color: palette.textMuted }]}>
                {product.shopArea}, Nairobi
              </Text>
            </View>

            <Text style={[styles.title, { color: palette.text }]}>{product.title}</Text>
            <Text style={[styles.priceBig, { color: '#0284C7' }]}>
              {formatKES(product.price)}
            </Text>

            <View
              style={[
                styles.statsBar,
                { borderTopColor: softBorder, borderBottomColor: softBorder },
              ]}
            >
              <View style={styles.statCol}>
                <Text style={[styles.statLabel, { color: palette.textMuted }]}>
                  {isService ? 'TYPE' : 'CONDITION'}
                </Text>
                <Text style={[styles.statValue, { color: palette.text }]}>
                  {isService ? 'Service' : product.condition}
                </Text>
              </View>
              <View style={[styles.statCol, styles.statMid, { borderColor: softBorder }]}>
                <Text style={[styles.statLabel, { color: palette.textMuted }]}>
                  DELIVERY
                </Text>
                <Text
                  style={[
                    styles.statValue,
                    { color: deliveryFee === 0 ? '#059669' : palette.text },
                  ]}
                >
                  {deliveryFee === 0 ? 'Free' : formatKES(deliveryFee)}
                </Text>
              </View>
              <View style={styles.statCol}>
                <Text style={[styles.statLabel, { color: palette.textMuted }]}>
                  {isService ? 'SLOTS' : 'IN STOCK'}
                </Text>
                <Text style={[styles.statValue, { color: palette.text }]}>
                  {product.stock} left
                </Text>
              </View>
            </View>

            <Text style={[styles.sectionHeading, { color: palette.text }]}>
              Description
            </Text>
            <Text style={[styles.bodyText, { color: palette.textSecondary }]}>
              {product.description}
            </Text>
          </View>

          {/* Trusted Fund Card */}
          <View
            style={[
              styles.escrowCard,
              {
                backgroundColor: isDark ? '#063729' : '#ECFDF5',
                borderColor: '#05966955',
              },
            ]}
          >
            <View style={styles.escrowTitleRow}>
              <Ionicons name="shield-checkmark" size={18} color="#059669" />
              <Text style={[styles.escrowTitle, { color: isDark ? '#A7F3D0' : '#065F46' }]}>
                Trusted Fund • 50% Reserved Protection
              </Text>
            </View>
            <Text style={[styles.escrowBody, { color: isDark ? '#D1FAE5' : '#047857' }]}>
              100% ({formatKES(totalAmount)}) stays safely held in Nexa Hub. Seller sees{' '}
              {formatKES(reservedAmount)} (50% Reserved) immediately, and 100% releases only when you enter your Delivery Code.
            </Text>
          </View>

          {/* Actions Card */}
          <View
            style={[styles.card, { backgroundColor: cardSurface, borderColor: softBorder }]}
          >
            {isService && showServicePicker && (
              <View style={{ marginBottom: Spacing.md }}>
                <DateTimeSlotPicker
                  dateValue={bookingDate}
                  timeSlot={bookingTimeSlot}
                  onChangeDate={setBookingDate}
                  onChangeTimeSlot={setBookingTimeSlot}
                  palette={palette}
                />
              </View>
            )}

            <TouchableOpacity
              style={[styles.primaryCta, { backgroundColor: '#059669' }]}
              onPress={handleBuyOrBook}
            >
              <Ionicons
                name={isService ? 'calendar-outline' : 'shield-checkmark-outline'}
                size={18}
                color="#FFFFFF"
              />
              <Text style={styles.primaryCtaText}>
                {isService
                  ? showServicePicker
                    ? `Confirm Booking • ${formatKES(totalAmount)}`
                    : `Book Service • ${formatKES(totalAmount)}`
                  : `Buy with Trusted Fund • ${formatKES(totalAmount)}`}
              </Text>
            </TouchableOpacity>

            {!isService && (
              <TouchableOpacity
                style={[
                  styles.secondaryBtn,
                  { backgroundColor: '#E0F2FE', borderColor: '#0284C744' },
                ]}
                onPress={() => {
                  const res = addToCart(product.id);
                  Alert.alert(res.ok ? 'Added to Cart' : 'Notice', res.message);
                }}
              >
                <Ionicons name="cart-outline" size={17} color="#0284C7" />
                <Text style={[styles.secondaryBtnText, { color: '#0284C7' }]}>
                  Add to Cart
                </Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={[
                styles.secondaryBtn,
                { backgroundColor: palette.bg, borderColor: softBorder },
              ]}
              onPress={handleChat}
            >
              <Ionicons name="chatbubble-outline" size={16} color={palette.text} />
              <Text style={[styles.secondaryBtnText, { color: palette.text }]}>
                Ask {isService ? 'Provider' : 'Seller'} in Inbox
              </Text>
            </TouchableOpacity>

            {/* Clickable Seller Card */}
            <TouchableOpacity
              activeOpacity={0.82}
              onPress={() => setSellerModalVisible(true)}
              style={[
                styles.sellerCard,
                { backgroundColor: palette.bg, borderColor: softBorder },
              ]}
            >
              <View style={styles.sellerAvatar}>
                <Text style={styles.sellerAvatarText}>
                  {product.merchantName.charAt(0).toUpperCase()}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.sellerEyebrow, { color: palette.textMuted }]}>
                  {isService ? 'PROVIDED BY' : 'SOLD BY'}
                </Text>
                <Text style={[styles.sellerName, { color: palette.text }]}>
                  {product.merchantName}
                </Text>
                <Text style={[styles.sellerMeta, { color: palette.textSecondary }]}>
                  {product.shopArea} • ★ {product.rating.toFixed(1)} • {sellerItems.length} items
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
            </TouchableOpacity>
          </View>

          {/* Similar Items */}
          {similarItems.length > 0 && (
            <View>
              <Text style={[styles.similarHeading, { color: palette.text }]}>
                More {isService ? 'services' : 'products'} nearby
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 10, paddingRight: 8 }}
              >
                {similarItems.map((sim) => (
                  <TouchableOpacity
                    key={sim.id}
                    activeOpacity={0.9}
                    style={[
                      styles.similarCard,
                      { backgroundColor: cardSurface, borderColor: softBorder },
                    ]}
                    onPress={() => {
                      setShowServicePicker(false);
                      onSelectProduct(sim);
                      scrollRef.current?.scrollTo({ y: 0, animated: true });
                    }}
                  >
                    <Image
                      source={{ uri: sim.imageUrl }}
                      style={styles.similarImg}
                      contentFit="cover"
                    />
                    <View style={styles.similarBody}>
                      <Text
                        style={[styles.similarTitle, { color: palette.text }]}
                        numberOfLines={1}
                      >
                        {sim.title}
                      </Text>
                      <Text style={styles.similarPrice}>{formatKES(sim.price)}</Text>
                    </View>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          )}
        </ScrollView>

        {/* Fullscreen Image Lightbox */}
        <Modal
          visible={lightboxVisible}
          transparent
          animationType="fade"
          onRequestClose={() => setLightboxVisible(false)}
        >
          <View style={styles.lightboxBackdrop}>
            <SafeAreaView style={{ flex: 1, justifyContent: 'space-between' }}>
              <View style={styles.lightboxTop}>
                <Text style={{ color: '#FFFFFF', fontWeight: '800' }}>{product.title}</Text>
                <TouchableOpacity
                  style={styles.lightboxClose}
                  onPress={() => setLightboxVisible(false)}
                >
                  <Ionicons name="close" size={24} color="#FFFFFF" />
                </TouchableOpacity>
              </View>
              <View style={{ flex: 1, justifyContent: 'center' }}>
                <Image
                  source={{ uri: product.imageUrl }}
                  style={{ width: SCREEN_WIDTH, height: SCREEN_HEIGHT * 0.72 }}
                  contentFit="contain"
                />
              </View>
              <View style={{ height: 24 }} />
            </SafeAreaView>
          </View>
        </Modal>

        {/* Seller Catalog Modal */}
        <Modal
          visible={sellerModalVisible}
          transparent
          animationType="slide"
          onRequestClose={() => setSellerModalVisible(false)}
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
                  {product.merchantName}
                </Text>
                <TouchableOpacity onPress={() => setSellerModalVisible(false)}>
                  <Ionicons name="close" size={22} color={palette.textSecondary} />
                </TouchableOpacity>
              </View>
              <Text style={[styles.sellerMeta, { color: palette.textSecondary, marginBottom: Spacing.md }]}>
                {product.shopArea}, Nairobi • ★ {product.rating.toFixed(1)} • {sellerItems.length} listed
              </Text>
              <ScrollView style={{ maxHeight: 300 }}>
                {sellerItems.map((it) => (
                  <TouchableOpacity
                    key={it.id}
                    style={[
                      styles.sellerItemRow,
                      { backgroundColor: palette.bg, borderColor: softBorder },
                    ]}
                    onPress={() => {
                      setSellerModalVisible(false);
                      onSelectProduct(it);
                      scrollRef.current?.scrollTo({ y: 0, animated: true });
                    }}
                  >
                    <Image
                      source={{ uri: it.imageUrl }}
                      style={styles.sellerItemImg}
                      contentFit="cover"
                    />
                    <View style={{ flex: 1 }}>
                      <Text
                        style={[styles.similarTitle, { color: palette.text }]}
                        numberOfLines={1}
                      >
                        {it.title}
                      </Text>
                      <Text style={styles.similarPrice}>{formatKES(it.price)}</Text>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
                  </TouchableOpacity>
                ))}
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
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: 10,
  },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 6 },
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
    gap: Spacing.md,
  },
  heroWrap: {
    height: 270,
    borderRadius: Radii.xl,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroImg: { width: '100%', height: '100%' },
  heroBadgeRow: {
    position: 'absolute',
    bottom: 12,
    left: 12,
    right: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  ratingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(15,23,42,0.78)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radii.pill,
  },
  ratingPillText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  zoomHint: {
    backgroundColor: 'rgba(15,23,42,0.65)',
    padding: 6,
    borderRadius: 14,
  },
  card: {
    borderRadius: Radii.xl,
    borderWidth: 1,
    padding: Spacing.lg,
  },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  catBadge: {
    backgroundColor: '#E0F2FE',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radii.pill,
  },
  catBadgeText: { color: '#0369A1', fontSize: 11.5, fontWeight: '800' },
  areaText: { fontSize: 12, fontWeight: '600' },
  title: { fontSize: 21, fontWeight: '900', marginBottom: 4 },
  priceBig: { fontSize: 24, fontWeight: '900', marginBottom: Spacing.md },
  statsBar: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderBottomWidth: 1,
    paddingVertical: 12,
    marginBottom: Spacing.md,
  },
  statCol: { flex: 1, alignItems: 'center' },
  statMid: { borderLeftWidth: 1, borderRightWidth: 1 },
  statLabel: { fontSize: 10, fontWeight: '800', letterSpacing: 0.6, marginBottom: 3 },
  statValue: { fontSize: 14, fontWeight: '900' },
  sectionHeading: { fontSize: 15, fontWeight: '800', marginBottom: 6 },
  bodyText: { fontSize: 13.5, lineHeight: 20 },
  escrowCard: {
    borderRadius: Radii.lg,
    borderWidth: 1,
    padding: Spacing.md,
  },
  escrowTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 },
  escrowTitle: { fontSize: 13.5, fontWeight: '800' },
  escrowBody: { fontSize: 12.5, lineHeight: 18 },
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
  sellerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: Radii.md,
    borderWidth: 1,
    marginTop: 2,
  },
  sellerAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#0C4A6E',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sellerAvatarText: { color: '#FFFFFF', fontSize: 16, fontWeight: '900' },
  sellerEyebrow: { fontSize: 9.5, fontWeight: '800', letterSpacing: 0.7 },
  sellerName: { fontSize: 14, fontWeight: '800' },
  sellerMeta: { fontSize: 12 },
  similarHeading: { fontSize: 16, fontWeight: '900', marginBottom: 10 },
  similarCard: {
    width: 160,
    borderRadius: Radii.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  similarImg: { width: 160, height: 110 },
  similarBody: { padding: 10 },
  similarTitle: { fontSize: 12.5, fontWeight: '800', marginBottom: 2 },
  similarPrice: { fontSize: 12.5, fontWeight: '900', color: '#0284C7' },
  lightboxBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.96)' },
  lightboxTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  lightboxClose: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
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
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  sheetTitle: { fontSize: 18, fontWeight: '900', flex: 1, marginRight: 8 },
  sellerItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 8,
    borderRadius: Radii.md,
    borderWidth: 1,
    marginBottom: 8,
  },
  sellerItemImg: { width: 54, height: 54, borderRadius: Radii.sm },
});
