import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Radii, Spacing } from '../theme';
import { useNexa } from '../store/NexaStore';

interface WelcomeShowcaseProps {
  slideIdx: number;
}

export const WelcomeShowcase: React.FC<WelcomeShowcaseProps> = ({ slideIdx }) => {
  const { palette } = useNexa();
  const isDark = palette.mode === 'dark';

  const floatA = useRef(new Animated.Value(0)).current;
  const floatB = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(1)).current;
  const enterAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loopA = Animated.loop(
      Animated.sequence([
        Animated.timing(floatA, {
          toValue: -8,
          duration: 2400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(floatA, {
          toValue: 0,
          duration: 2400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );

    const loopB = Animated.loop(
      Animated.sequence([
        Animated.timing(floatB, {
          toValue: 6,
          duration: 2900,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(floatB, {
          toValue: 0,
          duration: 2900,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );

    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1.14,
          duration: 1300,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 1,
          duration: 1300,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );

    loopA.start();
    loopB.start();
    pulseLoop.start();
    return () => {
      loopA.stop();
      loopB.stop();
      pulseLoop.stop();
    };
  }, [floatA, floatB, pulse]);

  useEffect(() => {
    enterAnim.setValue(0);
    Animated.spring(enterAnim, {
      toValue: 1,
      friction: 7,
      tension: 65,
      useNativeDriver: true,
    }).start();
  }, [slideIdx, enterAnim]);

  const scale = enterAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.94, 1],
  });
  const translateY = enterAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [16, 0],
  });

  if (slideIdx === 0) {
    return (
      <Animated.View
        style={[
          styles.stageWrap,
          { opacity: enterAnim, transform: [{ scale }, { translateY }] },
        ]}
      >
        <LinearGradient
          colors={isDark ? ['#2C1A0E', '#171C2E'] : ['#FFF1E6', '#FDE2CC']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[
            styles.canvas,
            { borderColor: isDark ? '#4A2C16' : '#F6C8A4' },
          ]}
        >
          {/* Decorative soft glow circle */}
          <View
            style={[
              styles.glowOrb,
              {
                backgroundColor: isDark
                  ? 'rgba(249,115,22,0.22)'
                  : 'rgba(249,115,22,0.18)',
                top: -28,
                right: -24,
              },
            ]}
          />

          {/* Top live badge */}
          <View style={styles.topBadgeRow}>
            <View
              style={[
                styles.livePill,
                { backgroundColor: isDark ? '#0F172A' : '#FFFFFF' },
              ]}
            >
              <Animated.View
                style={[styles.liveDot, { transform: [{ scale: pulse }] }]}
              />
              <Text
                style={[
                  styles.livePillText,
                  { color: isDark ? '#F8FAFC' : '#0F172A' },
                ]}
              >
                Live Tours • Nairobi
              </Text>
            </View>
            <View style={styles.starPill}>
              <Ionicons name="star" size={12} color="#F59E0B" />
              <Text style={styles.starPillText}>4.9</Text>
            </View>
          </View>

          {/* Main floating property card */}
          <Animated.View
            style={[
              styles.listingCard,
              {
                backgroundColor: isDark ? '#151E32' : '#FFFFFF',
                borderColor: isDark ? '#25324B' : '#F1E7DC',
                transform: [{ translateY: floatA }],
              },
            ]}
          >
            <LinearGradient
              colors={['#EA580C', '#FB923C']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.listingThumb}
            >
              <Ionicons name="home" size={32} color="#FFFFFF" />
              <View style={styles.thumbTag}>
                <Text style={styles.thumbTagText}>VIDEO</Text>
              </View>
            </LinearGradient>
            <View style={{ flex: 1 }}>
              <Text
                style={[
                  styles.cardTitle,
                  { color: isDark ? '#F8FAFC' : '#0F172A' },
                ]}
              >
                Sunview Bedsitter
              </Text>
              <Text
                style={[
                  styles.cardSub,
                  { color: isDark ? '#CBD5E1' : '#475569' },
                ]}
              >
                Githurai 44 • Near Stage
              </Text>
              <View style={styles.priceRow}>
                <Text style={styles.priceText}>KES 7,500</Text>
                <Text
                  style={[
                    styles.perMonth,
                    { color: isDark ? '#94A3B8' : '#64748B' },
                  ]}
                >
                  /mo
                </Text>
              </View>
            </View>
          </Animated.View>

          {/* Secondary floating landmark chips */}
          <Animated.View
            style={[
              styles.chipRow,
              { transform: [{ translateY: floatB }] },
            ]}
          >
            <View
              style={[
                styles.miniChip,
                {
                  backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                  borderColor: isDark ? '#334155' : '#EFE2D6',
                },
              ]}
            >
              <Ionicons name="water-outline" size={13} color="#F97316" />
              <Text
                style={[
                  styles.miniChipText,
                  { color: isDark ? '#F8FAFC' : '#0F172A' },
                ]}
              >
                24/7 Water
              </Text>
            </View>
            <View
              style={[
                styles.miniChip,
                {
                  backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                  borderColor: isDark ? '#334155' : '#EFE2D6',
                },
              ]}
            >
              <Ionicons name="bus-outline" size={13} color="#F97316" />
              <Text
                style={[
                  styles.miniChipText,
                  { color: isDark ? '#F8FAFC' : '#0F172A' },
                ]}
              >
                3 min to Stage
              </Text>
            </View>
            <View
              style={[
                styles.miniChip,
                {
                  backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                  borderColor: isDark ? '#334155' : '#EFE2D6',
                },
              ]}
            >
              <Ionicons name="school-outline" size={13} color="#F97316" />
              <Text
                style={[
                  styles.miniChipText,
                  { color: isDark ? '#F8FAFC' : '#0F172A' },
                ]}
              >
                School Nearby
              </Text>
            </View>
          </Animated.View>
        </LinearGradient>
      </Animated.View>
    );
  }

  if (slideIdx === 1) {
    return (
      <Animated.View
        style={[
          styles.stageWrap,
          { opacity: enterAnim, transform: [{ scale }, { translateY }] },
        ]}
      >
        <LinearGradient
          colors={isDark ? ['#062C22', '#0E1C2A'] : ['#E6FAF2', '#CCF2E3']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[
            styles.canvas,
            { borderColor: isDark ? '#0D4A3A' : '#A1E4CA' },
          ]}
        >
          <View
            style={[
              styles.glowOrb,
              {
                backgroundColor: isDark
                  ? 'rgba(16,185,129,0.22)'
                  : 'rgba(5,150,105,0.16)',
                bottom: -36,
                left: -26,
              },
            ]}
          />

          {/* Pulsing Trust Shield */}
          <View style={styles.shieldCenter}>
            <Animated.View
              style={[
                styles.shieldRing,
                {
                  borderColor: isDark
                    ? 'rgba(16,185,129,0.45)'
                    : 'rgba(5,150,105,0.32)',
                  transform: [{ scale: pulse }],
                },
              ]}
            />
            <LinearGradient
              colors={['#059669', '#10B981']}
              style={styles.shieldCore}
            >
              <Ionicons name="shield-checkmark" size={34} color="#FFFFFF" />
            </LinearGradient>
          </View>

          <Animated.View
            style={[
              styles.escrowCard,
              {
                backgroundColor: isDark ? '#151E32' : '#FFFFFF',
                borderColor: isDark ? '#25324B' : '#D3EFE3',
                transform: [{ translateY: floatA }],
              },
            ]}
          >
            <Text style={styles.escrowLabel}>TRUSTED FUND ESCROW</Text>
            <Text
              style={[
                styles.escrowAmount,
                { color: isDark ? '#F8FAFC' : '#0F172A' },
              ]}
            >
              100% Protected Until Verified
            </Text>
            <View style={styles.codeRow}>
              <View
                style={[
                  styles.codePill,
                  {
                    backgroundColor: isDark ? '#063729' : '#ECFDF5',
                  },
                ]}
              >
                <Ionicons name="key-outline" size={14} color="#059669" />
                <Text style={styles.codePillText}>Check-In PIN</Text>
              </View>
              <View
                style={[
                  styles.codePill,
                  {
                    backgroundColor: isDark ? '#2E1E12' : '#FFF7ED',
                  },
                ]}
              >
                <Ionicons name="cube-outline" size={14} color="#EA580C" />
                <Text style={[styles.codePillText, { color: '#EA580C' }]}>
                  Delivery Code
                </Text>
              </View>
            </View>
          </Animated.View>
        </LinearGradient>
      </Animated.View>
    );
  }

  return (
    <Animated.View
      style={[
        styles.stageWrap,
        { opacity: enterAnim, transform: [{ scale }, { translateY }] },
      ]}
    >
      <LinearGradient
        colors={isDark ? ['#1B1E34', '#2A1B14'] : ['#F3F0FF', '#FFF1E6']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[
          styles.canvas,
          { borderColor: isDark ? '#323656' : '#E2DAF8' },
        ]}
      >
        <View
          style={[
            styles.glowOrb,
            {
              backgroundColor: isDark
                ? 'rgba(251,146,60,0.2)'
                : 'rgba(249,115,22,0.16)',
              top: -22,
              left: -18,
            },
          ]}
        />

        <View style={styles.topBadgeRow}>
          <View
            style={[
              styles.livePill,
              { backgroundColor: isDark ? '#0F172A' : '#FFFFFF' },
            ]}
          >
            <Ionicons name="storefront" size={13} color="#F97316" />
            <Text
              style={[
                styles.livePillText,
                { color: isDark ? '#F8FAFC' : '#0F172A' },
              ]}
            >
              Same-Area Local Shops
            </Text>
          </View>
        </View>

        <View style={styles.shopGrid}>
          <Animated.View
            style={[
              styles.shopMiniCard,
              {
                backgroundColor: isDark ? '#151E32' : '#FFFFFF',
                borderColor: isDark ? '#25324B' : '#EAE4DC',
                transform: [{ translateY: floatA }],
              },
            ]}
          >
            <LinearGradient
              colors={['#0F172A', '#334155']}
              style={styles.shopThumb}
            >
              <Ionicons name="tv-outline" size={26} color="#F97316" />
            </LinearGradient>
            <Text
              style={[
                styles.shopItemTitle,
                { color: isDark ? '#F8FAFC' : '#0F172A' },
              ]}
            >
              Smart TVs
            </Text>
            <Text
              style={[
                styles.shopItemSub,
                { color: isDark ? '#94A3B8' : '#64748B' },
              ]}
            >
              Ruaraka
            </Text>
          </Animated.View>

          <Animated.View
            style={[
              styles.shopMiniCard,
              {
                backgroundColor: isDark ? '#151E32' : '#FFFFFF',
                borderColor: isDark ? '#25324B' : '#EAE4DC',
                transform: [{ translateY: floatB }],
              },
            ]}
          >
            <LinearGradient
              colors={['#EA580C', '#F59E0B']}
              style={styles.shopThumb}
            >
              <Ionicons name="footsteps-outline" size={26} color="#FFFFFF" />
            </LinearGradient>
            <Text
              style={[
                styles.shopItemTitle,
                { color: isDark ? '#F8FAFC' : '#0F172A' },
              ]}
            >
              Fresh Kicks
            </Text>
            <Text
              style={[
                styles.shopItemSub,
                { color: isDark ? '#94A3B8' : '#64748B' },
              ]}
            >
              Kasarani
            </Text>
          </Animated.View>
        </View>

        <View
          style={[
            styles.verifiedBanner,
            {
              backgroundColor: isDark ? '#063729' : '#ECFDF5',
            },
          ]}
        >
          <Ionicons name="checkmark-circle" size={16} color="#059669" />
          <Text style={styles.verifiedBannerText}>
            Real storefront location shown before you order
          </Text>
        </View>
      </LinearGradient>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  stageWrap: {
    width: '100%',
    marginBottom: Spacing.xl,
  },
  canvas: {
    borderRadius: 28,
    borderWidth: 1,
    padding: Spacing.lg,
    overflow: 'hidden',
    minHeight: 268,
    justifyContent: 'space-between',
  },
  glowOrb: {
    position: 'absolute',
    width: 140,
    height: 140,
    borderRadius: 70,
  },
  topBadgeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  livePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radii.pill,
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#EF4444',
  },
  livePillText: {
    fontSize: 12,
    fontWeight: '800',
  },
  starPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#0F172A',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radii.pill,
  },
  starPillText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  listingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 20,
    borderWidth: 1,
    shadowColor: '#0F172A',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  listingThumb: {
    width: 74,
    height: 74,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbTag: {
    position: 'absolute',
    bottom: 6,
    backgroundColor: 'rgba(15,23,42,0.72)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  thumbTagText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '900',
  },
  cardSub: {
    fontSize: 12,
    marginTop: 2,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginTop: 6,
  },
  priceText: {
    fontSize: 15,
    fontWeight: '900',
    color: '#EA580C',
  },
  perMonth: {
    fontSize: 11,
    fontWeight: '700',
    marginLeft: 2,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  miniChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  miniChipText: {
    fontSize: 11,
    fontWeight: '800',
  },
  shieldCenter: {
    alignItems: 'center',
    justifyContent: 'center',
    height: 92,
  },
  shieldRing: {
    position: 'absolute',
    width: 88,
    height: 88,
    borderRadius: 44,
    borderWidth: 2,
  },
  shieldCore: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  escrowCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 14,
    alignItems: 'center',
    shadowColor: '#059669',
    shadowOpacity: 0.1,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  escrowLabel: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.2,
    color: '#059669',
    marginBottom: 4,
  },
  escrowAmount: {
    fontSize: 16,
    fontWeight: '900',
    marginBottom: 10,
  },
  codeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  codePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radii.pill,
  },
  codePillText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#059669',
  },
  shopGrid: {
    flexDirection: 'row',
    gap: 12,
  },
  shopMiniCard: {
    flex: 1,
    borderRadius: 18,
    borderWidth: 1,
    padding: 10,
    alignItems: 'center',
    shadowColor: '#0F172A',
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  shopThumb: {
    width: '100%',
    height: 62,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  shopItemTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  shopItemSub: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  verifiedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: Radii.pill,
  },
  verifiedBannerText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#065F46',
  },
});
