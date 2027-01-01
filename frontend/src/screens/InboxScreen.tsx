import React, { useEffect, useState } from 'react';
import {
  Alert,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { AppHeader } from '../components/AppHeader';
import { Badge } from '../components/Badge';
import {
  DateTimeSlotPicker,
  getDefaultDateMMDDYYYY,
  TIME_OF_DAY_SLOTS,
} from '../components/DateTimeSlotPicker';
import { useNexa } from '../store/NexaStore';
import { formatKES, Radii, Spacing } from '../theme';
import { EscrowBooking } from '../types';

export const InboxScreen: React.FC<{
  initialThreadId?: string | null;
  onClearInitialThread?: () => void;
}> = ({ initialThreadId, onClearInitialThread }) => {
  const {
    palette,
    threads,
    notifications,
    bookings,
    orders,
    sendChatMessage,
    acceptBookingRequest,
    adjustBookingRequest,
    declineBookingRequest,
    payBookingBalance,
    releaseCheckInPin,
  } = useNexa();

  const [tab, setTab] = useState<'chats' | 'payments' | 'updates' | 'offers'>('chats');
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [draft, setDraft] = useState('');

  // Inline booking adjustment state (demo host/scout controls)
  const [adjustingId, setAdjustingId] = useState<string | null>(null);
  const [adjustDate, setAdjustDate] = useState(() => getDefaultDateMMDDYYYY(1));
  const [adjustTimeSlot, setAdjustTimeSlot] = useState<string>(TIME_OF_DAY_SLOTS[0]);
  const [adjustFee, setAdjustFee] = useState('');
  const [adjustNote, setAdjustNote] = useState('');

  // Check-In PIN input per booking card
  const [pinInputs, setPinInputs] = useState<Record<string, string>>({});

  useEffect(() => {
    if (initialThreadId) {
      setTab('chats');
      setActiveThreadId(initialThreadId);
      onClearInitialThread?.();
    }
  }, [initialThreadId, onClearInitialThread]);

  const activeThread = threads.find((t) => t.id === activeThreadId) || null;
  const isDark = palette.mode === 'dark';
  const bgGradient: readonly [string, string, string] = [palette.bg, palette.bg, palette.bg];
  const headerGlass = palette.surface;
  const inboxAccent = palette.primary;

  const roleLabel = (r: string) =>
    r === 'scout'
      ? 'Scout'
      : r === 'host'
      ? 'Landlord'
      : r === 'airbnb_host'
      ? 'Airbnb Host'
      : r === 'merchant'
      ? 'Merchant'
      : r === 'fundi_crew'
      ? 'Fundi'
      : 'Seeker';

  const renderBookingCard = (booking: EscrowBooking) => {
    const isDark = palette.mode === 'dark';
    const isAdjusting = adjustingId === booking.id;
    const isAcceptedOrPaid =
      booking.stageStatus === 'accepted' ||
      booking.stageStatus === 'paid' ||
      booking.stageStatus === 'released';
    const pinValue = pinInputs[booking.id] || '';

    const stageLabel =
      booking.stageStatus === 'pending_hold'
        ? 'HOLD PLACED'
        : booking.stageStatus === 'accepted'
        ? 'ACCEPTED'
        : booking.stageStatus === 'adjusted'
        ? 'PROPOSED CHANGE'
        : booking.stageStatus === 'paid'
        ? 'PAID • PIN READY'
        : booking.stageStatus === 'released'
        ? 'RELEASED'
        : 'DECLINED • REFUNDED';

    const stageTone: 'amber' | 'emerald' | 'obsidian' | 'danger' =
      booking.stageStatus === 'paid' ||
      booking.stageStatus === 'released' ||
      booking.stageStatus === 'accepted'
        ? 'emerald'
        : booking.stageStatus === 'declined'
        ? 'danger'
        : 'amber';

    const handleSharePin = async () => {
      const text = `${booking.buildingName} (${booking.broadArea})\nExact Address: ${
        booking.exactAddress || booking.broadArea
      }\nGPS: ${booking.gpsLabel || 'Shared in Nexa Hub'}`;
      try {
        await Share.share({ message: text });
      } catch {
        Alert.alert('Exact GPS Pin', text);
      }
    };

    return (
      <View
        key={`bkcard-${booking.id}`}
        style={[
          styles.bkCard,
          {
            backgroundColor: palette.surface,
            borderColor:
              booking.stageStatus === 'paid' || booking.stageStatus === 'released'
                ? '#05966966'
                : booking.stageStatus === 'declined'
                ? '#EF444455'
                : palette.border,
          },
        ]}
      >
        <View style={styles.bkTop}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.bkEyebrow, { color: palette.textMuted }]}>
              {booking.kind === 'airbnb' ? 'AIRBNB STAY REQUEST' : 'VIEWING REQUEST'}
            </Text>
            <Text style={[styles.bkTitle, { color: palette.text }]} numberOfLines={1}>
              {booking.buildingName}
            </Text>
          </View>
          <Badge label={stageLabel} tone={stageTone} small />
        </View>

        <View style={styles.bkMetaRow}>
          <Ionicons name="calendar-outline" size={14} color={palette.textSecondary} />
          <Text style={[styles.bkMetaText, { color: palette.textSecondary }]}>
            {booking.scheduledFor}
          </Text>
        </View>

        {booking.adjustmentNote ? (
          <View
            style={[
              styles.bkNoteBox,
              { backgroundColor: palette.accentSoft, borderColor: palette.accent + '44' },
            ]}
          >
            <Text style={{ fontSize: 12, color: palette.accent, fontWeight: '600' }}>
              Note: {booking.adjustmentNote}
            </Text>
          </View>
        ) : null}

        {/* Fee Breakdown */}
        <View
          style={[
            styles.bkBreakdown,
            { backgroundColor: isDark ? '#111827' : '#F4F1EA', borderColor: palette.border },
          ]}
        >
          <View style={styles.bkStat}>
            <Text style={[styles.bkStatLabel, { color: palette.textMuted }]}>Total</Text>
            <Text style={[styles.bkStatVal, { color: palette.text }]}>
              {formatKES(booking.totalFee)}
            </Text>
          </View>
          <View style={styles.bkStat}>
            <Text style={[styles.bkStatLabel, { color: palette.textMuted }]}>
              {booking.status === 'refunded' ? 'Refunded' : 'Hold Paid'}
            </Text>
            <Text style={[styles.bkStatVal, { color: palette.accent }]}>
              {formatKES(booking.holdAmount)}
            </Text>
          </View>
          <View style={styles.bkStat}>
            <Text style={[styles.bkStatLabel, { color: palette.textMuted }]}>Balance</Text>
            <Text
              style={[
                styles.bkStatVal,
                { color: booking.balanceDue === 0 ? '#059669' : palette.text },
              ]}
            >
              {formatKES(booking.balanceDue)}
            </Text>
          </View>
        </View>

        {/* Exact GPS Pin Box (unlocked once accepted or paid) */}
        {isAcceptedOrPaid && (
          <View
            style={[
              styles.pinBox,
              { backgroundColor: isDark ? '#063729' : '#ECFDF5', borderColor: '#05966944' },
            ]}
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.pinBoxLabel}>EXACT GPS PIN UNLOCKED</Text>
              <Text style={[styles.pinBoxText, { color: isDark ? '#ECFDF5' : '#064E3B' }]}>
                {booking.exactAddress || booking.broadArea}
              </Text>
              {booking.gpsLabel ? (
                <Text style={{ fontSize: 11, color: '#059669', marginTop: 1 }}>
                  {booking.gpsLabel}
                </Text>
              ) : null}
            </View>
            <TouchableOpacity style={styles.copyPinBtn} onPress={handleSharePin}>
              <Ionicons name="share-outline" size={14} color="#FFFFFF" />
              <Text style={styles.copyPinText}>Share Pin</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Step 3: Demo Scout/Host Controls when pending_hold */}
        {booking.stageStatus === 'pending_hold' && (
          <View style={{ gap: 8 }}>
            <Text style={[styles.demoHint, { color: palette.textMuted }]}>
              Demo Host / Scout Controls:
            </Text>
            <View style={styles.bkBtnRow}>
              <TouchableOpacity
                style={[styles.bkBtn, { backgroundColor: '#059669' }]}
                onPress={() => {
                  const res = acceptBookingRequest(booking.id);
                  if (!res.ok) Alert.alert('Error', res.message);
                }}
              >
                <Text style={styles.bkBtnText}>Accept</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.bkBtn,
                  { backgroundColor: palette.accentSoft, borderWidth: 1, borderColor: palette.accent + '55' },
                ]}
                onPress={() => {
                  if (isAdjusting) {
                    setAdjustingId(null);
                  } else {
                    setAdjustingId(booking.id);
                    const [dPart, tPart] = booking.scheduledFor.split(' • ');
                    setAdjustDate(
                      dPart && dPart.includes('/') ? dPart.trim() : getDefaultDateMMDDYYYY(1)
                    );
                    setAdjustTimeSlot(tPart ? tPart.trim() : TIME_OF_DAY_SLOTS[0]);
                    setAdjustFee(String(booking.totalFee));
                    setAdjustNote('');
                  }
                }}
              >
                <Text style={[styles.bkBtnText, { color: palette.accent }]}>
                  {isAdjusting ? 'Cancel' : 'Suggest Time'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.bkBtn,
                  { backgroundColor: isDark ? '#3B1111' : '#FEE2E2' },
                ]}
                onPress={() => {
                  const res = declineBookingRequest(booking.id);
                  Alert.alert('Declined & Refunded', res.message);
                }}
              >
                <Text style={[styles.bkBtnText, { color: '#DC2626' }]}>Decline</Text>
              </TouchableOpacity>
            </View>

            {isAdjusting && (
              <View
                style={[
                  styles.adjustBox,
                  { backgroundColor: palette.bg, borderColor: palette.border },
                ]}
              >
                <DateTimeSlotPicker
                  dateValue={adjustDate}
                  timeSlot={adjustTimeSlot}
                  onChangeDate={setAdjustDate}
                  onChangeTimeSlot={setAdjustTimeSlot}
                  palette={palette}
                  compact
                />
                <TextInput
                  style={[
                    styles.adjustInput,
                    { color: palette.text, borderColor: palette.border, backgroundColor: palette.surface },
                  ]}
                  value={adjustFee}
                  onChangeText={setAdjustFee}
                  keyboardType="numeric"
                  placeholder="Proposed total fee (KES)"
                  placeholderTextColor={palette.textMuted}
                />
                <TextInput
                  style={[
                    styles.adjustInput,
                    { color: palette.text, borderColor: palette.border, backgroundColor: palette.surface },
                  ]}
                  value={adjustNote}
                  onChangeText={setAdjustNote}
                  placeholder="Short note (optional)"
                  placeholderTextColor={palette.textMuted}
                />
                <TouchableOpacity
                  style={[styles.bkBtn, { backgroundColor: palette.primary }]}
                  onPress={() => {
                    const parsedFee = Number(adjustFee) || booking.totalFee;
                    const formattedSchedule = `${adjustDate} • ${adjustTimeSlot}`;
                    adjustBookingRequest(booking.id, formattedSchedule, parsedFee, adjustNote);
                    setAdjustingId(null);
                  }}
                >
                  <Text style={[styles.bkBtnText, { color: palette.primaryFg }]}>
                    Send Proposal
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        )}

        {/* Adjusted state: Seeker can accept updated proposal or decline & refund */}
        {booking.stageStatus === 'adjusted' && (
          <View style={styles.bkBtnRow}>
            <TouchableOpacity
              style={[styles.bkBtn, { backgroundColor: '#059669' }]}
              onPress={() => acceptBookingRequest(booking.id)}
            >
              <Text style={styles.bkBtnText}>Accept Updated Terms</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.bkBtn,
                { backgroundColor: isDark ? '#3B1111' : '#FEE2E2' },
              ]}
              onPress={() => {
                const res = declineBookingRequest(booking.id);
                Alert.alert('Refunded', res.message);
              }}
            >
              <Text style={[styles.bkBtnText, { color: '#DC2626' }]}>Decline & Refund</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Step 4: Accepted with balance due -> Pay Balance button */}
        {booking.stageStatus === 'accepted' && booking.balanceDue > 0 && (
          <TouchableOpacity
            style={[styles.bkFullBtn, { backgroundColor: '#132A1F' }]}
            onPress={() => {
              const res = payBookingBalance(booking.id);
              Alert.alert(res.ok ? 'Balance Paid' : 'Notice', res.message);
            }}
          >
            <Ionicons name="shield-checkmark-outline" size={16} color="#FFFFFF" />
            <Text style={styles.bkFullBtnText}>
              Pay Balance • {formatKES(booking.balanceDue)}
            </Text>
          </TouchableOpacity>
        )}

        {/* Step 5: Paid -> Check-In PIN Exchange to release Trusted Fund */}
        {booking.stageStatus === 'paid' && (
          <View
            style={[
              styles.pinReleaseBox,
              { backgroundColor: palette.bg, borderColor: palette.border },
            ]}
          >
            <Text style={[styles.demoHint, { color: palette.textSecondary }]}>
              Check-In PIN Release (Demo PIN:{' '}
              <Text style={{ fontWeight: '900', color: palette.accent }}>
                {booking.checkInPin}
              </Text>
              )
            </Text>
            <View style={styles.pinReleaseRow}>
              <TextInput
                style={[
                  styles.pinInput,
                  {
                    backgroundColor: palette.surface,
                    color: palette.text,
                    borderColor: palette.border,
                  },
                ]}
                value={pinValue}
                onChangeText={(txt) =>
                  setPinInputs((prev) => ({ ...prev, [booking.id]: txt }))
                }
                keyboardType="numeric"
                maxLength={4}
                placeholder="4-digit PIN"
                placeholderTextColor={palette.textMuted}
              />
              <TouchableOpacity
                style={[styles.bkBtn, { backgroundColor: '#059669', flex: 1.2 }]}
                onPress={() => {
                  const res = releaseCheckInPin(booking.id, pinValue);
                  Alert.alert(res.ok ? 'Trusted Fund Released' : 'Check PIN', res.message);
                }}
              >
                <Text style={styles.bkBtnText}>Verify & Release</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {booking.stageStatus === 'released' && (
          <View style={styles.doneBanner}>
            <Ionicons name="checkmark-circle" size={16} color="#059669" />
            <Text style={styles.doneBannerText}>
              Trusted Fund released to {booking.scoutOrHostName}.
            </Text>
          </View>
        )}

        {booking.stageStatus === 'declined' && (
          <View style={[styles.doneBanner, { backgroundColor: isDark ? '#2D1414' : '#FEF2F2' }]}>
            <Ionicons name="refresh-circle" size={16} color="#DC2626" />
            <Text style={[styles.doneBannerText, { color: '#DC2626' }]}>
              Declined — commitment hold refunded to your Nexa Wallet.
            </Text>
          </View>
        )}
      </View>
    );
  };

  if (activeThread) {
    return (
      <LinearGradient
        colors={bgGradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.container}
      >
        <View
          style={[
            styles.chatHeader,
            { backgroundColor: headerGlass, borderBottomColor: palette.border },
          ]}
        >
          <TouchableOpacity onPress={() => setActiveThreadId(null)}>
            <Ionicons name="arrow-back" size={22} color={palette.text} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={[styles.chatTitle, { color: palette.text }]}>
              {activeThread.title}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 1, flexWrap: 'wrap' }}>
              <Text style={[styles.chatSub, { color: palette.textSecondary }]}>
                {activeThread.subtitle}
              </Text>
              {activeThread.isCommunityMember && (
                <Badge
                  label={
                    activeThread.communityName
                      ? `Member • ${activeThread.communityName}`
                      : 'Community Member'
                  }
                  tone="emerald"
                  icon="people"
                  small
                />
              )}
            </View>
          </View>
          <Badge
            label={activeThread.channel === 'home' ? 'HOME' : 'SHOP'}
            tone={activeThread.channel === 'home' ? 'obsidian' : 'amber'}
            small
          />
        </View>

        <ScrollView contentContainerStyle={styles.msgScroll}>
          {activeThread.messages.map((m) => {
            if (m.bookingId) {
              const linkedBooking = bookings.find((b) => b.id === m.bookingId);
              if (linkedBooking) {
                return renderBookingCard(linkedBooking);
              }
            }
            return (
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
            );
          })}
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
      </LinearGradient>
    );
  }

  return (
    <LinearGradient
      colors={bgGradient}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.container}
    >
      <View
        style={[
          styles.header,
          { backgroundColor: headerGlass, borderBottomColor: palette.border },
        ]}
      >
        <View style={{ marginBottom: Spacing.sm }}>
          <AppHeader title="Inbox" eyebrow="NO-PHONE-SHARING" />
        </View>
        <View
          style={[
            styles.segRow,
            { backgroundColor: isDark ? 'rgba(30,41,59,0.85)' : 'rgba(224,231,255,0.75)' },
          ]}
        >
          {(
            [
              { key: 'chats', label: `Chats (${threads.length})` },
              { key: 'payments', label: `Payments (${bookings.length + orders.length})` },
              { key: 'updates', label: `Updates (${notifications.length})` },
              { key: 'offers', label: 'Offers (3)' },
            ] as const
          ).map((t) => (
            <TouchableOpacity
              key={t.key}
              style={[
                styles.segBtn,
                tab === t.key && { backgroundColor: inboxAccent },
              ]}
              onPress={() => setTab(t.key)}
            >
              <Text
                style={[
                  styles.segText,
                  {
                    fontSize: 11.5,
                    color: tab === t.key ? '#FFFFFF' : palette.textSecondary,
                  },
                ]}
                numberOfLines={1}
              >
                {t.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.listScroll}>
        {tab === 'chats' &&
          threads.map((t) => (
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
                    {t.counterpartName} — {roleLabel(t.counterpartRole)}
                  </Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    {t.isCommunityMember && (
                      <Badge label="MEMBER" tone="emerald" icon="people" small />
                    )}
                    <Badge
                      label={t.channel === 'home' ? 'HOME' : 'SHOP'}
                      tone={t.channel === 'home' ? 'obsidian' : 'amber'}
                      small
                    />
                  </View>
                </View>
                <Text
                  style={[styles.threadSub, { color: palette.textSecondary }]}
                  numberOfLines={1}
                >
                  {t.messages[t.messages.length - 1]?.text}
                </Text>
              </View>
            </TouchableOpacity>
          ))}

        {tab === 'payments' && (
          <>
            {bookings.length === 0 && orders.length === 0 ? (
              <View
                style={[
                  styles.notifCard,
                  { backgroundColor: palette.surface, borderColor: palette.border, alignItems: 'center', paddingVertical: 28 },
                ]}
              >
                <Ionicons name="wallet-outline" size={32} color={palette.textMuted} />
                <Text style={[styles.notifTitle, { color: palette.text, marginTop: 8 }]}>
                  No active payments yet
                </Text>
                <Text style={[styles.notifBody, { color: palette.textSecondary, textAlign: 'center' }]}>
                  Viewing holds, unlock credits, and Market orders with 50% Reserved protection appear here.
                </Text>
              </View>
            ) : (
              <>
                {bookings.map((b) => (
                  <View
                    key={`pay-bk-${b.id}`}
                    style={[
                      styles.notifCard,
                      { backgroundColor: palette.surface, borderColor: palette.border },
                    ]}
                  >
                    <View style={styles.notifTop}>
                      <Text style={[styles.notifTitle, { color: palette.text, flex: 1 }]} numberOfLines={1}>
                        {b.buildingName} • {b.kind === 'airbnb' ? 'Stay' : 'Viewing'}
                      </Text>
                      <Badge
                        label={b.stageStatus.replace('_', ' ').toUpperCase()}
                        tone={b.status === 'released' ? 'emerald' : b.status === 'refunded' ? 'danger' : 'amber'}
                        small
                      />
                    </View>
                    <Text style={[styles.notifBody, { color: palette.textSecondary }]}>
                      Held: {formatKES(b.amountHeld)} • Net Total: {formatKES(b.totalFee)}
                      {b.unlockCredited ? ' (Unlock credited)' : ''}
                    </Text>
                    <Text style={{ fontSize: 11.5, color: palette.accent, fontWeight: '700', marginTop: 3 }}>
                      Check-In PIN: {b.checkInPin} • {b.isReservation ? 'Reservation' : '2h reply window • Not a reservation'}
                    </Text>
                  </View>
                ))}
                {orders.map((o) => (
                  <View
                    key={`pay-ord-${o.id}`}
                    style={[
                      styles.notifCard,
                      { backgroundColor: palette.surface, borderColor: palette.border },
                    ]}
                  >
                    <View style={styles.notifTop}>
                      <Text style={[styles.notifTitle, { color: palette.text, flex: 1 }]} numberOfLines={1}>
                        {o.productTitle}
                      </Text>
                      <Badge
                        label={o.status === 'delivered' ? 'RELEASED' : 'IN ESCROW'}
                        tone={o.status === 'delivered' ? 'emerald' : 'obsidian'}
                        small
                      />
                    </View>
                    <Text style={[styles.notifBody, { color: palette.textSecondary }]}>
                      {formatKES(o.totalAmount)} • 50% Reserved: {formatKES(o.reservedAmount)}
                    </Text>
                    <Text style={{ fontSize: 11.5, color: '#059669', fontWeight: '700', marginTop: 3 }}>
                      Delivery Code: {o.deliveryCode} • {o.merchantName}
                    </Text>
                  </View>
                ))}
              </>
            )}
          </>
        )}

        {tab === 'updates' &&
          notifications.map((n) => (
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

        {tab === 'offers' &&
          [
            {
              id: 'off-1',
              badge: 'HOMES DEAL',
              title: 'Unlock Fee Credited Toward Viewing',
              body: 'Unlock any room pin once and that fee is automatically deducted when you request a booked viewing on the same listing.',
            },
            {
              id: 'off-2',
              badge: 'MARKET OFFER',
              title: 'Free Local Delivery Picks',
              body: 'Filter by "Offers Only" or "Free Delivery Only" in Nexa Market to find shoes, cleaners, and fundis with KES 0 visit or delivery fees.',
            },
            {
              id: 'off-3',
              badge: 'COMMUNITY PERK',
              title: 'All Houses Free Inside Joined Communities',
              body: 'Join a Verified Scout Community once per month to unlock every exact GPS pin inside that neighborhood for free.',
            },
          ].map((of) => (
            <View
              key={of.id}
              style={[
                styles.notifCard,
                { backgroundColor: palette.surface, borderColor: '#0284C744' },
              ]}
            >
              <View style={styles.notifTop}>
                <Text style={[styles.notifTitle, { color: palette.text, flex: 1 }]}>
                  {of.title}
                </Text>
                <Badge label={of.badge} tone="emerald" small />
              </View>
              <Text style={[styles.notifBody, { color: palette.textSecondary }]}>
                {of.body}
              </Text>
            </View>
          ))}
      </ScrollView>
    </LinearGradient>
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
  msgScroll: { padding: Spacing.lg, gap: 10, paddingBottom: 24 },
  msgBubble: { maxWidth: '84%', padding: Spacing.md, borderRadius: Radii.lg },
  msgText: { lineHeight: 19 },
  msgTime: { fontSize: 10, marginTop: 4, alignSelf: 'flex-end' },
  bkCard: {
    borderRadius: Radii.lg,
    borderWidth: 1,
    padding: Spacing.md,
    gap: 10,
    width: '100%',
  },
  bkTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  bkEyebrow: { fontSize: 10, fontWeight: '800', letterSpacing: 0.6 },
  bkTitle: { fontSize: 15, fontWeight: '900', marginTop: 1 },
  bkMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  bkMetaText: { fontSize: 13, fontWeight: '600' },
  bkNoteBox: {
    borderRadius: Radii.md,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  bkBreakdown: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderRadius: Radii.md,
    borderWidth: 1,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  bkStat: { alignItems: 'center', flex: 1 },
  bkStatLabel: { fontSize: 10, fontWeight: '700', textTransform: 'uppercase' },
  bkStatVal: { fontSize: 13, fontWeight: '900', marginTop: 2 },
  pinBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: Radii.md,
    borderWidth: 1,
    padding: 10,
  },
  pinBoxLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#059669',
    letterSpacing: 0.5,
  },
  pinBoxText: { fontSize: 13, fontWeight: '700', marginTop: 2 },
  copyPinBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#059669',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: Radii.pill,
  },
  copyPinText: { fontSize: 11, fontWeight: '800', color: '#FFFFFF' },
  demoHint: { fontSize: 11, fontWeight: '700' },
  bkBtnRow: { flexDirection: 'row', gap: 8 },
  bkBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
    paddingHorizontal: 8,
    borderRadius: Radii.md,
  },
  bkBtnText: { fontSize: 12, fontWeight: '800', color: '#FFFFFF' },
  bkFullBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 11,
    borderRadius: Radii.md,
  },
  bkFullBtnText: { fontSize: 13, fontWeight: '800', color: '#FFFFFF' },
  adjustBox: {
    borderRadius: Radii.md,
    borderWidth: 1,
    padding: 10,
    gap: 8,
  },
  adjustInput: {
    borderRadius: Radii.md,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
  },
  pinReleaseBox: {
    borderRadius: Radii.md,
    borderWidth: 1,
    padding: 10,
    gap: 8,
  },
  pinReleaseRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  pinInput: {
    flex: 1,
    borderRadius: Radii.md,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 2,
    textAlign: 'center',
  },
  doneBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: Radii.md,
  },
  doneBannerText: { fontSize: 12, fontWeight: '700', color: '#065F46', flex: 1 },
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
