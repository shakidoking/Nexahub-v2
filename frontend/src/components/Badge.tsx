import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNexa } from '../store/NexaStore';
import { Radii, Spacing } from '../theme';

interface BadgeProps {
  label: string;
  tone?: 'emerald' | 'amber' | 'obsidian' | 'muted' | 'danger' | 'info';
  icon?: keyof typeof Ionicons.glyphMap;
  small?: boolean;
}

export const Badge: React.FC<BadgeProps> = ({
  label,
  tone = 'muted',
  icon,
  small = false,
}) => {
  const { palette } = useNexa();

  const map = {
    emerald: { bg: palette.emeraldSoft, fg: palette.emeraldText, border: palette.emerald + '55' },
    amber: { bg: palette.accentSoft, fg: palette.accent, border: palette.accent + '55' },
    obsidian: { bg: palette.surfaceMuted, fg: palette.text, border: palette.borderStrong },
    muted: { bg: palette.surfaceMuted, fg: palette.textSecondary, border: palette.border },
    danger: { bg: palette.dangerSoft, fg: palette.danger, border: palette.danger + '55' },
    info: { bg: palette.primarySoft, fg: palette.primaryText, border: palette.borderStrong },
  };
  const colors = map[tone];

  return (
    <View
      style={[
        styles.base,
        {
          backgroundColor: colors.bg,
          borderColor: colors.border,
          paddingVertical: small ? 3 : 5,
          paddingHorizontal: small ? 8 : 10,
        },
      ]}
    >
      {icon ? (
        <Ionicons
          name={icon}
          size={small ? 11 : 13}
          color={colors.fg}
          style={{ marginRight: 4 }}
        />
      ) : null}
      <Text
        style={[
          styles.label,
          { color: colors.fg, fontSize: small ? 10 : 11 },
        ]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: Radii.pill,
    borderWidth: 1,
    alignSelf: 'flex-start',
    marginRight: Spacing.xs + 2,
    marginBottom: Spacing.xs,
  },
  label: {
    fontWeight: '700',
    letterSpacing: 0.15,
  },
});
