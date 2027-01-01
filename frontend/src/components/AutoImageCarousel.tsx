import React, { useEffect, useRef, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { Radii } from '../theme';
import { HomeListing } from '../types';

export const GALLERY_PHOTOS: Record<string, string[]> = {
  'home-1': [
    'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=900&q=80',
  ],
  'home-2': [
    'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1493809842364-78817add7ffb?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1560185007-cde436f6a4d0?auto=format&fit=crop&w=900&q=80',
  ],
  'home-3': [
    'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1560448075-bb485b067938?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?auto=format&fit=crop&w=900&q=80',
  ],
  'airbnb-1': [
    'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1536376072261-38c75010e6c9?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1505691938895-1758d7feb511?auto=format&fit=crop&w=900&q=80',
  ],
};

const DEFAULT_PHOTOS = [
  'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=900&q=80',
];

export const getPhotosForListing = (item: HomeListing): string[] =>
  item.mediaUris && item.mediaUris.length > 0
    ? item.mediaUris
    : GALLERY_PHOTOS[item.id] ?? DEFAULT_PHOTOS;

interface Props {
  photos: string[];
  width: number;
  height: number;
  fallbackColor: string;
  autoScroll?: boolean;
  intervalMs?: number;
  showArrows?: boolean;
  showCounter?: boolean;
  dataSaver?: boolean;
  onPressPhoto?: (index: number) => void;
  onIndexChange?: (index: number) => void;
}

export const AutoImageCarousel: React.FC<Props> = ({
  photos,
  width,
  height,
  fallbackColor,
  autoScroll = true,
  intervalMs = 3600,
  showArrows = false,
  showCounter = false,
  dataSaver = false,
  onPressPhoto,
  onIndexChange,
}) => {
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [loadedFull, setLoadedFull] = useState(false);

  useEffect(() => {
    setIndex(0);
    setLoadedFull(false);
    scrollRef.current?.scrollTo({ x: 0, animated: false });
  }, [photos]);

  useEffect(() => {
    if (dataSaver && !loadedFull) return;
    if (!autoScroll || paused || photos.length <= 1) return;
    const timer = setInterval(() => {
      setIndex((prev) => {
        const next = (prev + 1) % photos.length;
        scrollRef.current?.scrollTo({ x: next * width, animated: true });
        onIndexChange?.(next);
        return next;
      });
    }, intervalMs);
    return () => clearInterval(timer);
  }, [autoScroll, paused, photos.length, width, intervalMs, onIndexChange, dataSaver, loadedFull]);

  const jumpTo = (nextIdx: number) => {
    const clamped = Math.max(0, Math.min(photos.length - 1, nextIdx));
    setIndex(clamped);
    scrollRef.current?.scrollTo({ x: clamped * width, animated: true });
    onIndexChange?.(clamped);
  };

  if (dataSaver && !loadedFull) {
    return (
      <TouchableOpacity
        activeOpacity={0.92}
        onPress={() => setLoadedFull(true)}
        style={[
          styles.wrap,
          {
            width,
            height,
            backgroundColor: fallbackColor,
            alignItems: 'center',
            justifyContent: 'center',
          },
        ]}
      >
        <View
          style={{
            backgroundColor: 'rgba(15,23,42,0.72)',
            paddingHorizontal: 14,
            paddingVertical: 10,
            borderRadius: Radii.pill,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <Ionicons name="image-outline" size={16} color="#FFFFFF" />
          <Text style={{ color: '#FFFFFF', fontSize: 12.5, fontWeight: '800' }}>
            Data Saver · Tap to load {photos.length} photo{photos.length === 1 ? '' : 's'}
          </Text>
        </View>
      </TouchableOpacity>
    );
  }

  return (
    <View style={[styles.wrap, { width, height, backgroundColor: fallbackColor }]}>
      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScrollBeginDrag={() => setPaused(true)}
        onScrollEndDrag={() => setPaused(false)}
        onMomentumScrollEnd={(e) => {
          const next = Math.round(e.nativeEvent.contentOffset.x / width);
          setIndex(next);
          onIndexChange?.(next);
        }}
      >
        {photos.map((uri, i) => (
          <TouchableOpacity
            key={`${uri}-${i}`}
            activeOpacity={0.96}
            onPress={() => onPressPhoto?.(i)}
            style={{ width, height }}
          >
            <Image
              source={{ uri }}
              style={{ width, height }}
              contentFit="cover"
              transition={220}
            />
          </TouchableOpacity>
        ))}
      </ScrollView>

      {showArrows && index > 0 && (
        <TouchableOpacity
          style={[styles.arrowBtn, styles.arrowLeft]}
          onPress={() => jumpTo(index - 1)}
        >
          <Ionicons name="chevron-back" size={18} color="#111827" />
        </TouchableOpacity>
      )}
      {showArrows && index < photos.length - 1 && (
        <TouchableOpacity
          style={[styles.arrowBtn, styles.arrowRight]}
          onPress={() => jumpTo(index + 1)}
        >
          <Ionicons name="chevron-forward" size={18} color="#111827" />
        </TouchableOpacity>
      )}

      {showCounter && (
        <View style={styles.counterPill}>
          <Text style={styles.counterText}>
            {index + 1} / {photos.length}
          </Text>
        </View>
      )}

      {photos.length > 1 && (
        <View pointerEvents="none" style={styles.dotsRow}>
          {photos.map((_, i) => (
            <View
              key={i}
              style={[
                styles.dot,
                i === index && styles.dotActive,
              ]}
            />
          ))}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    position: 'relative',
    overflow: 'hidden',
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
  counterText: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '800',
  },
  dotsRow: {
    position: 'absolute',
    bottom: 10,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 5,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.52)',
  },
  dotActive: {
    width: 18,
    backgroundColor: '#FFFFFF',
  },
});
