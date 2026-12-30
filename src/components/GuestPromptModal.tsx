import React from 'react';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNexa } from '../store/NexaStore';
import { Radii, Spacing } from '../theme';

interface Props {
  visible: boolean;
  actionLabel: string;
  onDismiss: () => void;
  onSignIn: () => void;
}

export const GuestPromptModal: React.FC<Props> = ({
  visible,
  actionLabel,
  onDismiss,
  onSignIn,
}) => {
  const { palette } = useNexa();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onDismiss}>
      <View style={[styles.backdrop, { backgroundColor: palette.overlay }]}>
        <View
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <View style={[styles.iconWrap, { backgroundColor: palette.accentSoft }]}>
            <Ionicons name="lock-closed-outline" size={24} color={palette.accent} />
          </View>
          <Text style={[styles.title, { color: palette.text }]}>
            Sign in to continue
          </Text>
          <Text style={[styles.body, { color: palette.textSecondary }]}>
            Guests can browse homes and use basic filters, but you need an account to{' '}
            {actionLabel}. You’ll return right to this action after signing in.
          </Text>

          <TouchableOpacity
            style={[styles.primaryBtn, { backgroundColor: palette.primary }]}
            onPress={onSignIn}
          >
            <Text style={[styles.primaryText, { color: palette.primaryFg }]}>
              Sign In / Create Account
            </Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.secondaryBtn} onPress={onDismiss}>
            <Text style={[styles.secondaryText, { color: palette.textSecondary }]}>
              Keep Browsing as Guest
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
  },
  card: {
    width: '100%',
    borderRadius: Radii.xl,
    borderWidth: 1,
    padding: Spacing.xl,
    alignItems: 'center',
  },
  iconWrap: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  title: { fontSize: 18, fontWeight: '900', marginBottom: 6, textAlign: 'center' },
  body: {
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: 'center',
    marginBottom: Spacing.lg,
  },
  primaryBtn: {
    width: '100%',
    paddingVertical: 13,
    borderRadius: Radii.pill,
    alignItems: 'center',
  },
  primaryText: { fontSize: 14, fontWeight: '800' },
  secondaryBtn: {
    paddingVertical: 12,
    marginTop: 4,
  },
  secondaryText: { fontSize: 13, fontWeight: '700' },
});
