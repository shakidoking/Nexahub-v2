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
import { AppHeader } from '../components/AppHeader';
import { ProductDetailScreen } from './ProductDetailScreen';
import { NAIROBI_AREAS } from '../data/mockData';
import { useNexa } from '../store/NexaStore';
import { formatKES, Radii, Spacing } from '../theme';
import { BroadArea, Product, ProductCategory } from '../types';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const GRID_GAP = 10;
const CARD_WIDTH = (SCREEN_WIDTH - Spacing.lg * 2 - GRID_GAP) / 2;

const PRODUCT_CATEGORIES: ProductCategory[] = [
  'TVs & Electronics',
  'Appliances',
  'Shoes',
  'Kitchenware',
  'Furniture',
];

const SERVICE_CATEGORIES: ProductCategory[] = [
  'Salon & Kinyozi',
  'Massage & Spa',
  'Food & Hotels',
  'Cleaning',
  'Moving',
  'Repairs & Fundi',
];

const CATEGORY_ICON: Record<ProductCategory, keyof typeof Ionicons.glyphMap> = {
  Appliances: 'snow-outline',
  'TVs & Electronics': 'tv-outline',
  Kitchenware: 'restaurant-outline',
  Shoes: 'footsteps-outline',
  Furniture: 'bed-outline',
  'Salon & Kinyozi': 'cut-outline',
  'Massage & Spa': 'leaf-outline',
  'Food & Hotels': 'fast-food-outline',
  Cleaning: 'sparkles-outline',
  Moving: 'car-outline',
  'Repairs & Fundi': 'construct-outline',
};

type SortOption = 'featured' | 'price_asc' | 'price_desc' | 'rating';
type ConditionFilter = 'All' | 'New' | 'Refurbished' | 'Used';
type DeliveryFilter = 'All' | 'Free';

export const ShopScreen: React.FC<{ onOpenThread: (threadId: string) => void }> = ({
  onOpenThread,
}) => {
  const {
    palette,
    products,
    services,
    createShopOrder,
    cartItems,
    addToCart,
    removeFromCart,
    toggleSaveProduct,
    isProductSaved,
    isGuest,
    userPrefs,
    isRefreshing,
    refreshCatalog,
  } = useNexa();

  const isDark = palette.mode === 'dark';
  const scrollY = useRef(new Animated.Value(0)).current;
  const collapseRange = 72;
  const catHeight = scrollY.interpolate({
    inputRange: [0, collapseRange],
    outputRange: [44, 0],
    extrapolate: 'clamp',
  });
  const catOpacity = scrollY.interpolate({
    inputRange: [0, collapseRange * 0.7],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  });

  const [marketMode, setMarketMode] = useState<'products' | 'services'>('products');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'All' | ProductCategory>('All');
  const [areaFilter, setAreaFilter] = useState<'All' | BroadArea>('All');
  const [conditionFilter, setConditionFilter] = useState<ConditionFilter>('All');
  const [deliveryFilter, setDeliveryFilter] = useState<DeliveryFilter>('All');
  const [offersOnly, setOffersOnly] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [filterVisible, setFilterVisible] = useState(false);
  const [cartVisible, setCartVisible] = useState(false);
  const [selected, setSelected] = useState<Product | null>(null);

  const visibleCategories: ('All' | ProductCategory)[] = [
    'All',
    ...(marketMode === 'products' ? PRODUCT_CATEGORIES : SERVICE_CATEGORIES),
  ];

  const activeFilterCount =
    (areaFilter !== 'All' ? 1 : 0) +
    (sortBy !== 'featured' ? 1 : 0) +
    (offersOnly ? 1 : 0) +
    (marketMode === 'products' && conditionFilter !== 'All' ? 1 : 0) +
    (marketMode === 'products' && deliveryFilter !== 'All' ? 1 : 0);

  const cartCount = cartItems.reduce((sum, ci) => sum + ci.quantity, 0);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const allowedSet = new Set(
      marketMode === 'products' ? PRODUCT_CATEGORIES : SERVICE_CATEGORIES
    );
    const mappedServices: Product[] =
      marketMode === 'services'
        ? services
            .filter((s) => s.status !== 'rejected' && s.status !== 'draft')
            .map((s) => ({
              id: s.id,
              title: s.title,
              category: s.category,
              condition: 'New' as const,
              price: s.basePrice,
              stock: 99,
              merchantId: s.providerId,
              merchantName: s.providerName,
              shopArea: s.serviceArea,
              rating: s.rating,
              deliveryType: 'free' as const,
              deliveryFee: 0,
              imageUrl: s.mediaUris?.[0] || s.imageUrl,
              mediaUris: s.mediaUris,
              videoUri: s.videoUri,
              description: `${s.description} • ${s.availabilityLabel}`,
            }))
        : [];
    const sourceItems = marketMode === 'services' ? [...mappedServices, ...products] : products;
    const base = sourceItems.filter((p) => {
      if (!allowedSet.has(p.category)) return false;
      if (category !== 'All' && p.category !== category) return false;
      if (areaFilter !== 'All' && p.shopArea !== areaFilter) return false;
      if (offersOnly && !(p.deliveryType === 'free' || p.rating >= 4.8)) return false;
      if (marketMode === 'products') {
        if (conditionFilter !== 'All' && p.condition !== conditionFilter) return false;
        if (deliveryFilter === 'Free' && p.deliveryType !== 'free') return false;
      }
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.merchantName.toLowerCase().includes(q) ||
        p.shopArea.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
    if (sortBy === 'price_asc') return [...base].sort((a, b) => a.price - b.price);
    if (sortBy === 'price_desc') return [...base].sort((a, b) => b.price - a.price);
    if (sortBy === 'rating') return [...base].sort((a, b) => b.rating - a.rating);
    if (isGuest) return base;

    // Personalize Featured Shop order from saved product categories/areas + user home areas
    const likedCats = new Set<ProductCategory>();
    const likedAreas = new Set<BroadArea>(userPrefs?.preferredAreas || []);
    for (const item of sourceItems) {
      if (isProductSaved(item.id)) {
        likedCats.add(item.category);
        likedAreas.add(item.shopArea);
      }
    }
    return [...base].sort((a, b) => {
      const score = (p: Product) =>
        (likedCats.has(p.category) ? 4 : 0) +
        (likedAreas.has(p.shopArea) ? 3 : 0) +
        (p.deliveryType === 'free' ? 1.5 : 0) +
        (p.rating >= 4.7 ? 1 : 0);
      return score(b) - score(a);
    });
  }, [
    products,
    services,
    marketMode,
    query,
    category,
    areaFilter,
    conditionFilter,
    deliveryFilter,
    offersOnly,
    sortBy,
    isGuest,
    userPrefs,
    isProductSaved,
  ]);

  const cartEntries = useMemo(
    () =>
      cartItems
        .map((ci) => {
          const prod = products.find((p) => p.id === ci.productId);
          return prod ? { ...ci, product: prod } : null;
        })
        .filter((x): x is { productId: string; quantity: number; product: Product } => !!x),
    [cartItems, products]
  );

  const cartSubtotal = cartEntries.reduce(
    (sum, e) => sum + e.product.price * e.quantity,
    0
  );
  const cartDelivery = cartEntries.reduce(
    (sum, e) => sum + (e.product.deliveryType === 'flat' ? e.product.deliveryFee : 0),
    0
  );

  const resetFilters = () => {
    setAreaFilter('All');
    setConditionFilter('All');
    setDeliveryFilter('All');
    setOffersOnly(false);
    setSortBy('featured');
    setCategory('All');
  };

  const handleCartCheckout = () => {
    if (cartEntries.length === 0) return;
    let placed = 0;
    const codes: string[] = [];
    for (const entry of cartEntries) {
      const res = createShopOrder(entry.product.id);
      if (res.ok && res.order) {
        placed += 1;
        codes.push(`${entry.product.title}: ${res.order.deliveryCode}`);
        removeFromCart(entry.product.id);
      }
    }
    setCartVisible(false);
    Alert.alert(
      placed > 0 ? `${placed} Order${placed > 1 ? 's' : ''} Placed` : 'Checkout Failed',
      placed > 0
        ? `100% held safely in Trusted Fund.\n\nDelivery Codes:\n${codes.join('\n')}`
        : 'Insufficient Nexa Wallet balance.'
    );
  };

  const bgGradient: readonly [string, string, string] = [palette.bg, palette.bg, palette.bg];
  const cardSurface = isDark ? palette.surface : '#FFFFFF';
  const softBorder = isDark ? palette.border : '#E2E8F0';

  return (
    <LinearGradient
      colors={bgGradient}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.container}
    >
      {/* Floating Header */}
      <View style={styles.header}>
        <AppHeader title="Nexa Market" eyebrow="PRODUCTS & NEXA SERVICES" />

        {/* Segmented Switcher */}
        <View
          style={[
            styles.modePill,
            { backgroundColor: isDark ? 'rgba(30,41,59,0.9)' : 'rgba(255,255,255,0.88)', borderColor: softBorder },
          ]}
        >
          {(
            [
              { key: 'products', label: 'Products', icon: 'bag-handle-outline' as const },
              { key: 'services', label: 'Nexa Services', icon: 'sparkles-outline' as const },
            ] as const
          ).map((tab) => {
            const active = marketMode === tab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                activeOpacity={0.85}
                onPress={() => {
                  setMarketMode(tab.key);
                  setCategory('All');
                  setConditionFilter('All');
                  setDeliveryFilter('All');
                }}
                style={[
                  styles.modeTab,
                  active && { backgroundColor: '#0284C7' },
                ]}
              >
                <Ionicons
                  name={tab.icon}
                  size={14}
                  color={active ? '#FFFFFF' : palette.textSecondary}
                />
                <Text
                  style={[
                    styles.modeTabText,
                    { color: active ? '#FFFFFF' : palette.textSecondary },
                  ]}
                >
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Search + Filter + Cart Row */}
        <View style={styles.searchRow}>
          <View
            style={[
              styles.searchBar,
              { backgroundColor: cardSurface, borderColor: softBorder },
            ]}
          >
            <Ionicons name="search" size={16} color={palette.textMuted} />
            <TextInput
              style={[styles.searchInput, { color: palette.text }]}
              value={query}
              onChangeText={setQuery}
              placeholder={
                marketMode === 'products'
                  ? 'Search TV, fridge, sneakers...'
                  : 'Search salon, fundi, cleaners...'
              }
              placeholderTextColor={palette.textMuted}
            />
            {query.length > 0 && (
              <TouchableOpacity onPress={() => setQuery('')}>
                <Ionicons name="close-circle" size={16} color={palette.textMuted} />
              </TouchableOpacity>
            )}
          </View>

          <TouchableOpacity
            style={[
              styles.actionIconBtn,
              {
                backgroundColor: activeFilterCount > 0 ? '#0284C7' : cardSurface,
                borderColor: activeFilterCount > 0 ? '#0284C7' : softBorder,
              },
            ]}
            onPress={() => setFilterVisible(true)}
          >
            <Ionicons
              name="options-outline"
              size={19}
              color={activeFilterCount > 0 ? '#FFFFFF' : palette.text}
            />
            {activeFilterCount > 0 && (
              <View style={styles.countBadge}>
                <Text style={styles.countBadgeText}>{activeFilterCount}</Text>
              </View>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.actionIconBtn,
              { backgroundColor: cardSurface, borderColor: softBorder },
            ]}
            onPress={() => setCartVisible(true)}
          >
            <Ionicons name="cart-outline" size={19} color={palette.text} />
            {cartCount > 0 && (
              <View style={[styles.countBadge, { backgroundColor: '#EA580C' }]}>
                <Text style={styles.countBadgeText}>{cartCount}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>

        {/* Collapsing Category Icon Row */}
        <Animated.View
          style={{
            height: catHeight,
            opacity: catOpacity,
            overflow: 'hidden',
          }}
        >
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterRow}
          >
            {visibleCategories.map((c) => {
              const active = category === c;
              return (
                <TouchableOpacity
                  key={c}
                  style={[
                    styles.catChip,
                    {
                      backgroundColor: active ? '#0F172A' : cardSurface,
                      borderColor: active ? '#0F172A' : softBorder,
                    },
                  ]}
                  onPress={() => setCategory(c)}
                >
                  {c !== 'All' && (
                    <Ionicons
                      name={CATEGORY_ICON[c]}
                      size={13}
                      color={active ? '#FFFFFF' : '#0284C7'}
                    />
                  )}
                  <Text
                    style={[
                      styles.catChipText,
                      { color: active ? '#FFFFFF' : palette.textSecondary },
                    ]}
                  >
                    {c}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </Animated.View>
      </View>

      {/* 2-Column Grid */}
      <Animated.ScrollView
        contentContainerStyle={styles.gridScroll}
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
        <View style={styles.metaBar}>
          <Text style={[styles.metaCount, { color: palette.textSecondary }]}>
            {filtered.length} {marketMode === 'products' ? 'products' : 'services'}
            {areaFilter !== 'All' ? ` in ${areaFilter}` : ''}
          </Text>
          {activeFilterCount > 0 && (
            <TouchableOpacity onPress={resetFilters}>
              <Text style={styles.clearText}>Clear filters</Text>
            </TouchableOpacity>
          )}
        </View>

        {filtered.length === 0 ? (
          <View style={styles.emptyBox}>
            <Ionicons name="storefront-outline" size={40} color={palette.textMuted} />
            <Text style={[styles.emptyTitle, { color: palette.text }]}>
              No matching {marketMode === 'products' ? 'products' : 'services'}
            </Text>
            <Text style={[styles.emptySub, { color: palette.textSecondary }]}>
              Reset your filters or search a different keyword.
            </Text>
          </View>
        ) : (
          <View style={styles.grid}>
            {filtered.map((p) => {
              const saved = isProductSaved(p.id);
              const isImg = p.imageUrl.startsWith('http');
              const isService = marketMode === 'services';
              return (
                <TouchableOpacity
                  key={p.id}
                  activeOpacity={0.92}
                  onPress={() => setSelected(p)}
                  style={[
                    styles.card,
                    {
                      width: CARD_WIDTH,
                      backgroundColor: cardSurface,
                      borderColor: softBorder,
                    },
                  ]}
                >
                  {/* Photo Area */}
                  <View
                    style={[
                      styles.cardImgWrap,
                      { backgroundColor: isImg ? '#E2E8F0' : p.imageUrl },
                    ]}
                  >
                    {isImg ? (
                      <Image
                        source={{ uri: p.imageUrl }}
                        style={styles.cardImg}
                        contentFit="cover"
                      />
                    ) : (
                      <Ionicons
                        name={CATEGORY_ICON[p.category]}
                        size={36}
                        color="rgba(255,255,255,0.9)"
                      />
                    )}
                    {p.deliveryType === 'free' && (
                      <View style={styles.freeBadge}>
                        <Text style={styles.freeBadgeText}>
                          {isService ? 'FREE VISIT' : 'FREE DEL.'}
                        </Text>
                      </View>
                    )}
                    <TouchableOpacity
                      style={styles.saveBtn}
                      onPress={() => toggleSaveProduct(p.id)}
                    >
                      <Ionicons
                        name={saved ? 'heart' : 'heart-outline'}
                        size={15}
                        color={saved ? '#EF4444' : '#0F172A'}
                      />
                    </TouchableOpacity>
                  </View>

                  {/* Card Info */}
                  <View style={styles.cardBody}>
                    <Text
                      style={[styles.cardTitle, { color: palette.text }]}
                      numberOfLines={2}
                    >
                      {p.title}
                    </Text>
                    <Text style={styles.cardPrice}>{formatKES(p.price)}</Text>
                    <View style={styles.cardSellerRow}>
                      <Text
                        style={[styles.cardArea, { color: palette.textMuted }]}
                        numberOfLines={1}
                      >
                        {p.shopArea}
                      </Text>
                      <View style={styles.ratingMini}>
                        <Ionicons name="star" size={11} color="#F59E0B" />
                        <Text style={[styles.ratingMiniText, { color: palette.textSecondary }]}>
                          {p.rating.toFixed(1)}
                        </Text>
                      </View>
                    </View>

                    {/* Quick Action Button */}
                    {isService ? (
                      <TouchableOpacity
                        style={styles.quickBtnService}
                        onPress={() => setSelected(p)}
                      >
                        <Ionicons name="calendar-outline" size={13} color="#FFFFFF" />
                        <Text style={styles.quickBtnText}>Book Slot</Text>
                      </TouchableOpacity>
                    ) : (
                      <TouchableOpacity
                        style={styles.quickBtnCart}
                        onPress={() => {
                          const res = addToCart(p.id);
                          if (!res.ok) Alert.alert('Notice', res.message);
                        }}
                      >
                        <Ionicons name="cart-outline" size={13} color="#FFFFFF" />
                        <Text style={styles.quickBtnText}>Add to Cart</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </Animated.ScrollView>

      {/* Dedicated Full-Screen Product / Service Detail Page */}
      <Modal
        visible={!!selected}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={() => setSelected(null)}
      >
        {selected && (
          <ProductDetailScreen
            product={selected}
            onClose={() => setSelected(null)}
            onSelectProduct={(next) => setSelected(next)}
            onOpenThread={onOpenThread}
          />
        )}
      </Modal>

      {/* Jumia / Naivas-style Filter Sheet (Separate per mode) */}
      <Modal
        visible={filterVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setFilterVisible(false)}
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
                Filter {marketMode === 'products' ? 'Products' : 'Services'}
              </Text>
              <TouchableOpacity onPress={() => setFilterVisible(false)}>
                <Ionicons name="close" size={22} color={palette.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 420 }} showsVerticalScrollIndicator={false}>
              {/* Sort */}
              <Text style={[styles.filterHeading, { color: palette.text }]}>Sort by</Text>
              <View style={styles.chipsWrap}>
                {(
                  [
                    { key: 'featured', label: 'Featured' },
                    { key: 'price_asc', label: 'Price: Low → High' },
                    ...(marketMode === 'products'
                      ? [{ key: 'price_desc', label: 'Price: High → Low' }]
                      : []),
                    { key: 'rating', label: 'Top Rated' },
                  ] as { key: SortOption; label: string }[]
                ).map((s) => {
                  const active = sortBy === s.key;
                  return (
                    <TouchableOpacity
                      key={s.key}
                      style={[
                        styles.sheetChip,
                        {
                          backgroundColor: active ? '#0284C7' : palette.bg,
                          borderColor: active ? '#0284C7' : softBorder,
                        },
                      ]}
                      onPress={() => setSortBy(s.key)}
                    >
                      <Text style={{ fontSize: 12.5, fontWeight: '700', color: active ? '#FFFFFF' : palette.text }}>
                        {s.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Shop Area */}
              <Text style={[styles.filterHeading, { color: palette.text }]}>Area</Text>
              <View style={styles.chipsWrap}>
                {(['All', ...NAIROBI_AREAS] as const).map((a) => {
                  const active = areaFilter === a;
                  return (
                    <TouchableOpacity
                      key={a}
                      style={[
                        styles.sheetChip,
                        {
                          backgroundColor: active ? '#0284C7' : palette.bg,
                          borderColor: active ? '#0284C7' : softBorder,
                        },
                      ]}
                      onPress={() => setAreaFilter(a)}
                    >
                      <Text style={{ fontSize: 12.5, fontWeight: '700', color: active ? '#FFFFFF' : palette.text }}>
                        {a === 'All' ? 'All Areas' : a}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Offers & Deals */}
              <Text style={[styles.filterHeading, { color: palette.text }]}>Offers & Deals</Text>
              <View style={styles.chipsWrap}>
                <TouchableOpacity
                  style={[
                    styles.sheetChip,
                    {
                      backgroundColor: offersOnly ? '#D97706' : palette.bg,
                      borderColor: offersOnly ? '#D97706' : softBorder,
                    },
                  ]}
                  onPress={() => setOffersOnly((prev) => !prev)}
                >
                  <Text style={{ fontSize: 12.5, fontWeight: '700', color: offersOnly ? '#FFFFFF' : palette.text }}>
                    {offersOnly ? '✓ Offers & Alerts Only' : 'Offers & Top Deals'}
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Products-only filters */}
              {marketMode === 'products' && (
                <>
                  <Text style={[styles.filterHeading, { color: palette.text }]}>Condition</Text>
                  <View style={styles.chipsWrap}>
                    {(['All', 'New', 'Refurbished', 'Used'] as ConditionFilter[]).map((c) => {
                      const active = conditionFilter === c;
                      return (
                        <TouchableOpacity
                          key={c}
                          style={[
                            styles.sheetChip,
                            {
                              backgroundColor: active ? '#0284C7' : palette.bg,
                              borderColor: active ? '#0284C7' : softBorder,
                            },
                          ]}
                          onPress={() => setConditionFilter(c)}
                        >
                          <Text style={{ fontSize: 12.5, fontWeight: '700', color: active ? '#FFFFFF' : palette.text }}>
                            {c}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  <Text style={[styles.filterHeading, { color: palette.text }]}>Delivery</Text>
                  <View style={styles.chipsWrap}>
                    {(
                      [
                        { key: 'All', label: 'All Options' },
                        { key: 'Free', label: 'Free Delivery Only' },
                      ] as { key: DeliveryFilter; label: string }[]
                    ).map((d) => {
                      const active = deliveryFilter === d.key;
                      return (
                        <TouchableOpacity
                          key={d.key}
                          style={[
                            styles.sheetChip,
                            {
                              backgroundColor: active ? '#059669' : palette.bg,
                              borderColor: active ? '#059669' : softBorder,
                            },
                          ]}
                          onPress={() => setDeliveryFilter(d.key)}
                        >
                          <Text style={{ fontSize: 12.5, fontWeight: '700', color: active ? '#FFFFFF' : palette.text }}>
                            {d.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </>
              )}
            </ScrollView>

            <View style={styles.sheetActions}>
              <TouchableOpacity
                style={[styles.sheetCancelBtn, { borderColor: softBorder }]}
                onPress={resetFilters}
              >
                <Text style={{ fontSize: 14, fontWeight: '700', color: palette.textSecondary }}>
                  Reset
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.sheetSubmitBtn, { backgroundColor: '#0284C7' }]}
                onPress={() => setFilterVisible(false)}
              >
                <Text style={{ fontSize: 14, fontWeight: '800', color: '#FFFFFF' }}>
                  Show {filtered.length} Results
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Cart Drawer Modal */}
      <Modal
        visible={cartVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setCartVisible(false)}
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
                Your Cart ({cartCount})
              </Text>
              <TouchableOpacity onPress={() => setCartVisible(false)}>
                <Ionicons name="close" size={22} color={palette.textSecondary} />
              </TouchableOpacity>
            </View>

            {cartEntries.length === 0 ? (
              <View style={{ alignItems: 'center', paddingVertical: 30, gap: 6 }}>
                <Ionicons name="cart-outline" size={34} color={palette.textMuted} />
                <Text style={{ fontSize: 14, fontWeight: '700', color: palette.text }}>
                  Your cart is empty
                </Text>
                <Text style={{ fontSize: 12.5, color: palette.textSecondary }}>
                  Tap “Add to Cart” on any product card.
                </Text>
              </View>
            ) : (
              <>
                <ScrollView style={{ maxHeight: 280 }}>
                  {cartEntries.map((entry) => (
                    <View
                      key={entry.productId}
                      style={[
                        styles.cartRow,
                        { backgroundColor: palette.bg, borderColor: softBorder },
                      ]}
                    >
                      <View
                        style={[
                          styles.cartThumb,
                          {
                            backgroundColor: entry.product.imageUrl.startsWith('http')
                              ? '#E2E8F0'
                              : entry.product.imageUrl,
                          },
                        ]}
                      >
                        {entry.product.imageUrl.startsWith('http') ? (
                          <Image
                            source={{ uri: entry.product.imageUrl }}
                            style={styles.cardImg}
                            contentFit="cover"
                          />
                        ) : (
                          <Ionicons
                            name={CATEGORY_ICON[entry.product.category]}
                            size={20}
                            color="#FFFFFF"
                          />
                        )}
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text
                          style={{ fontSize: 13, fontWeight: '800', color: palette.text }}
                          numberOfLines={1}
                        >
                          {entry.product.title}
                        </Text>
                        <Text style={{ fontSize: 12, color: palette.textSecondary }}>
                          Qty {entry.quantity} • {formatKES(entry.product.price * entry.quantity)}
                        </Text>
                      </View>
                      <TouchableOpacity onPress={() => removeFromCart(entry.productId)}>
                        <Ionicons name="trash-outline" size={18} color="#DC2626" />
                      </TouchableOpacity>
                    </View>
                  ))}
                </ScrollView>

                <View style={[styles.cartTotals, { borderTopColor: softBorder }]}>
                  <View style={styles.totalLine}>
                    <Text style={{ color: palette.textSecondary, fontSize: 13 }}>Subtotal</Text>
                    <Text style={{ color: palette.text, fontWeight: '700' }}>
                      {formatKES(cartSubtotal)}
                    </Text>
                  </View>
                  <View style={styles.totalLine}>
                    <Text style={{ color: palette.textSecondary, fontSize: 13 }}>Delivery</Text>
                    <Text style={{ color: cartDelivery === 0 ? '#059669' : palette.text, fontWeight: '700' }}>
                      {cartDelivery === 0 ? 'Free' : formatKES(cartDelivery)}
                    </Text>
                  </View>
                  <View style={styles.totalLine}>
                    <Text style={{ color: palette.text, fontSize: 15, fontWeight: '900' }}>
                      Total
                    </Text>
                    <Text style={{ color: '#0284C7', fontSize: 16, fontWeight: '900' }}>
                      {formatKES(cartSubtotal + cartDelivery)}
                    </Text>
                  </View>
                </View>

                <TouchableOpacity
                  style={[styles.sheetSubmitBtn, { backgroundColor: '#059669', marginTop: 10 }]}
                  onPress={handleCartCheckout}
                >
                  <Text style={{ fontSize: 14.5, fontWeight: '800', color: '#FFFFFF' }}>
                    Checkout with Trusted Fund
                  </Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </View>
      </Modal>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.sm,
    gap: 8,
  },
  modePill: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  modeTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    borderRadius: Radii.pill,
  },
  modeTabText: { fontSize: 12.5, fontWeight: '800' },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  searchBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: Radii.pill,
    paddingHorizontal: Spacing.md,
    paddingVertical: 9,
    borderWidth: 1,
  },
  searchInput: { flex: 1, fontSize: 13 },
  actionIconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  countBadge: {
    position: 'absolute',
    top: -3,
    right: -3,
    backgroundColor: '#0F172A',
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  countBadgeText: { color: '#FFFFFF', fontSize: 10, fontWeight: '900' },
  filterRow: { gap: 8, paddingVertical: 4 },
  catChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  catChipText: { fontSize: 12, fontWeight: '700' },
  gridScroll: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: 110,
  },
  metaBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  metaCount: { fontSize: 12, fontWeight: '700' },
  clearText: { fontSize: 12, fontWeight: '800', color: '#0284C7' },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: GRID_GAP,
  },
  card: {
    borderRadius: Radii.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  cardImgWrap: {
    height: 128,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  cardImg: { width: '100%', height: '100%' },
  freeBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: '#059669',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: Radii.pill,
  },
  freeBadgeText: { color: '#FFFFFF', fontSize: 9.5, fontWeight: '900' },
  saveBtn: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardBody: { padding: 9, gap: 3 },
  cardTitle: { fontSize: 12.5, fontWeight: '800', minHeight: 33 },
  cardPrice: { fontSize: 14.5, fontWeight: '900', color: '#0284C7' },
  cardSellerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  cardArea: { fontSize: 11, fontWeight: '600', flex: 1 },
  ratingMini: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  ratingMiniText: { fontSize: 11, fontWeight: '700' },
  quickBtnCart: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: '#0F172A',
    paddingVertical: 7,
    borderRadius: Radii.sm,
  },
  quickBtnService: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: '#059669',
    paddingVertical: 7,
    borderRadius: Radii.sm,
  },
  quickBtnText: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '800' },
  emptyBox: { alignItems: 'center', paddingVertical: 60, gap: 8 },
  emptyTitle: { fontSize: 16, fontWeight: '800' },
  emptySub: { fontSize: 13, textAlign: 'center' },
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
    marginBottom: Spacing.sm,
  },
  sheetTitle: { fontSize: 18, fontWeight: '900' },
  filterHeading: { fontSize: 13.5, fontWeight: '800', marginTop: 12, marginBottom: 8 },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  sheetChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  sheetActions: { flexDirection: 'row', gap: 10, marginTop: Spacing.lg },
  sheetCancelBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: Radii.md,
    borderWidth: 1,
    alignItems: 'center',
  },
  sheetSubmitBtn: {
    flex: 2,
    paddingVertical: 13,
    borderRadius: Radii.md,
    alignItems: 'center',
  },
  cartRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 8,
    borderRadius: Radii.md,
    borderWidth: 1,
    marginBottom: 8,
  },
  cartThumb: {
    width: 46,
    height: 46,
    borderRadius: Radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  cartTotals: {
    borderTopWidth: 1,
    marginTop: 8,
    paddingTop: 10,
    gap: 5,
  },
  totalLine: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
