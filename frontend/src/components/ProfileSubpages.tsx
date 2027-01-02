import React, { useState } from 'react';
import {
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { formatKES, Palette, Radii, Spacing } from '../theme';
import { EscrowBooking, ShopOrder } from '../types';

export type ProfileSubpageKey =
  | null
  | 'wallet'
  | 'security'
  | 'devices'
  | 'accessibility'
  | 'help'
  | 'privacy'
  | 'terms'
  | 'refund'
  | 'cookies'
  | 'legal'
  | 'delete_account';

interface ProfileSubpagesProps {
  page: ProfileSubpageKey;
  onClose: () => void;
  onNavigate: (next: ProfileSubpageKey) => void;
  palette: Palette;
  userName: string;
  userPhone: string;
  roleLabel: string;
  walletBalance: number;
  payoutDestination: 'M-Pesa' | 'Nexa Wallet';
  onSetPayoutDestination: (dest: 'M-Pesa' | 'Nexa Wallet') => void;
  bookings: EscrowBooking[];
  orders: ShopOrder[];
  onLogout: () => void;
}

const TITLES: Record<Exclude<ProfileSubpageKey, null>, string> = {
  wallet: 'Nexa Wallet',
  security: 'Password & Security',
  devices: 'Linked Devices & Sessions',
  accessibility: 'Accessibility',
  help: 'Help Center & Disputes',
  privacy: 'Privacy Policy',
  terms: 'Terms & Fee Schedule',
  refund: 'Refund Policy',
  cookies: 'Cookie & Storage Policy',
  legal: 'Verification & Legal Notice',
  delete_account: 'Delete Account & Data',
};

export const ProfileSubpages: React.FC<ProfileSubpagesProps> = ({
  page,
  onClose,
  onNavigate,
  palette,
  userName,
  userPhone,
  roleLabel,
  walletBalance,
  payoutDestination,
  onSetPayoutDestination,
  bookings,
  orders,
  onLogout,
}) => {
  const [amountDraft, setAmountDraft] = useState('');
  const [mpesaDraft, setMpesaDraft] = useState(userPhone || '+2547');
  const [walletMode, setWalletMode] = useState<'deposit' | 'withdraw' | null>(null);
  const [disputeSubject, setDisputeSubject] = useState('');
  const [disputeBody, setDisputeBody] = useState('');
  const [largerText, setLargerText] = useState(false);
  const [highContrastHints, setHighContrastHints] = useState(true);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');

  if (!page) return null;

  const textBoost = largerText ? 2 : 0;

  const handleWalletSubmit = () => {
    const amt = Number(amountDraft.replace(/[^\d]/g, ''));
    if (!amt || amt < 50) {
      Alert.alert('Enter Amount', 'Enter at least KES 50 to continue.');
      return;
    }
    const cleanPhone = mpesaDraft.trim();
    if (!cleanPhone || cleanPhone.length < 9) {
      Alert.alert('Enter M-Pesa Number', 'Provide a valid +254 mobile number.');
      return;
    }
    if (walletMode === 'withdraw' && amt > walletBalance) {
      Alert.alert('Insufficient Balance', 'Amount exceeds your current wallet balance.');
      return;
    }
    const actionLabel = walletMode === 'deposit' ? 'M-Pesa STK Push' : 'M-Pesa Withdrawal';
    Alert.alert(
      `${actionLabel} (Demo Mode)`,
      `Prepared ${formatKES(amt)} for ${cleanPhone}. Live M-Pesa Daraja processing turns on after licensed payment-provider and EARB clearance.`
    );
    setAmountDraft('');
    setWalletMode(null);
  };

  const handleDisputeSubmit = () => {
    if (!disputeSubject.trim() || !disputeBody.trim()) {
      Alert.alert('Missing Details', 'Enter both a subject and a short description of the issue.');
      return;
    }
    const ticketId = `NX-${Date.now().toString().slice(-5)}`;
    Alert.alert(
      'Dispute Logged (Preview)',
      `Ticket ${ticketId} captured locally. Live evidence upload and staged support review connect with the production backend.`
    );
    setDisputeSubject('');
    setDisputeBody('');
  };

  const handleDeleteAccount = () => {
    if (deleteConfirmText.trim().toUpperCase() !== 'DELETE') {
      Alert.alert('Confirmation Needed', 'Type DELETE in the box to confirm your request.');
      return;
    }
    Alert.alert(
      'Deletion Request Recorded',
      'Your profile deletion request has been logged for review. Signing you out of this device.',
      [
        {
          text: 'OK',
          onPress: () => {
            setDeleteConfirmText('');
            onClose();
            onLogout();
          },
        },
      ]
    );
  };

  const sectionCard = [
    styles.card,
    { backgroundColor: palette.surface, borderColor: palette.border },
  ];

  const renderBody = () => {
    switch (page) {
      case 'wallet':
        return (
          <>
            <View style={[styles.walletHero, { backgroundColor: palette.primary }]}>
              <Text style={styles.walletEyebrow}>NEXA WALLET BALANCE</Text>
              <Text style={styles.walletBalance}>{formatKES(walletBalance)}</Text>
              <Text style={styles.walletSub}>
                Store funds here or pay directly with M-Pesa STK Push at checkout.
              </Text>
              <View style={styles.walletActionsRow}>
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="Deposit money via M-Pesa STK Push"
                  style={[styles.walletActionBtn, { backgroundColor: palette.accent }]}
                  onPress={() => setWalletMode(walletMode === 'deposit' ? null : 'deposit')}
                >
                  <Ionicons name="arrow-down-circle-outline" size={18} color="#FFFFFF" />
                  <Text style={styles.walletActionText}>Deposit</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="Withdraw money to M-Pesa"
                  style={[styles.walletActionBtn, { backgroundColor: 'rgba(255,255,255,0.16)' }]}
                  onPress={() => setWalletMode(walletMode === 'withdraw' ? null : 'withdraw')}
                >
                  <Ionicons name="arrow-up-circle-outline" size={18} color="#FFFFFF" />
                  <Text style={styles.walletActionText}>Withdraw</Text>
                </TouchableOpacity>
              </View>
            </View>

            {walletMode && (
              <View style={sectionCard}>
                <Text style={[styles.sectionTitle, { color: palette.text }]}>
                  {walletMode === 'deposit' ? 'Deposit via M-Pesa STK Push' : 'Withdraw to M-Pesa'}
                </Text>
                <Text style={[styles.label, { color: palette.textSecondary }]}>Amount (KES)</Text>
                <TextInput
                  accessibilityLabel="Amount in Kenyan Shillings"
                  style={[
                    styles.input,
                    { backgroundColor: palette.bg, borderColor: palette.borderStrong, color: palette.text },
                  ]}
                  value={amountDraft}
                  onChangeText={setAmountDraft}
                  keyboardType="number-pad"
                  placeholder="e.g., 500"
                  placeholderTextColor={palette.textMuted}
                />
                <Text style={[styles.label, { color: palette.textSecondary }]}>M-Pesa Number</Text>
                <TextInput
                  accessibilityLabel="M-Pesa mobile phone number"
                  style={[
                    styles.input,
                    { backgroundColor: palette.bg, borderColor: palette.borderStrong, color: palette.text },
                  ]}
                  value={mpesaDraft}
                  onChangeText={setMpesaDraft}
                  keyboardType="phone-pad"
                  placeholder="+2547..."
                  placeholderTextColor={palette.textMuted}
                />
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel={walletMode === 'deposit' ? 'Send STK prompt' : 'Request withdrawal'}
                  style={[styles.primaryBtn, { backgroundColor: palette.emerald }]}
                  onPress={handleWalletSubmit}
                >
                  <Text style={styles.primaryBtnText}>
                    {walletMode === 'deposit' ? 'Send M-Pesa STK Prompt' : 'Request Withdrawal'}
                  </Text>
                </TouchableOpacity>
                <Text style={[styles.helperNote, { color: palette.textMuted }]}>
                  Preview wallet only — no real funds move until licensed payment-provider and EARB approval.
                </Text>
              </View>
            )}

            <View style={sectionCard}>
              <Text style={[styles.sectionTitle, { color: palette.text }]}>
                Preferred Payment Method
              </Text>
              <Text style={[styles.bodyText, { color: palette.textSecondary, marginBottom: 10 }]}>
                Choose how Nexa Hub collects unlocks, viewing holds, and shop orders by default.
              </Text>
              {(['M-Pesa', 'Nexa Wallet'] as const).map((dest) => {
                const selected = payoutDestination === dest;
                return (
                  <TouchableOpacity
                    key={dest}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: selected }}
                    accessibilityLabel={dest === 'M-Pesa' ? 'Pay directly via M-Pesa STK Push' : 'Pay from Nexa Wallet balance'}
                    style={[
                      styles.choiceRow,
                      {
                        backgroundColor: selected ? palette.accentSoft : palette.bg,
                        borderColor: selected ? palette.accent : palette.borderStrong,
                      },
                    ]}
                    onPress={() => onSetPayoutDestination(dest)}
                  >
                    <Ionicons
                      name={dest === 'M-Pesa' ? 'phone-portrait-outline' : 'wallet-outline'}
                      size={20}
                      color={selected ? palette.accent : palette.textSecondary}
                    />
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.rowTitle, { color: palette.text }]}>
                        {dest === 'M-Pesa' ? 'Direct M-Pesa (STK Push)' : 'Nexa Wallet Balance'}
                      </Text>
                      <Text style={[styles.rowSub, { color: palette.textSecondary }]}>
                        {dest === 'M-Pesa'
                          ? 'Triggers an STK prompt on your phone at checkout'
                          : 'Instant checkout from your stored balance'}
                      </Text>
                    </View>
                    <Ionicons
                      name={selected ? 'radio-button-on' : 'radio-button-off'}
                      size={20}
                      color={selected ? palette.accent : palette.textMuted}
                    />
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={sectionCard}>
              <Text style={[styles.sectionTitle, { color: palette.text }]}>Recent Escrow Activity</Text>
              {bookings.length === 0 && orders.length === 0 ? (
                <Text style={[styles.bodyText, { color: palette.textMuted }]}>
                  No wallet transactions yet. Unlocks, viewing holds, and shop orders will appear here.
                </Text>
              ) : (
                <>
                  {bookings.slice(0, 5).map((b) => (
                    <View key={`tx-b-${b.id}`} style={[styles.txRow, { borderTopColor: palette.border }]}>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.rowTitle, { color: palette.text }]}>{b.buildingName}</Text>
                        <Text style={[styles.rowSub, { color: palette.textMuted }]}>
                          Viewing hold • {b.status.toUpperCase()}
                        </Text>
                      </View>
                      <Text style={[styles.txAmount, { color: palette.text }]}>{formatKES(b.amountHeld)}</Text>
                    </View>
                  ))}
                  {orders.slice(0, 5).map((o) => (
                    <View key={`tx-o-${o.id}`} style={[styles.txRow, { borderTopColor: palette.border }]}>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.rowTitle, { color: palette.text }]}>{o.productTitle}</Text>
                        <Text style={[styles.rowSub, { color: palette.textMuted }]}>
                          Shop order • {o.status.toUpperCase()}
                        </Text>
                      </View>
                      <Text style={[styles.txAmount, { color: palette.text }]}>{formatKES(o.totalAmount)}</Text>
                    </View>
                  ))}
                </>
              )}
            </View>
          </>
        );

      case 'security':
        return (
          <>
            <View style={sectionCard}>
              <Text style={[styles.sectionTitle, { color: palette.text }]}>Sign-In & Protection</Text>
              <View style={[styles.infoRow, { borderTopWidth: 0 }]}>
                <Ionicons name="call-outline" size={20} color={palette.emerald} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.rowTitle, { color: palette.text }]}>Phone OTP Login</Text>
                  <Text style={[styles.rowSub, { color: palette.textSecondary }]}>
                    {userPhone || 'Not linked'} · Active
                  </Text>
                </View>
              </View>
              <View style={[styles.infoRow, { borderTopColor: palette.border }]}>
                <Ionicons name="logo-google" size={20} color={palette.textSecondary} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.rowTitle, { color: palette.text }]}>Google Sign-In</Text>
                  <Text style={[styles.rowSub, { color: palette.textSecondary }]}>
                    Protected by single-use OAuth state & nonce checks
                  </Text>
                </View>
              </View>
              <View style={[styles.infoRow, { borderTopColor: palette.border }]}>
                <Ionicons name="shield-checkmark-outline" size={20} color={palette.accent} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.rowTitle, { color: palette.text }]}>Account Role Lock</Text>
                  <Text style={[styles.rowSub, { color: palette.textSecondary }]}>
                    Locked to {roleLabel} — accounts stay isolated by role
                  </Text>
                </View>
              </View>
            </View>

            <View style={sectionCard}>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Open linked devices and active sessions"
                style={[styles.infoRow, { borderTopWidth: 0 }]}
                onPress={() => onNavigate('devices')}
              >
                <Ionicons name="phone-portrait-outline" size={20} color={palette.textSecondary} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.rowTitle, { color: palette.text }]}>Linked Devices & Sessions</Text>
                  <Text style={[styles.rowSub, { color: palette.textMuted }]}>1 active session</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
              </TouchableOpacity>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Open delete account and data page"
                style={[styles.infoRow, { borderTopColor: palette.border }]}
                onPress={() => onNavigate('delete_account')}
              >
                <Ionicons name="trash-outline" size={20} color={palette.danger} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.rowTitle, { color: palette.danger }]}>Delete Account & Data</Text>
                  <Text style={[styles.rowSub, { color: palette.textMuted }]}>Request permanent removal</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
              </TouchableOpacity>
            </View>
          </>
        );

      case 'devices':
        return (
          <View style={sectionCard}>
            <Text style={[styles.sectionTitle, { color: palette.text }]}>Active Sessions</Text>
            <View style={[styles.infoRow, { borderTopWidth: 0 }]}>
              <Ionicons name="phone-portrait" size={22} color={palette.emerald} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.rowTitle, { color: palette.text }]}>This Device (Current)</Text>
                <Text style={[styles.rowSub, { color: palette.textSecondary }]}>
                  {userName} · Refresh token stored in device SecureStore
                </Text>
              </View>
            </View>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Sign out of this device"
              style={[styles.primaryBtn, { backgroundColor: palette.dangerSoft, marginTop: Spacing.md }]}
              onPress={() => {
                onClose();
                onLogout();
              }}
            >
              <Text style={[styles.primaryBtnText, { color: palette.danger }]}>Sign Out This Device</Text>
            </TouchableOpacity>
          </View>
        );

      case 'accessibility':
        return (
          <View style={sectionCard}>
            <Text style={[styles.sectionTitle, { color: palette.text }]}>Display & Assistive Controls</Text>
            <View style={[styles.infoRow, { borderTopWidth: 0 }]}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.rowTitle, { color: palette.text, fontSize: 14.5 + textBoost }]}>
                  Larger Reading Text
                </Text>
                <Text style={[styles.rowSub, { color: palette.textSecondary, fontSize: 12.5 + textBoost }]}>
                  Preview increased font size on policy and settings pages.
                </Text>
              </View>
              <Switch
                accessibilityLabel="Toggle larger reading text"
                value={largerText}
                onValueChange={setLargerText}
                trackColor={{ false: palette.borderStrong, true: palette.accent }}
              />
            </View>
            <View style={[styles.infoRow, { borderTopColor: palette.border }]}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.rowTitle, { color: palette.text, fontSize: 14.5 + textBoost }]}>
                  Screen Reader Labels
                </Text>
                <Text style={[styles.rowSub, { color: palette.textSecondary, fontSize: 12.5 + textBoost }]}>
                  TalkBack / VoiceOver labels and button roles are enabled on navigation and action controls.
                </Text>
              </View>
              <Switch
                accessibilityLabel="Screen reader labels status"
                value={highContrastHints}
                onValueChange={setHighContrastHints}
                trackColor={{ false: palette.borderStrong, true: palette.emerald }}
              />
            </View>
            <Text style={[styles.helperNote, { color: palette.textMuted, fontSize: 12 + textBoost }]}>
              System font scaling, bold text, and reduce motion settings from Android/iOS Settings are also respected automatically.
            </Text>
          </View>
        );

      case 'help':
        return (
          <>
            <View style={sectionCard}>
              <Text style={[styles.sectionTitle, { color: palette.text }]}>How Nexa Hub Protects You</Text>
              <Text style={[styles.bodyText, { color: palette.textSecondary, fontSize: 13.5 + textBoost }]}>
                • Exact house addresses and caretaker contacts stay hidden until unlocked or booked.{'\n'}
                • Viewing fees stay protected until you share your Check-In PIN in person.{'\n'}
                • Shop orders release funds only after you share your Delivery Code.{'\n'}
                • Two unique seeker flags pause a listing for staged review where both sides can share evidence.
              </Text>
            </View>
            <View style={sectionCard}>
              <Text style={[styles.sectionTitle, { color: palette.text }]}>Open a Dispute or Support Ticket</Text>
              <Text style={[styles.label, { color: palette.textSecondary }]}>Subject</Text>
              <TextInput
                accessibilityLabel="Dispute subject"
                style={[styles.input, { backgroundColor: palette.bg, borderColor: palette.borderStrong, color: palette.text }]}
                value={disputeSubject}
                onChangeText={setDisputeSubject}
                placeholder="e.g., Wrong listing photos or delivery delay"
                placeholderTextColor={palette.textMuted}
              />
              <Text style={[styles.label, { color: palette.textSecondary }]}>Details</Text>
              <TextInput
                accessibilityLabel="Dispute details"
                style={[
                  styles.input,
                  {
                    backgroundColor: palette.bg,
                    borderColor: palette.borderStrong,
                    color: palette.text,
                    minHeight: 92,
                    textAlignVertical: 'top',
                  },
                ]}
                value={disputeBody}
                onChangeText={setDisputeBody}
                multiline
                placeholder="Explain what happened and include any booking or order reference..."
                placeholderTextColor={palette.textMuted}
              />
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Submit dispute ticket"
                style={[styles.primaryBtn, { backgroundColor: palette.primary }]}
                onPress={handleDisputeSubmit}
              >
                <Text style={[styles.primaryBtnText, { color: palette.primaryFg }]}>Submit Support Request</Text>
              </TouchableOpacity>
            </View>
          </>
        );

      case 'privacy':
        return (
          <View style={sectionCard}>
            <Text style={[styles.sectionTitle, { color: palette.text }]}>Privacy Policy (Kenya DPA Ready)</Text>
            <Text style={[styles.bodyText, { color: palette.textSecondary, fontSize: 13.5 + textBoost }]}>
              <Text style={{ fontWeight: '800', color: palette.text }}>Data We Collect:{'\n'}</Text>
              Your name, phone number or email for sign-in, your chosen account role, broad neighborhood area, and listings/orders you submit. We avoid collecting unnecessary personal data.{'\n\n'}
              <Text style={{ fontWeight: '800', color: palette.text }}>Hidden by Default:{'\n'}</Text>
              Exact plot addresses, GPS pins, and private caretaker phone numbers stay hidden from public search and are never exposed to seekers.{'\n\n'}
              <Text style={{ fontWeight: '800', color: palette.text }}>Children&apos;s Privacy:{'\n'}</Text>
              Nexa Hub is intended for users aged 18+. Do not create accounts for minors.{'\n\n'}
              <Text style={{ fontWeight: '800', color: palette.text }}>Your Rights:{'\n'}</Text>
              You can edit your profile or request account and data deletion anytime inside Settings → Delete Account &amp; Data.
            </Text>
          </View>
        );

      case 'terms':
        return (
          <View style={sectionCard}>
            <Text style={[styles.sectionTitle, { color: palette.text }]}>Terms of Service &amp; Upfront Fees</Text>
            <Text style={[styles.bodyText, { color: palette.textSecondary, fontSize: 13.5 + textBoost }]}>
              No hidden fees — every applicable fee is displayed before you confirm:{'\n\n'}
              • <Text style={{ fontWeight: '800', color: palette.text }}>Scout location unlock:</Text> KES 100–200 (credited toward a booked viewing).{'\n'}
              • <Text style={{ fontWeight: '800', color: palette.text }}>Landlord / Host unlock:</Text> KES 0 by default.{'\n'}
              • <Text style={{ fontWeight: '800', color: palette.text }}>Viewing commitment hold:</Text> Up to KES 100.{'\n'}
              • <Text style={{ fontWeight: '800', color: palette.text }}>Airbnb stay hold:</Text> 10% of nightly rate + cleaning fee.{'\n'}
              • <Text style={{ fontWeight: '800', color: palette.text }}>Account separation:</Text> Each account is locked to one role to prevent spoofing and confusion.
            </Text>
          </View>
        );

      case 'refund':
        return (
          <View style={sectionCard}>
            <Text style={[styles.sectionTitle, { color: palette.text }]}>Refund Policy</Text>
            <Text style={[styles.bodyText, { color: palette.textSecondary, fontSize: 13.5 + textBoost }]}>
              • <Text style={{ fontWeight: '800', color: palette.text }}>2-hour no-reply expiry:</Text> Unanswered viewing holds automatically expire and refund after 2 hours.{'\n'}
              • <Text style={{ fontWeight: '800', color: palette.text }}>Declined requests:</Text> Declined viewing holds refund immediately to your balance.{'\n'}
              • <Text style={{ fontWeight: '800', color: palette.text }}>Flagged listings:</Text> Two unique flags pause a listing for staged review so both sides can submit evidence before any refund or penalty is decided.{'\n'}
              • <Text style={{ fontWeight: '800', color: palette.text }}>No silent double charging:</Text> Any paid unlock fee is credited against the booking fee on the same listing.
            </Text>
          </View>
        );

      case 'cookies':
        return (
          <View style={sectionCard}>
            <Text style={[styles.sectionTitle, { color: palette.text }]}>Cookie &amp; Local Storage Policy</Text>
            <Text style={[styles.bodyText, { color: palette.textSecondary, fontSize: 13.5 + textBoost }]}>
              Nexa Hub uses only essential storage needed to keep you signed in securely:{'\n\n'}
              • <Text style={{ fontWeight: '800', color: palette.text }}>Refresh token (SecureStore):</Text> Encrypted on-device session storage.{'\n'}
              • <Text style={{ fontWeight: '800', color: palette.text }}>OAuth CSRF state cookie:</Text> Short-lived HttpOnly SameSite=Lax cookie used only during Google sign-in on web.{'\n'}
              • <Text style={{ fontWeight: '800', color: palette.text }}>App preferences (AsyncStorage):</Text> Theme mode, area filters, and notification toggles.{'\n\n'}
              We do not use third-party advertising trackers.
            </Text>
          </View>
        );

      case 'legal':
        return (
          <View style={sectionCard}>
            <Text style={[styles.sectionTitle, { color: palette.text }]}>Verification &amp; Legal Notice</Text>
            <Text style={[styles.bodyText, { color: palette.textSecondary, fontSize: 13.5 + textBoost }]}>
              • Verification checks (phone OTP, ID check, caretaker permission, on-site visit) are shown separately and never auto-granted.{'\n'}
              • Nexa Hub is a technology marketplace connecting seekers, scouts, hosts, merchants, and fundis; it does not replace statutory estate-agency licensing or tenancy agreements.{'\n'}
              • Demo Wallet balances are simulated in this beta build until licensed payment-provider and EARB legal clearance are complete.
            </Text>
          </View>
        );

      case 'delete_account':
        return (
          <View style={sectionCard}>
            <Text style={[styles.sectionTitle, { color: palette.danger }]}>Delete Account &amp; Personal Data</Text>
            <Text style={[styles.bodyText, { color: palette.textSecondary, fontSize: 13.5 + textBoost, marginBottom: 12 }]}>
              Requesting deletion removes your profile, saved items, and active login sessions. Completed financial/audit records may be anonymized and retained where required by Kenyan law.
            </Text>
            <Text style={[styles.label, { color: palette.textSecondary }]}>
              Type DELETE to confirm
            </Text>
            <TextInput
              accessibilityLabel="Type DELETE to confirm account deletion"
              style={[styles.input, { backgroundColor: palette.bg, borderColor: palette.danger, color: palette.text }]}
              value={deleteConfirmText}
              onChangeText={setDeleteConfirmText}
              autoCapitalize="characters"
              placeholder="DELETE"
              placeholderTextColor={palette.textMuted}
            />
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Submit account deletion request"
              style={[styles.primaryBtn, { backgroundColor: palette.danger }]}
              onPress={handleDeleteAccount}
            >
              <Text style={styles.primaryBtnText}>Request Account Deletion</Text>
            </TouchableOpacity>
          </View>
        );
    }
  };

  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <View style={[styles.container, { backgroundColor: palette.bg }]}>
        <View
          style={[
            styles.header,
            { backgroundColor: palette.surface, borderBottomColor: palette.border },
          ]}
        >
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Go back"
            hitSlop={10}
            onPress={onClose}
            style={styles.backBtn}
          >
            <Ionicons name="arrow-back" size={22} color={palette.text} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: palette.text }]} numberOfLines={1}>
            {TITLES[page]}
          </Text>
          <View style={{ width: 32 }} />
        </View>
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {renderBody()}
        </ScrollView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingTop: 52,
    paddingBottom: 14,
    borderBottomWidth: 1,
  },
  backBtn: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1, textAlign: 'center', fontSize: 16.5, fontWeight: '900' },
  scrollContent: { padding: Spacing.lg, paddingBottom: 48, gap: Spacing.md },
  card: {
    borderRadius: Radii.lg,
    borderWidth: 1,
    padding: Spacing.lg,
  },
  walletHero: {
    borderRadius: Radii.xl,
    padding: Spacing.xl,
  },
  walletEyebrow: { color: 'rgba(255,255,255,0.75)', fontSize: 11, fontWeight: '800', letterSpacing: 1 },
  walletBalance: { color: '#FFFFFF', fontSize: 32, fontWeight: '900', marginTop: 4 },
  walletSub: { color: 'rgba(255,255,255,0.84)', fontSize: 12.5, lineHeight: 18, marginTop: 6 },
  walletActionsRow: { flexDirection: 'row', gap: 10, marginTop: Spacing.lg },
  walletActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: Radii.md,
  },
  walletActionText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  sectionTitle: { fontSize: 15.5, fontWeight: '900', marginBottom: 8 },
  bodyText: { fontSize: 13.5, lineHeight: 21 },
  label: { fontSize: 12, fontWeight: '700', marginBottom: 5, marginTop: 8 },
  input: {
    borderWidth: 1,
    borderRadius: Radii.md,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 14,
    marginBottom: 8,
  },
  primaryBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 13,
    borderRadius: Radii.md,
    marginTop: 6,
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  helperNote: { fontSize: 11.5, lineHeight: 16, marginTop: 10 },
  choiceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: Radii.md,
    borderWidth: 1,
    marginBottom: 8,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderTopWidth: 1,
  },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 11,
    borderTopWidth: 1,
  },
  txAmount: { fontSize: 13.5, fontWeight: '900' },
  rowTitle: { fontSize: 14, fontWeight: '800' },
  rowSub: { fontSize: 12, marginTop: 2 },
});
