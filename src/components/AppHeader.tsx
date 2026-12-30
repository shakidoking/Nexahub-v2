import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { NexaLogo } from './NexaLogo';
import { useNexa } from '../store/NexaStore';
import { Radii, Spacing } from '../theme';

interface AppHeaderProps {
  title: string;
  eyebrow?: string;
  rightIcon?: keyof typeof Ionicons.glyphMap;
  onRightPress?: () => void;
}

/**
 * Unified top header used across Home, Shop, Inbox, and Profile:
 * Left = screen title, Center = floating Nexa Hub mark, Right = optional menu/settings icon.
 */
export const AppHeader: React.FC<AppHeaderProps> = ({
  title,
  eyebrow,
  rightIcon,
  onRightPress,
}) => {
  const { palette } = useNexa();

  return (
    <View style={styles.row}>
      {/* Left: Screen title */}
      <View style={styles.sideLeft}>
        {eyebrow ? (
          <Text
            style={[styles.eyebrow, { color: palette.textMuted }]}
            numberOfLines={1}
          >
            {eyebrow}
          </Text>
        ) : null}
        <Text
          style={[styles.title, { color: palette.text }]}
          numberOfLines={1}
        >
          {title}
        </Text>
      </View>

      {/* Right: Optional icon + floating Nexa Hub mark pinned to one side */}
      <View style={styles.sideRight}>
        <View
          style={[
            styles.logoPill,
            { backgroundColor: palette.navBg, borderColor: palette.navBorder },
          ]}
        >
          <NexaLogo size={20} compact />
        </View>
        {rightIcon && onRightPress ? (
          <TouchableOpacity
            onPress={onRightPress}
            style={[
              styles.iconBtn,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}
            activeOpacity={0.75}
          >
            <Ionicons name={rightIcon} size={22} color={palette.text} />
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
    minHeight: 44,
  },
  sideLeft: {
    flex: 1,
    alignItems: 'flex-start',
    paddingRight: 8,
  },
  logoPill: {
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: Radii.pill,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  sideRight: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 8,
  },
  eyebrow: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1,
  },
  title: {
    fontSize: 18,
    fontWeight: '900',
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
});
