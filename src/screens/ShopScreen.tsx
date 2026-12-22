import React, { useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppHeader } from '../components/AppHeader';
import { Badge } from '../components/Badge';
import { NAIROBI_AREAS } from '../data/mockData';
import { useNexa } from '../store/NexaStore';
import { formatKES, Radii, Spacing } from '../theme';
import { BroadArea, Product, ProductCategory } from '../types';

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

export const ShopScreen: React.FC<{ onOpenThread: (threadId: string) => void }> = ({
  onOpenThread,
}) => {
  const { palette, products, createShopOrder, openOrFindThread } = useNexa();
  const [marketMode, setMarketMode] = useState<'products' | 'services'>('products');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'All' | ProductCategory>('All');
  const [areaFilter, setAreaFilter] = useState<'All' | BroadArea>('All');
  const [selected, setSelected] = useState<Product | null>(null);

  const visibleCategories: ('All' | ProductCategory)[] = [
    'All',
    ...(marketMode === 'products' ? PRODUCT_CATEGORIES : SERVICE_CATEGORIES),
  ];

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const allowedSet = new Set(
      marketMode === 'products' ? PRODUCT_CATEGORIES : SERVICE_CATEGORIES
    );
    return products.filter((p) => {
      if (!allowedSet.has(p.category)) return false;
      if (category !== 'All' && p.category !== category) return false;
      if (areaFilter !== 'All' && p.shopArea !== areaFilter) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.merchantName.toLowerCase().includes(q) ||
        p.shopArea.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [products, marketMode, query, category, areaFilter]);

  const handleOrder = (p: Product) => {
    const res = createShopOrder(p.id);
    if (!res.ok) {
      Alert.alert('Order Failed', res.message);
      return;
    }
    Alert.alert(
      'Trusted Fund Active',
      `100% (${formatKES(res.order?.totalAmount || 0)}) held in Nexa Hub.\n\nMerchant sees ${formatKES(
        res.order?.reservedAmount || 0
      )} (50% Reserved).\n\nDelivery Code: ${res.order?.deliveryCode}\n\nShare ONLY after inspecting your item or confirming service completion.`
    );
    setSelected(null);
  };

  const handleAskMerchant = (p: Product) => {
    const id = openOrFindThread({
      channel: 'shop',
      title: p.title,
      subtitle: `${p.merchantName} • Delivery Code`,
      counterpartName: p.merchantName,
      counterpartRole: 'merchant',
      verified: true,
    });
    setSelected(null);
    onOpenThread(id);
  };

  return (
    <View style={[styles.container, { backgroundColor: palette.bg }]}>
      <View
        style={[
          styles.header,
          { backgroundColor: palette.surface, borderBottomColor: palette.border },
        ]}
      >
        <AppHeader title="Nexa Market" eyebrow="PRODUCTS & NEXA SERVICES" />

        <View
          style={{
            flexDirection: 'row',
            gap: 8,
            marginTop: Spacing.sm,
            marginBottom: Spacing.sm,
            backgroundColor: palette.surfaceMuted,
            padding: 4,
            borderRadius: Radii.pill,
          }}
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
                }}
                style={{
                  flex: 1,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  paddingVertical: 8,
                  borderRadius: Radii.pill,
                  backgroundColor: active ? palette.surface : 'transparent',
                }}
              >
                <Ionicons
                  name={tab.icon}
                  size={14}
                  color={active ? palette.accent : palette.textSecondary}
                />
                <Text
                  style={{
                    fontSize: 13,
                    fontWeight: '800',
                    color: active ? palette.text : palette.textSecondary,
                  }}
                >
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View
          style={[
            styles.searchBar,
            { backgroundColor: palette.bg, borderColor: palette.border },
          ]}
        >
          <Ionicons name="search" size={16} color={palette.textMuted} />
          <TextInput
            style={[styles.searchInput, { color: palette.text }]}
            value={query}
            onChangeText={setQuery}
            placeholder={
              marketMode === 'products'
                ? 'Search TV, fridge, shop name, or location...'
                : 'Search salon, kinyozi, massage, food, cleaners...'
            }
            placeholderTextColor={palette.textMuted}
          />
        </View>

        {/* Shop Location filter pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {(['All', ...NAIROBI_AREAS] as const).map((a) => {
            const active = areaFilter === a;
            return (
              <TouchableOpacity
                key={a}
                style={[
                  styles.filterPill,
                  {
                    backgroundColor: active ? palette.accent : palette.bg,
                    borderColor: active ? palette.accent : palette.borderStrong,
                  },
                ]}
                onPress={() => setAreaFilter(a)}
              >
                <Ionicons
                  name="location-outline"
                  size={12}
                  color={active ? '#FFFFFF' : palette.textSecondary}
                />
                <Text
                  style={[
                    styles.filterText,
                    { color: active ? '#FFFFFF' : palette.textSecondary },
                  ]}
                >
                  {a === 'All' ? 'All Shop Areas' : a}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Category pills */}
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
                  styles.filterPill,
                  {
                    backgroundColor: active ? palette.primary : palette.surfaceMuted,
                    borderColor: active ? palette.primary : palette.border,
                  },
                ]}
                onPress={() => setCategory(c)}
              >
                <Text
                  style={[
                    styles.filterText,
                    { color: active ? palette.primaryFg : palette.textSecondary },
                  ]}
                >
                  {c}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView contentContainerStyle={styles.listScroll}>
        {filtered.length === 0 ? (
          <View style={styles.emptyBox}>
            <Ionicons name="storefront-outline" size={38} color={palette.textMuted} />
            <Text style={[styles.emptyTitle, { color: palette.text }]}>
              No shops matched
            </Text>
            <Text style={[styles.emptySub, { color: palette.textSecondary }]}>
              Try selecting “All Shop Areas” or clearing your search.
            </Text>
          </View>
        ) : (
          filtered.map((p) => (
            <TouchableOpacity
              key={p.id}
              style={[
                styles.productCard,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}
              activeOpacity={0.88}
              onPress={() => setSelected(p)}
            >
              <View style={[styles.thumb, { backgroundColor: p.imageUrl }]}>
                <Ionicons
                  name={CATEGORY_ICON[p.category]}
                  size={30}
                  color="rgba(255,255,255,0.88)"
                />
              </View>
              <View style={styles.info}>
                <Text style={[styles.prodTitle, { color: palette.text }]} numberOfLines={2}>
                  {p.title}
                </Text>
                <Text style={[styles.price, { color: palette.accent }]}>
                  {formatKES(p.price)}
                </Text>
                <View style={styles.sellerRow}>
                  <Ionicons name="location" size={12} color={palette.accent} />
                  <Text
                    style={[styles.sellerText, { color: palette.textSecondary }]}
                    numberOfLines={1}
                  >
                    {p.merchantName} • {p.shopArea}
                  </Text>
                </View>
                <View style={styles.metaRow}>
                  <Badge
                    label={
                      p.deliveryType === 'free'
                        ? 'Free Delivery'
                        : `Delivery ${formatKES(p.deliveryFee)}`
                    }
                    tone={p.deliveryType === 'free' ? 'emerald' : 'muted'}
                    small
                  />
                  <Badge label={`★ ${p.rating.toFixed(1)}`} tone="amber" small />
                </View>
              </View>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>

      <Modal
        visible={!!selected}
        animationType="slide"
        transparent
        onRequestClose={() => setSelected(null)}
      >
        <View style={[styles.modalBackdrop, { backgroundColor: palette.overlay }]}>
          <View style={[styles.modalSheet, { backgroundColor: palette.bg }]}>
            {selected && (
              <ScrollView>
                <View style={styles.modalHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.modalTitle, { color: palette.text }]}>
                      {selected.title}
                    </Text>
                    <Text style={[styles.modalSub, { color: palette.textSecondary }]}>
                      {selected.merchantName} • {selected.shopArea}
                    </Text>
                  </View>
                  <TouchableOpacity onPress={() => setSelected(null)}>
                    <Ionicons name="close-circle" size={28} color={palette.textMuted} />
                  </TouchableOpacity>
                </View>

                <Text style={[styles.modalPrice, { color: palette.accent }]}>
                  {formatKES(selected.price)}
                </Text>
                <Text style={[styles.modalDesc, { color: palette.textSecondary }]}>
                  {selected.description}
                </Text>

                <View
                  style={[
                    styles.escrowCard,
                    {
                      backgroundColor: palette.emeraldSoft,
                      borderColor: palette.emerald + '55',
                    },
                  ]}
                >
                  <View style={styles.escrowTitleRow}>
                    <Ionicons
                      name="shield-checkmark"
                      size={18}
                      color={palette.emerald}
                    />
                    <Text style={[styles.escrowTitle, { color: palette.emeraldText }]}>
                      Trusted Fund + 50% Reserved Display
                    </Text>
                  </View>
                  <Text style={[styles.escrowBody, { color: palette.emeraldText }]}>
                    100% ({formatKES(
                      selected.price +
                        (selected.deliveryType === 'flat' ? selected.deliveryFee : 0)
                    )}) stays in Nexa Hub. Merchant sees 50% Reserved immediately, and 100% releases only when you enter your Delivery Code.
                  </Text>
                </View>

                <TouchableOpacity
                  style={[styles.orderBtn, { backgroundColor: palette.emerald }]}
                  onPress={() => handleOrder(selected)}
                >
                  <Ionicons name="shield-checkmark" size={18} color="#FFFFFF" />
                  <Text style={styles.orderBtnText}>Order with Trusted Fund</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.chatBtn,
                    {
                      backgroundColor: palette.surface,
                      borderColor: palette.borderStrong,
                    },
                  ]}
                  onPress={() => handleAskMerchant(selected)}
                >
                  <Ionicons name="chatbubble-outline" size={16} color={palette.text} />
                  <Text style={[styles.chatBtnText, { color: palette.text }]}>
                    Message Seller in Inbox
                  </Text>
                </TouchableOpacity>
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.sm,
    borderBottomWidth: 1,
    gap: 8,
  },
  titleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: { fontSize: 22, fontWeight: '900' },
  subtitle: { fontSize: 12 },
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
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  filterText: { fontSize: 11, fontWeight: '700' },
  listScroll: { padding: Spacing.lg, gap: Spacing.md, paddingBottom: 110 },
  productCard: {
    flexDirection: 'row',
    borderRadius: Radii.lg,
    padding: Spacing.sm + 2,
    borderWidth: 1,
    gap: Spacing.md,
  },
  thumb: {
    width: 92,
    height: 102,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  info: { flex: 1, justifyContent: 'space-between' },
  prodTitle: { fontSize: 14, fontWeight: '800' },
  price: { fontSize: 16, fontWeight: '900' },
  sellerRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  sellerText: { fontSize: 12, flex: 1 },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 2 },
  emptyBox: { alignItems: 'center', paddingVertical: 60, gap: 8 },
  emptyTitle: { fontSize: 16, fontWeight: '800' },
  emptySub: { fontSize: 13, textAlign: 'center' },
  modalBackdrop: { flex: 1, justifyContent: 'flex-end' },
  modalSheet: {
    borderTopLeftRadius: Radii.xl,
    borderTopRightRadius: Radii.xl,
    padding: Spacing.xl,
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: Spacing.sm,
  },
  modalTitle: { fontSize: 19, fontWeight: '900' },
  modalSub: { fontSize: 13 },
  modalPrice: { fontSize: 24, fontWeight: '900', marginBottom: Spacing.sm },
  modalDesc: { fontSize: 14, lineHeight: 20, marginBottom: Spacing.lg },
  escrowCard: {
    borderRadius: Radii.md,
    padding: Spacing.md,
    borderWidth: 1,
    marginBottom: Spacing.lg,
  },
  escrowTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  escrowTitle: { fontSize: 13, fontWeight: '800' },
  escrowBody: { fontSize: 12, lineHeight: 18 },
  orderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: Radii.pill,
    marginBottom: Spacing.sm,
  },
  orderBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  chatBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    paddingVertical: 13,
    borderRadius: Radii.pill,
  },
  chatBtnText: { fontSize: 14, fontWeight: '700' },
});
