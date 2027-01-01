import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Image, StyleSheet, Text, View } from 'react-native';
import { useNexa } from '../store/NexaStore';

interface NexaLogoProps {
  size?: number;
  showText?: boolean;
  compact?: boolean;
  showMotto?: boolean;
  centered?: boolean;
}

export const NEXA_MOTTO =
  'The next generation of connecting tenants to homes in one place.';

const LOGO_SOURCE = require('../../assets/nexahub-logo.png');

/**
 * Official NexaHub brand logo rendered from assets/nexahub-logo.png
 * with a subtle breathing ambient glow halo that works in Light and Dark Mode.
 */
export const NexaLogo: React.FC<NexaLogoProps> = ({
  size = 36,
  showText = true,
  compact = false,
  showMotto = false,
  centered = false,
}) => {
  const { palette } = useNexa();
  const glow = useRef(new Animated.Value(0.35)).current;

  useEffect(() => {
    const glowLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(glow, {
          toValue: 0.9,
          duration: 1800,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(glow, {
          toValue: 0.35,
          duration: 1800,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );

    glowLoop.start();
    return () => glowLoop.stop();
  }, [glow]);

  const radius = Math.round(size * 0.28);
  const haloScale = glow.interpolate({
    inputRange: [0.35, 0.9],
    outputRange: [0.96, 1.1],
  });

  return (
    <View style={[styles.wrap, centered && styles.centered]}>
      <View style={[styles.row, centered && styles.centeredRow]}>
        <View
          style={{
            width: size + 4,
            height: size + 4,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {/* Subtle breathing ambient glow behind the badge */}
          <Animated.View
            style={[
              styles.halo,
              {
                width: size + 2,
                height: size + 2,
                borderRadius: radius + 2,
                opacity: glow,
                transform: [{ scale: haloScale }],
              },
            ]}
          />

          <View
            style={[
              styles.frame,
              {
                width: size,
                height: size,
                borderRadius: radius,
              },
            ]}
          >
            <Image
              source={LOGO_SOURCE}
              style={{
                width: size * 1.12,
                height: size * 1.12,
              }}
              resizeMode="cover"
            />
          </View>
        </View>

        {showText && (
          <Text
            style={[
              styles.wordmark,
              {
                color: palette.text,
                fontSize: compact ? 13 : showMotto ? 22 : 17,
              },
            ]}
          >
            Nexa<Text style={{ color: palette.accent }}>Hub</Text>
          </Text>
        )}
      </View>

      {showMotto && (
        <Text
          style={[
            styles.motto,
            {
              color: palette.textSecondary,
              textAlign: centered ? 'center' : 'left',
            },
          ]}
        >
          {NEXA_MOTTO}
        </Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'flex-start',
  },
  centered: {
    alignItems: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  centeredRow: {
    justifyContent: 'center',
  },
  halo: {
    position: 'absolute',
    backgroundColor: 'rgba(249,115,22,0.28)',
    shadowColor: '#10B981',
    shadowOpacity: 0.55,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 0 },
    elevation: 5,
  },
  frame: {
    backgroundColor: '#0E1726',
    borderWidth: 1,
    borderColor: 'rgba(16,185,129,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  wordmark: {
    fontWeight: '900',
    letterSpacing: 0.2,
  },
  motto: {
    fontSize: 12.5,
    fontWeight: '600',
    lineHeight: 18,
    marginTop: 6,
    maxWidth: 270,
  },
});
