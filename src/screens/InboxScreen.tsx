import React, { useEffect, useState } from 'react';
import {
  Alert,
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
import { useNexa } from '../store/NexaStore';
import { Radii, Spacing } from '../theme';

export const InboxScreen: React.FC<{
  initialThreadId?: string | null;
  onClearInitialThread?: () => void;
}> = ({ initialThreadId, onClearInitialThread }) => {
  const { palette, threads, notifications, sendChatMessage } = useNexa();
  const [tab, setTab] = useState<'messages' | 'notifications'>('messages');
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [draft, setDraft] = useState('');

  useEffect(() => {
    if (initialThreadId) {
      setTab('messages');
      setActiveThreadId(initialThreadId);
      onClearInitialThread?.();
    }
  }, [initialThreadId, onClearInitialThread]);

  const activeThread = threads.find((t) => t.id === activeThreadId) || null;

  if (activeThread) {
    return (
      <View style={[styles.container, { backgroundColor: palette.bg }]}>
        <View
          style={[
            styles.chatHeader,
            { backgroundColor: palette.surface, borderBottomColor: palette.border },
          ]}
        >
          <TouchableOpacity onPress={() => setActiveThreadId(null)}>
            <Ionicons name="arrow-back" size={22} color={palette.text} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={[styles.chatTitle, { color: palette.text }]}>
              {activeThread.title}
            </Text>
            <Text style={[styles.chatSub, { color: palette.textSecondary }]}>
              {activeThread.subtitle}
            </Text>
          </View>
          <Badge
            label={activeThread.channel === 'home' ? 'HOME' : 'SHOP'}
            tone={activeThread.channel === 'home' ? 'obsidian' : 'amber'}
            small
          />
        </View>

        <ScrollView contentContainerStyle={styles.msgScroll}>
          {activeThread.messages.map((m) => (
            <View
              key={m.id}
              style={[
                styles.msgBubble,
                m.sender === 'me' && {
                  alignSelf: 'flex-end',
                  backgroundColor: palette.primary,
                },
                m.sender === 'them' && {
                  alignSelf: 'flex-start',
                  backgroundColor: palette.surface,
                  borderWidth: 1,
                  borderColor: palette.border,
                },
                m.sender === 'system' && {
                  alignSelf: 'center',
                  backgroundColor: palette.accentSoft,
                  borderWidth: 1,
                  borderColor: palette.accent + '55',
                  maxWidth: '96%',
                },
              ]}
            >
              <Text
                style={[
                  styles.msgText,
                  {
                    color:
                      m.sender === 'me'
                        ? palette.primaryFg
                        : m.sender === 'system'
                        ? palette.accent
                        : palette.text,
                    fontSize: m.sender === 'system' ? 12 : 13,
                    fontWeight: m.sender === 'system' ? '600' : '400',
                  },
                ]}
              >
                {m.text}
              </Text>
              <Text
                style={[
                  styles.msgTime,
                  {
                    color:
                      m.sender === 'me'
                        ? palette.primaryFg + 'AA'
                        : palette.textMuted,
                  },
                ]}
              >
                {m.timestamp}
              </Text>
            </View>
          ))}
        </ScrollView>

        <View
          style={[
            styles.composerRow,
            { backgroundColor: palette.surface, borderTopColor: palette.border },
          ]}
        >
          <TextInput
            style={[
              styles.composerInput,
              {
                backgroundColor: palette.bg,
                color: palette.text,
                borderColor: palette.border,
              },
            ]}
            value={draft}
            onChangeText={setDraft}
            placeholder="Message (no phone numbers allowed)..."
            placeholderTextColor={palette.textMuted}
          />
          <TouchableOpacity
            style={[styles.sendBtn, { backgroundColor: palette.primary }]}
            onPress={() => {
              const res = sendChatMessage(activeThread.id, draft);
              setDraft('');
              if (res.masked) {
                Alert.alert(
                  'Phone Number Hidden',
                  'For your safety, phone numbers cannot be shared in chat. Keep bookings inside Nexa Hub to retain Trusted Fund protection.'
                );
              }
            }}
          >
            <Ionicons name="send" size={17} color={palette.primaryFg} />
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: palette.bg }]}>
      <View
        style={[
          styles.header,
          { backgroundColor: palette.surface, borderBottomColor: palette.border },
        ]}
      >
        <View style={{ marginBottom: Spacing.sm }}>
          <AppHeader title="Inbox" eyebrow="NO-PHONE-SHARING" />
        </View>
        <View style={[styles.segRow, { backgroundColor: palette.surfaceMuted }]}>
          <TouchableOpacity
            style={[
              styles.segBtn,
              tab === 'messages' && { backgroundColor: palette.surface },
            ]}
            onPress={() => setTab('messages')}
          >
            <Text
              style={[
                styles.segText,
                {
                  color:
                    tab === 'messages' ? palette.text : palette.textSecondary,
                },
              ]}
            >
              Messages ({threads.length})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.segBtn,
              tab === 'notifications' && { backgroundColor: palette.surface },
            ]}
            onPress={() => setTab('notifications')}
          >
            <Text
              style={[
                styles.segText,
                {
                  color:
                    tab === 'notifications'
                      ? palette.text
                      : palette.textSecondary,
                },
              ]}
            >
              Notifications ({notifications.length})
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.listScroll}>
        {tab === 'messages'
          ? threads.map((t) => (
              <TouchableOpacity
                key={t.id}
                style={[
                  styles.threadCard,
                  { backgroundColor: palette.surface, borderColor: palette.border },
                ]}
                onPress={() => setActiveThreadId(t.id)}
              >
                <View
                  style={[
                    styles.avatar,
                    {
                      backgroundColor:
                        t.channel === 'home'
                          ? palette.primarySoft
                          : palette.accentSoft,
                    },
                  ]}
                >
                  <Ionicons
                    name={t.channel === 'home' ? 'home' : 'storefront'}
                    size={20}
                    color={
                      t.channel === 'home' ? palette.primaryText : palette.accent
                    }
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={styles.threadTop}>
                    <Text
                      style={[styles.threadTitle, { color: palette.text }]}
                      numberOfLines={1}
                    >
                      {t.title}
                    </Text>
                    <Badge
                      label={t.channel === 'home' ? 'HOME' : 'SHOP'}
                      tone={t.channel === 'home' ? 'obsidian' : 'amber'}
                      small
                    />
                  </View>
                  <Text
                    style={[styles.threadSub, { color: palette.textSecondary }]}
                    numberOfLines={1}
                  >
                    {t.messages[t.messages.length - 1]?.text}
                  </Text>
                </View>
              </TouchableOpacity>
            ))
          : notifications.map((n) => (
              <View
                key={n.id}
                style={[
                  styles.notifCard,
                  { backgroundColor: palette.surface, borderColor: palette.border },
                ]}
              >
                <View style={styles.notifTop}>
                  <Text style={[styles.notifTitle, { color: palette.text }]}>
                    {n.title}
                  </Text>
                  <Text style={[styles.notifTime, { color: palette.textMuted }]}>
                    {n.timeAgo}
                  </Text>
                </View>
                <Text style={[styles.notifBody, { color: palette.textSecondary }]}>
                  {n.body}
                </Text>
              </View>
            ))}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.md,
    borderBottomWidth: 1,
  },
  title: { fontSize: 22, fontWeight: '900', marginBottom: Spacing.sm },
  segRow: {
    flexDirection: 'row',
    borderRadius: Radii.pill,
    padding: 3,
  },
  segBtn: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: Radii.pill,
  },
  segText: { fontSize: 13, fontWeight: '700' },
  listScroll: { padding: Spacing.lg, gap: Spacing.sm + 2, paddingBottom: 110 },
  threadCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: Spacing.md,
    borderRadius: Radii.lg,
    borderWidth: 1,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  threadTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 6,
  },
  threadTitle: { fontSize: 14, fontWeight: '800', flex: 1 },
  threadSub: { fontSize: 12, marginTop: 2 },
  notifCard: {
    padding: Spacing.md,
    borderRadius: Radii.lg,
    borderWidth: 1,
  },
  notifTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  notifTitle: { fontSize: 14, fontWeight: '800' },
  notifTime: { fontSize: 11 },
  notifBody: { fontSize: 13, lineHeight: 19 },
  chatHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
  },
  chatTitle: { fontSize: 15, fontWeight: '800' },
  chatSub: { fontSize: 11 },
  msgScroll: { padding: Spacing.lg, gap: 10, paddingBottom: 20 },
  msgBubble: { maxWidth: '84%', padding: Spacing.md, borderRadius: Radii.lg },
  msgText: { lineHeight: 19 },
  msgTime: { fontSize: 10, marginTop: 4, alignSelf: 'flex-end' },
  composerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.sm,
    paddingBottom: 92,
    borderTopWidth: 1,
  },
  composerInput: {
    flex: 1,
    borderRadius: Radii.pill,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    fontSize: 13,
    borderWidth: 1,
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
