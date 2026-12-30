import React, { useState } from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { GuestPromptModal } from './src/components/GuestPromptModal';
import { HomeScreen } from './src/screens/HomeScreen';
import { InboxScreen } from './src/screens/InboxScreen';
import { OnboardingFlow } from './src/screens/OnboardingFlow';
import { ProfileScreen } from './src/screens/ProfileScreen';
import { ShopScreen } from './src/screens/ShopScreen';
import { NexaProvider, useNexa } from './src/store/NexaStore';
import { Radii, Spacing } from './src/theme';
import { MainTab } from './src/types';

const TABS: {
  key: MainTab;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  activeIcon: keyof typeof Ionicons.glyphMap;
}[] = [
  { key: 'home', label: 'Home', icon: 'home-outline', activeIcon: 'home' },
  { key: 'shop', label: 'Market', icon: 'storefront-outline', activeIcon: 'storefront' },
  { key: 'inbox', label: 'Inbox', icon: 'chatbubbles-outline', activeIcon: 'chatbubbles' },
  { key: 'profile', label: 'Profile', icon: 'person-outline', activeIcon: 'person' },
];

const AppShell: React.FC = () => {
  const {
    stage,
    palette,
    themeMode,
    guestPrompt,
    dismissGuestPrompt,
    signInFromGuestPrompt,
    requireAuth,
  } = useNexa();
  const [tab, setTab] = useState<MainTab>('home');
  const [pendingThreadId, setPendingThreadId] = useState<string | null>(null);

  if (stage !== 'ready') {
    return (
      <>
        <StatusBar style={themeMode === 'dark' ? 'light' : 'dark'} />
        <OnboardingFlow />
      </>
    );
  }

  const openThread = (threadId: string) => {
    if (!requireAuth('send messages', () => {
      setPendingThreadId(threadId);
      setTab('inbox');
    })) {
      return;
    }
    setPendingThreadId(threadId);
    setTab('inbox');
  };

  return (
    <SafeAreaView
      style={[styles.safe, { backgroundColor: palette.bg }]}
      edges={['top']}
    >
      <StatusBar style={themeMode === 'dark' ? 'light' : 'dark'} />

      <View style={styles.content}>
        {tab === 'home' && <HomeScreen onOpenThread={openThread} />}
        {tab === 'shop' && <ShopScreen onOpenThread={openThread} />}
        {tab === 'inbox' && (
          <InboxScreen
            initialThreadId={pendingThreadId}
            onClearInitialThread={() => setPendingThreadId(null)}
          />
        )}
        {tab === 'profile' && <ProfileScreen />}
      </View>

      <GuestPromptModal
        visible={guestPrompt.visible}
        actionLabel={guestPrompt.actionLabel}
        onDismiss={dismissGuestPrompt}
        onSignIn={signInFromGuestPrompt}
      />

      {/* Floating Bottom Navigation Pill */}
      <View pointerEvents="box-none" style={styles.floatingNavOuter}>
        <View
          style={[
            styles.floatingNavPill,
            {
              backgroundColor: palette.navBg,
              borderColor: palette.navBorder,
            },
          ]}
        >
          {TABS.map((t) => {
            const active = tab === t.key;
            return (
              <TouchableOpacity
                key={t.key}
                style={[
                  styles.tabItem,
                  active && { backgroundColor: palette.accentSoft },
                ]}
                onPress={() => setTab(t.key)}
                activeOpacity={0.8}
              >
                <Ionicons
                  name={active ? t.activeIcon : t.icon}
                  size={20}
                  color={active ? palette.accent : palette.textMuted}
                />
                <Text
                  style={[
                    styles.tabLabel,
                    { color: active ? palette.accent : palette.textMuted },
                  ]}
                >
                  {t.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    </SafeAreaView>
  );
};

export default function App() {
  return (
    <SafeAreaProvider>
      <NexaProvider>
        <AppShell />
      </NexaProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { flex: 1 },
  floatingNavOuter: {
    position: 'absolute',
    left: Spacing.lg,
    right: Spacing.lg,
    bottom: Platform.OS === 'ios' ? 24 : 16,
    alignItems: 'center',
  },
  floatingNavPill: {
    flexDirection: 'row',
    width: '100%',
    borderRadius: Radii.pill,
    borderWidth: 1,
    paddingVertical: 6,
    paddingHorizontal: 6,
    shadowColor: '#000',
    shadowOpacity: 0.14,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10,
  },
  tabItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 10,
    borderRadius: Radii.pill,
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '800',
  },
});
