import React, { useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NexaLogo } from '../components/NexaLogo';
import { WelcomeShowcase } from '../components/WelcomeShowcase';
import { NAIROBI_AREAS, ROLE_META } from '../data/mockData';
import * as AuthSession from 'expo-auth-session';
import * as WebBrowser from 'expo-web-browser';
import { getApiBase, requestOtp, startGoogleAuth, verifyGoogleAuth, verifyOtp } from '../services/apiClient';

WebBrowser.maybeCompleteAuthSession();
import { useNexa } from '../store/NexaStore';
import { Radii, Spacing } from '../theme';
import { UserRole } from '../types';

const WELCOME_SLIDES = [
  {
    icon: 'home-outline' as const,
    eyebrow: 'NAIROBI METROPOLITAN',
    title: 'Real homes, free to scroll.',
    body: 'Swipe photo & video tours across Githurai 44, Ruaraka, Kasarani, and Ruaka with schools, hospitals, and stages shown upfront.',
  },
  {
    icon: 'shield-checkmark-outline' as const,
    eyebrow: 'TRUSTED FUND ESCROW',
    title: 'Pay only when you are safe.',
    body: 'Viewing fees stay held in Nexa Hub until you share your Check-In PIN. Shop orders release only with your Delivery Code.',
  },
  {
    icon: 'storefront-outline' as const,
    eyebrow: 'LOCAL MARKETPLACE',
    title: 'See who you buy from.',
    body: 'Buy TVs, fridges, kitchenware, and shoes from real local shops you can filter by neighborhood.',
  },
];

export const OnboardingFlow: React.FC = () => {
  const {
    palette,
    stage,
    setStage,
    userName,
    setUserName,
    userPhone,
    setUserPhone,
    role,
    setRole,
    enterAsGuest,
    roleDetails,
    setRoleDetails,
    preferredAreas,
    togglePreferredArea,
  } = useNexa();

  const [slideIdx, setSlideIdx] = useState(0);
  const [authMode, setAuthMode] = useState<'signup' | 'signin'>('signup');
  const [nameInput, setNameInput] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [otpStep, setOtpStep] = useState(false);
  const [otp, setOtp] = useState('');
  const [otpBusy, setOtpBusy] = useState(false);
  const [otpError, setOtpError] = useState<string | null>(null);
  const [idFrontCaptured, setIdFrontCaptured] = useState(false);
  const [idBackCaptured, setIdBackCaptured] = useState(false);
  const [scoutResponsibilityOk, setScoutResponsibilityOk] = useState(false);
  const [areaQuery, setAreaQuery] = useState('');
  const [catExpanded, setCatExpanded] = useState(false);
  const [merchantCats, setMerchantCats] = useState<string[]>([]);
  const [shopDesc, setShopDesc] = useState('');
  const [ownerHandle, setOwnerHandle] = useState('');
  const [permitCaptured, setPermitCaptured] = useState(false);
  const [shopPhotoCaptured, setShopPhotoCaptured] = useState(false);
  const [deliveryScope, setDeliveryScope] = useState<'nairobi' | 'metro' | 'kenya'>('metro');
  const [deliveryModes, setDeliveryModes] = useState<string[]>(['Same-Day Rider', 'Pick-Up at Shop']);
  const [freeDeliveryRule, setFreeDeliveryRule] = useState<'always' | '3000+' | 'flat'>('3000+');
  const [serviceModes, setServiceModes] = useState<string[]>(['At My Shop', 'Mobile / Home Visit']);
  const [servicePricingRule, setServicePricingRule] = useState<'fixed' | 'quote' | 'hourly'>('fixed');
  const [ownershipDocCaptured, setOwnershipDocCaptured] = useState(false);
  const [hostViewingMode, setHostViewingMode] = useState<'direct' | 'caretaker' | 'scouts'>('direct');
  const [hostDepositTerms, setHostDepositTerms] = useState<string[]>(['1 Month Deposit', 'Trusted Fund Escrow']);
  const [hostAmenities, setHostAmenities] = useState<string[]>(['24/7 Water', 'Prepaid Tokens']);
  const [hostVacancy, setHostVacancy] = useState<'now' | 'soon' | 'waitlist'>('now');
  const [airbnbCheckIn, setAirbnbCheckIn] = useState<'lockbox' | 'host' | 'reception'>('lockbox');
  const [airbnbBookingOpts, setAirbnbBookingOpts] = useState<string[]>(['Nightly Rate', 'Instant Book']);
  const [airbnbRules, setAirbnbRules] = useState<string[]>(['No Smoking', 'No Parties']);
  const [airbnbCancelPolicy, setAirbnbCancelPolicy] = useState<'flexible' | 'moderate' | 'strict'>('flexible');

  const fireTap = () => {
    try {
      Haptics.selectionAsync().catch(() => {});
    } catch {}
  };

  if (stage === 'welcome') {
    const slide = WELCOME_SLIDES[slideIdx];
    const isLast = slideIdx === WELCOME_SLIDES.length - 1;
    const isTrustSlide = slideIdx === 1;
    const isDark = palette.mode === 'dark';
    const accent = isTrustSlide ? palette.emerald : palette.accent;

    const bgColors: readonly [string, string, string] = isDark
      ? slideIdx === 0
        ? ['#24150B', '#121826', '#0B1120']
        : slideIdx === 1
        ? ['#07261E', '#0D1C26', '#0B1120']
        : ['#1C1830', '#1E1512', '#0B1120']
      : slideIdx === 0
      ? ['#FFE8D1', '#FFF5EC', '#F8F7F4']
      : slideIdx === 1
      ? ['#D4F5E7', '#ECFDF5', '#F8F7F4']
      : ['#ECE6FF', '#FFF1E6', '#F8F7F4'];

    const orbTopColor = isDark
      ? slideIdx === 0
        ? 'rgba(249,115,22,0.18)'
        : slideIdx === 1
        ? 'rgba(16,185,129,0.16)'
        : 'rgba(168,85,247,0.18)'
      : slideIdx === 0
      ? 'rgba(249,115,22,0.22)'
      : slideIdx === 1
      ? 'rgba(5,150,105,0.16)'
      : 'rgba(139,92,246,0.16)';

    const orbBottomColor = isDark
      ? slideIdx === 0
        ? 'rgba(245,158,11,0.10)'
        : slideIdx === 1
        ? 'rgba(6,182,212,0.10)'
        : 'rgba(249,115,22,0.12)'
      : slideIdx === 0
      ? 'rgba(251,146,60,0.14)'
      : slideIdx === 1
      ? 'rgba(16,185,129,0.12)'
      : 'rgba(249,115,22,0.14)';

    return (
      <LinearGradient
        colors={bgColors}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.flex}
      >
        <View
          pointerEvents="none"
          style={[
            styles.bgOrbTop,
            { backgroundColor: orbTopColor },
          ]}
        />
        <View
          pointerEvents="none"
          style={[
            styles.bgOrbBottom,
            { backgroundColor: orbBottomColor },
          ]}
        />
        <SafeAreaView style={styles.flex}>
          <View style={styles.topRow}>
            <NexaLogo size={40} />
            <TouchableOpacity
              onPress={() => {
                fireTap();
                setStage('auth');
              }}
              style={[
                styles.skipPill,
                {
                  backgroundColor: isDark
                    ? 'rgba(255,255,255,0.10)'
                    : 'rgba(255,255,255,0.75)',
                },
              ]}
            >
              <Text style={[styles.skipText, { color: palette.textSecondary }]}>Skip</Text>
            </TouchableOpacity>
          </View>

          <View style={{ paddingHorizontal: Spacing.xl, marginTop: Spacing.sm }}>
            <Text style={{ fontSize: 12.5, fontWeight: '700', color: palette.textSecondary, lineHeight: 18 }}>
              The next generation of connecting tenants to homes in one place.
            </Text>
          </View>

          <View style={styles.slideBody}>
            <WelcomeShowcase slideIdx={slideIdx} />

            <View style={styles.copyBlock}>
              <Text style={[styles.eyebrow, { color: accent }]}>{slide.eyebrow}</Text>
              <Text style={[styles.heroTitle, { color: palette.text }]}>{slide.title}</Text>
              <Text style={[styles.heroDesc, { color: palette.textSecondary }]}>
                {slide.body}
              </Text>
            </View>
          </View>

          <View style={styles.footer}>
            <View style={styles.footerTopRow}>
              <View style={styles.dots}>
                {WELCOME_SLIDES.map((_, i) => (
                  <TouchableOpacity
                    key={i}
                    hitSlop={10}
                    onPress={() => {
                      fireTap();
                      setSlideIdx(i);
                    }}
                    style={[
                      styles.dot,
                      { backgroundColor: palette.borderStrong },
                      i === slideIdx && { width: 30, backgroundColor: accent },
                    ]}
                  />
                ))}
              </View>
              <Text style={[styles.slideCount, { color: palette.textMuted }]}>
                {slideIdx + 1} / {WELCOME_SLIDES.length}
              </Text>
            </View>

            <View style={styles.btnRow}>
              {slideIdx > 0 && (
                <TouchableOpacity
                  style={[
                    styles.backIconBtn,
                    {
                      backgroundColor: isDark
                        ? 'rgba(21,30,50,0.85)'
                        : 'rgba(255,255,255,0.88)',
                      borderColor: palette.borderStrong,
                    },
                  ]}
                  onPress={() => {
                    fireTap();
                    setSlideIdx((s) => Math.max(0, s - 1));
                  }}
                >
                  <Ionicons name="arrow-back" size={20} color={palette.text} />
                </TouchableOpacity>
              )}
              <TouchableOpacity
                style={[
                  styles.primaryBtn,
                  { flex: 1, backgroundColor: isLast ? palette.accent : palette.primary },
                ]}
                onPress={() => {
                  fireTap();
                  isLast ? setStage('auth') : setSlideIdx((s) => s + 1);
                }}
              >
                <Text
                  style={[
                    styles.primaryBtnText,
                    { color: isLast ? '#FFFFFF' : palette.primaryFg },
                  ]}
                >
                  {isLast ? 'Create account' : 'Next'}
                </Text>
                <Ionicons
                  name="arrow-forward"
                  size={18}
                  color={isLast ? '#FFFFFF' : palette.primaryFg}
                />
              </TouchableOpacity>
            </View>
            <TouchableOpacity
              onPress={() => {
                fireTap();
                enterAsGuest();
              }}
              style={{ alignItems: 'center', paddingVertical: 10, marginTop: 4 }}
            >
              <Text style={{ fontSize: 13.5, fontWeight: '800', color: palette.textSecondary }}>
                Explore homes as guest
              </Text>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </LinearGradient>
    );
  }

  if (stage === 'auth') {
    const isDark = palette.mode === 'dark';
    const authBg: readonly [string, string, string] = isDark
      ? ['#1E140E', '#0F172A', '#07241D']
      : ['#FFE9D6', '#F8F7F4', '#E2F6EE'];

    return (
      <LinearGradient
        colors={authBg}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.flex}
      >
        <View
          pointerEvents="none"
          style={[
            styles.bgOrbTop,
            {
              backgroundColor: isDark
                ? 'rgba(249,115,22,0.16)'
                : 'rgba(249,115,22,0.20)',
            },
          ]}
        />
        <View
          pointerEvents="none"
          style={[
            styles.bgOrbBottom,
            {
              backgroundColor: isDark
                ? 'rgba(16,185,129,0.16)'
                : 'rgba(5,150,105,0.16)',
            },
          ]}
        />
        <SafeAreaView style={styles.flex}>
          <ScrollView
            contentContainerStyle={[
              styles.scrollPad,
              { flexGrow: 1, justifyContent: 'space-between' },
            ]}
            keyboardShouldPersistTaps="handled"
          >
            {/* Top utility row */}
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: Spacing.lg,
              }}
            >
              <TouchableOpacity
                onPress={() => {
                  fireTap();
                  setStage('welcome');
                }}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 4,
                  paddingHorizontal: 12,
                  paddingVertical: 7,
                  borderRadius: Radii.pill,
                  backgroundColor: isDark
                    ? 'rgba(255,255,255,0.10)'
                    : 'rgba(255,255,255,0.82)',
                }}
              >
                <Ionicons name="chevron-back" size={16} color={palette.text} />
                <Text style={{ fontSize: 12, fontWeight: '800', color: palette.text }}>
                  Welcome
                </Text>
              </TouchableOpacity>

              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 5,
                  paddingHorizontal: 10,
                  paddingVertical: 6,
                  borderRadius: Radii.pill,
                  backgroundColor: isDark ? '#063729' : '#ECFDF5',
                  borderWidth: 1,
                  borderColor: 'rgba(5,150,105,0.28)',
                }}
              >
                <Ionicons name="shield-checkmark" size={13} color="#059669" />
                <Text style={{ fontSize: 11, fontWeight: '800', color: '#059669' }}>
                  Kenya Verified
                </Text>
              </View>
            </View>

            <View>
              {/* Brand lockup */}
              <View style={[styles.authHeader, { alignItems: 'center' }]}>
                <NexaLogo size={62} showMotto centered />
                <Text
                  style={[
                    styles.lightTitle,
                    { color: palette.text, marginTop: Spacing.lg, textAlign: 'center' },
                  ]}
                >
                  {authMode === 'signin' ? 'Welcome back' : 'Create your account'}
                </Text>
                <Text
                  style={[
                    styles.lightSub,
                    {
                      color: palette.textSecondary,
                      textAlign: 'center',
                      maxWidth: 300,
                      marginBottom: Spacing.sm,
                    },
                  ]}
                >
                  {authMode === 'signin'
                    ? 'Sign in with your verified +254 phone or Google account.'
                    : 'Verified +254 accounts keep Scouts, Hosts, and local Merchants accountable.'}
                </Text>
              </View>

              {/* Elevated Auth Card */}
              <View
                style={[
                  styles.card,
                  {
                    backgroundColor: isDark
                      ? 'rgba(21,30,50,0.92)'
                      : 'rgba(255,255,255,0.96)',
                    borderColor: isDark ? '#2C3B59' : 'rgba(230,225,214,0.9)',
                    shadowColor: '#0F172A',
                    shadowOpacity: isDark ? 0.35 : 0.08,
                    shadowRadius: 18,
                    shadowOffset: { width: 0, height: 10 },
                    elevation: 6,
                    padding: Spacing.xl,
                  },
                ]}
              >
                {/* Sign In vs Create Account Toggle */}
                <View
                  style={{
                    flexDirection: 'row',
                    backgroundColor: palette.surfaceMuted,
                    borderRadius: Radii.pill,
                    padding: 4,
                    marginBottom: Spacing.lg,
                  }}
                >
                  {(['signup', 'signin'] as const).map((mode) => {
                    const active = authMode === mode;
                    return (
                      <TouchableOpacity
                        key={mode}
                        style={{
                          flex: 1,
                          paddingVertical: 9,
                          borderRadius: Radii.pill,
                          alignItems: 'center',
                          backgroundColor: active ? palette.surface : 'transparent',
                        }}
                        onPress={() => {
                          fireTap();
                          setAuthMode(mode);
                          setOtpStep(false);
                          setOtp('');
                          setOtpError(null);
                        }}
                      >
                        <Text
                          style={{
                            fontSize: 13,
                            fontWeight: active ? '800' : '600',
                            color: active ? palette.text : palette.textMuted,
                          }}
                        >
                          {mode === 'signup' ? 'Create Account' : 'Sign In'}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {authMode === 'signup' && (
                  <>
                    <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
                      Your Name
                    </Text>
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        borderWidth: 1,
                        borderRadius: Radii.md,
                        backgroundColor: palette.bg,
                        borderColor: palette.borderStrong,
                        paddingHorizontal: Spacing.md,
                        marginBottom: Spacing.md,
                      }}
                    >
                      <Ionicons
                        name="person-outline"
                        size={17}
                        color={palette.textMuted}
                        style={{ marginRight: 8 }}
                      />
                      <TextInput
                        style={{
                          flex: 1,
                          paddingVertical: 12,
                          fontSize: 15,
                          color: palette.text,
                        }}
                        value={nameInput}
                        onChangeText={setNameInput}
                        placeholder="Enter your full name"
                        placeholderTextColor={palette.textMuted}
                        autoCapitalize="words"
                      />
                    </View>
                  </>
                )}

                <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
                  Phone Number (Kenya)
                </Text>
                <View style={styles.phoneRow}>
                  <View
                    style={[
                      styles.prefixBox,
                      {
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 6,
                        backgroundColor: palette.surfaceMuted,
                        borderColor: palette.borderStrong,
                      },
                    ]}
                  >
                    <View
                      style={{
                        width: 7,
                        height: 7,
                        borderRadius: 4,
                        backgroundColor: '#059669',
                      }}
                    />
                    <Text style={[styles.prefixText, { color: palette.text }]}>+254</Text>
                  </View>
                  <TextInput
                    style={[
                      styles.input,
                      {
                        flex: 1,
                        marginBottom: 0,
                        backgroundColor: palette.bg,
                        borderColor: palette.borderStrong,
                        color: palette.text,
                      },
                    ]}
                    value={phoneInput}
                    onChangeText={setPhoneInput}
                    keyboardType="phone-pad"
                    placeholder="712 345 678"
                    placeholderTextColor={palette.textMuted}
                  />
                </View>

                {otpStep ? (
                  <View style={{ marginTop: Spacing.md }}>
                    <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
                      Enter the 6-digit OTP sent to your phone
                    </Text>
                    <TextInput
                      style={[
                        styles.input,
                        {
                          backgroundColor: palette.bg,
                          borderColor: palette.borderStrong,
                          color: palette.text,
                          letterSpacing: 4,
                          fontWeight: '800',
                        },
                      ]}
                      value={otp}
                      onChangeText={setOtp}
                      keyboardType="number-pad"
                      maxLength={6}
                      placeholder="123456"
                      placeholderTextColor={palette.textMuted}
                    />
                    {otpError ? (
                      <Text style={{ color: palette.danger, fontSize: 12, marginBottom: Spacing.xs }}>
                        {otpError}
                      </Text>
                    ) : null}
                    <TouchableOpacity
                      disabled={otpBusy}
                      style={[styles.primaryBtn, { backgroundColor: palette.emerald, opacity: otpBusy ? 0.65 : 1 }]}
                      onPress={async () => {
                        fireTap();
                        const digits = phoneInput.replace(/\D/g, '').replace(/^0/, '');
                        if (digits.length < 9) {
                          setOtpError('Enter a valid Kenyan phone number (e.g. 712 345 678).');
                          return;
                        }
                        const normalized = `+254${digits}`;
                        setOtpBusy(true);
                        setOtpError(null);
                        const res = await verifyOtp(
                          normalized,
                          otp.trim(),
                          authMode === 'signup' ? nameInput.trim() : ''
                        );
                        setOtpBusy(false);
                        if (!res.ok) {
                          setOtpError(res.error || 'Invalid OTP code.');
                          return;
                        }
                        const resolvedName = res.user?.name?.trim() || nameInput.trim();
                        if (resolvedName) setUserName(resolvedName);
                        setUserPhone(normalized);
                        setStage(authMode === 'signin' && res.user?.active_role ? 'ready' : 'role');
                      }}
                    >
                      <Ionicons name="checkmark-circle" size={18} color="#FFFFFF" />
                      <Text style={[styles.primaryBtnText, { color: '#FFFFFF' }]}>
                        {otpBusy
                          ? 'Verifying...'
                          : authMode === 'signin'
                          ? 'Verify & Sign In'
                          : 'Verify & Create Account'}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      disabled={otpBusy}
                      onPress={() => {
                        fireTap();
                        setOtpStep(false);
                        setOtp('');
                        setOtpError(null);
                      }}
                      style={{ alignItems: 'center', marginTop: Spacing.sm }}
                    >
                      <Text style={{ fontSize: 12.5, fontWeight: '700', color: palette.textSecondary }}>
                        Change phone number or resend OTP
                      </Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <View>
                    {otpError ? (
                      <Text style={{ color: palette.danger, fontSize: 12, marginTop: Spacing.sm }}>
                        {otpError}
                      </Text>
                    ) : null}
                    <TouchableOpacity
                      disabled={otpBusy}
                      style={[
                        styles.primaryBtn,
                        { backgroundColor: palette.primary, marginTop: Spacing.lg, opacity: otpBusy ? 0.65 : 1 },
                      ]}
                      onPress={async () => {
                        fireTap();
                        if (authMode === 'signup' && !nameInput.trim()) {
                          setOtpError('Please enter your name to create an account.');
                          return;
                        }
                        const digits = phoneInput.replace(/\D/g, '').replace(/^0/, '');
                        if (digits.length < 9) {
                          setOtpError('Enter a valid Kenyan phone number (e.g. 712 345 678).');
                          return;
                        }
                        const normalized = `+254${digits}`;
                        setOtpBusy(true);
                        setOtpError(null);
                        const res = await requestOtp(normalized);
                        setOtpBusy(false);
                        if (!res.ok) {
                          setOtpError(res.error || 'Could not send OTP.');
                          return;
                        }
                        if (res.devCode) setOtp(res.devCode);
                        setOtpStep(true);
                      }}
                    >
                      <Ionicons name="call-outline" size={18} color={palette.primaryFg} />
                      <Text style={[styles.primaryBtnText, { color: palette.primaryFg }]}>
                        {otpBusy
                          ? 'Sending OTP...'
                          : authMode === 'signin'
                          ? 'Sign In with Phone'
                          : 'Continue with Phone'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}

                <View style={styles.orRow}>
                  <View style={[styles.orLine, { backgroundColor: palette.border }]} />
                  <Text style={[styles.orText, { color: palette.textMuted }]}>OR</Text>
                  <View style={[styles.orLine, { backgroundColor: palette.border }]} />
                </View>

                <TouchableOpacity
                  disabled={otpBusy}
                  style={[
                    styles.googleBtn,
                    {
                      backgroundColor: isDark ? palette.surfaceMuted : '#FFFFFF',
                      borderColor: palette.borderStrong,
                      opacity: otpBusy ? 0.65 : 1,
                    },
                  ]}
                  onPress={async () => {
                    fireTap();
                    setOtpStep(false);
                    setOtp('');
                    setOtpError(null);
                    setOtpBusy(true);
                    try {
                      const apiBase = getApiBase();
                      if (!apiBase) {
                        setOtpError('API URL is not configured.');
                        return;
                      }
                      const redirectUri = `${apiBase}/api/v1/auth/google/callback/`;
                      const appReturnUri = AuthSession.makeRedirectUri({ scheme: 'nexahub', path: 'oauth-callback' });
                      const start = await startGoogleAuth({ redirectUri });
                      if (!start.ok) {
                        setOtpError(start.error || 'Google sign-in is unavailable right now.');
                        return;
                      }
                      const webClientId = (
                        process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID_WEB ||
                        start.webClientId ||
                        ''
                      ).trim();
                      if (!start.clientIdsConfigured || !webClientId || !start.state || !start.nonce) {
                        setOtpError(
                          'Google Web Client ID is missing. Add GOOGLE_OAUTH_CLIENT_ID_WEB on Render and rebuild if needed.'
                        );
                        return;
                      }
                      const authUrl =
                        'https://accounts.google.com/o/oauth2/v2/auth' +
                        `?client_id=${encodeURIComponent(webClientId)}` +
                        `&redirect_uri=${encodeURIComponent(redirectUri)}` +
                        '&response_type=id_token' +
                        `&scope=${encodeURIComponent('openid email profile')}` +
                        `&state=${encodeURIComponent(start.state)}` +
                        `&nonce=${encodeURIComponent(start.nonce)}` +
                        '&prompt=select_account';
                      const result = await WebBrowser.openAuthSessionAsync(authUrl, appReturnUri);
                      if (result.type !== 'success' || !result.url) {
                        setOtpError('Google sign-in was cancelled.');
                        return;
                      }
                      const hashPart = result.url.includes('#') ? result.url.split('#')[1] : '';
                      const queryPart = result.url.includes('?') ? result.url.split('?')[1].split('#')[0] : '';
                      const params = new URLSearchParams(hashPart || queryPart);
                      const idToken = params.get('id_token');
                      const returnedState = params.get('state') || start.state;
                      if (!idToken) {
                        const oauthErr = params.get('error_description') || params.get('error');
                        setOtpError(
                          oauthErr
                            ? `Google error: ${oauthErr}`
                            : `No Google ID token returned. Confirm this Redirect URI is registered in Google Cloud: ${redirectUri}`
                        );
                        return;
                      }
                      const verified = await verifyGoogleAuth(returnedState, idToken);
                      if (!verified.ok) {
                        setOtpError(verified.error || 'Google sign-in verification failed.');
                        return;
                      }
                      if (verified.user?.name) setUserName(verified.user.name);
                      if (verified.user?.phone) setUserPhone(verified.user.phone);
                      setStage(authMode === 'signin' && verified.user?.active_role ? 'ready' : 'role');
                    } catch (err) {
                      setOtpError(
                        err instanceof Error ? err.message : 'Google sign-in failed unexpectedly.'
                      );
                    } finally {
                      setOtpBusy(false);
                    }
                  }}
                >
                  <Ionicons name="logo-google" size={18} color={palette.text} />
                  <Text style={[styles.googleBtnText, { color: palette.text }]}>
                    {authMode === 'signin' ? 'Sign in with Gmail' : 'Continue with Gmail'}
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Trust strip below card */}
              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'center',
                  flexWrap: 'wrap',
                  gap: 14,
                  marginTop: Spacing.lg,
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                  <Ionicons name="lock-closed-outline" size={13} color={palette.emerald} />
                  <Text style={{ fontSize: 11.5, fontWeight: '700', color: palette.textSecondary }}>
                    Trusted Fund
                  </Text>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                  <Ionicons name="shield-outline" size={13} color={palette.accent} />
                  <Text style={{ fontSize: 11.5, fontWeight: '700', color: palette.textSecondary }}>
                    No Phone Leaks
                  </Text>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                  <Ionicons name="sparkles-outline" size={13} color={palette.emerald} />
                  <Text style={{ fontSize: 11.5, fontWeight: '700', color: palette.textSecondary }}>
                    Free to Scroll
                  </Text>
                </View>
              </View>
            </View>

            {/* Footer actions */}
            <View style={{ marginTop: Spacing.lg, alignItems: 'center' }}>
              <TouchableOpacity
                style={{
                  paddingHorizontal: 18,
                  paddingVertical: 10,
                  borderRadius: Radii.pill,
                  backgroundColor: isDark
                    ? 'rgba(249,115,22,0.14)'
                    : 'rgba(249,115,22,0.10)',
                }}
                onPress={() => {
                  fireTap();
                  enterAsGuest();
                }}
              >
                <Text style={[styles.guestText, { color: palette.accent }]}>
                  Browse as Guest first →
                </Text>
              </TouchableOpacity>

              <Text style={[styles.termsNote, { color: palette.textMuted }]}>
                By continuing you accept Nexa Hub's Privacy & Intermediary Terms.
              </Text>
            </View>
          </ScrollView>
        </SafeAreaView>
      </LinearGradient>
    );
  }

  const isDark = palette.mode === 'dark';
  const stepBg: readonly [string, string, string] = isDark
    ? ['#1E140E', '#0F172A', '#07241D']
    : ['#FFE9D6', '#F8F7F4', '#E2F6EE'];

  const renderStepChrome = (
    stepNum: number,
    totalSteps: number,
    onBack: () => void,
    rightBadge?: string
  ) => (
    <View style={{ marginBottom: Spacing.lg }}>
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: Spacing.md,
        }}
      >
        <TouchableOpacity
          onPress={() => {
            fireTap();
            onBack();
          }}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 4,
            paddingHorizontal: 12,
            paddingVertical: 7,
            borderRadius: Radii.pill,
            backgroundColor: isDark
              ? 'rgba(255,255,255,0.10)'
              : 'rgba(255,255,255,0.84)',
          }}
        >
          <Ionicons name="chevron-back" size={16} color={palette.text} />
          <Text style={{ fontSize: 12, fontWeight: '800', color: palette.text }}>
            Back
          </Text>
        </TouchableOpacity>

        {rightBadge ? (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 5,
              paddingHorizontal: 10,
              paddingVertical: 6,
              borderRadius: Radii.pill,
              backgroundColor: isDark ? '#063729' : '#ECFDF5',
              borderWidth: 1,
              borderColor: 'rgba(5,150,105,0.28)',
            }}
          >
            <Ionicons name="shield-checkmark" size={13} color="#059669" />
            <Text style={{ fontSize: 11, fontWeight: '800', color: '#059669' }}>
              {rightBadge}
            </Text>
          </View>
        ) : (
          <NexaLogo size={26} compact />
        )}
      </View>

      {totalSteps > 0 && (
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {Array.from({ length: totalSteps }).map((_, idx) => (
            <View
              key={idx}
              style={{
                flex: 1,
                height: 5,
                borderRadius: 3,
                backgroundColor:
                  idx < stepNum
                    ? idx === stepNum - 1
                      ? palette.accent
                      : palette.emerald
                    : palette.borderStrong,
              }}
            />
          ))}
        </View>
      )}
    </View>
  );

  // Required step after Gmail Sign-In so every Kenyan account verifies a phone number
  if (stage === 'verify_phone') {
    return (
      <LinearGradient
        colors={stepBg}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.flex}
      >
        <View
          pointerEvents="none"
          style={[
            styles.bgOrbTop,
            {
              backgroundColor: isDark
                ? 'rgba(16,185,129,0.16)'
                : 'rgba(5,150,105,0.16)',
            },
          ]}
        />
        <View
          pointerEvents="none"
          style={[
            styles.bgOrbBottom,
            {
              backgroundColor: isDark
                ? 'rgba(249,115,22,0.14)'
                : 'rgba(249,115,22,0.18)',
            },
          ]}
        />
        <SafeAreaView style={styles.flex}>
          <ScrollView
            contentContainerStyle={[styles.scrollPad, { flexGrow: 1 }]}
            keyboardShouldPersistTaps="handled"
          >
            {renderStepChrome(0, 0, () => setStage('auth'), 'Final Check')}

            <Text style={[styles.stepChip, { color: palette.accent }]}>
              GMAIL CONNECTED • +254 SECURITY
            </Text>
            <Text style={[styles.lightTitle, { color: palette.text }]}>
              Verify your phone number
            </Text>
            <Text style={[styles.lightSub, { color: palette.textSecondary }]}>
              Because Nexa Hub is Kenya-based, every Gmail account verifies a +254 number to protect Trusted Fund viewings and orders.
            </Text>

            <View
              style={[
                styles.card,
                {
                  backgroundColor: isDark
                    ? 'rgba(21,30,50,0.92)'
                    : 'rgba(255,255,255,0.96)',
                  borderColor: isDark ? '#2C3B59' : 'rgba(230,225,214,0.9)',
                  shadowColor: '#0F172A',
                  shadowOpacity: isDark ? 0.35 : 0.08,
                  shadowRadius: 16,
                  shadowOffset: { width: 0, height: 8 },
                  elevation: 5,
                  padding: Spacing.xl,
                },
              ]}
            >
              <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
                Kenyan Phone Number
              </Text>
              <View style={styles.phoneRow}>
                <View
                  style={[
                    styles.prefixBox,
                    {
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 6,
                      backgroundColor: palette.surfaceMuted,
                      borderColor: palette.borderStrong,
                    },
                  ]}
                >
                  <View
                    style={{
                      width: 7,
                      height: 7,
                      borderRadius: 4,
                      backgroundColor: '#059669',
                    }}
                  />
                  <Text style={[styles.prefixText, { color: palette.text }]}>+254</Text>
                </View>
                <TextInput
                  style={[
                    styles.input,
                    {
                      flex: 1,
                      marginBottom: 0,
                      backgroundColor: palette.bg,
                      borderColor: palette.borderStrong,
                      color: palette.text,
                    },
                  ]}
                  value={phoneInput}
                  onChangeText={setPhoneInput}
                  keyboardType="phone-pad"
                  placeholder="712 345 678"
                  placeholderTextColor={palette.textMuted}
                />
              </View>

              <View style={{ marginTop: Spacing.md }}>
                <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
                  Verification Code (6-digit OTP)
                </Text>
                <TextInput
                  style={[
                    styles.input,
                    {
                      backgroundColor: palette.bg,
                      borderColor: palette.borderStrong,
                      color: palette.text,
                      letterSpacing: 4,
                      fontWeight: '800',
                    },
                  ]}
                  value={otp}
                  onChangeText={setOtp}
                  keyboardType="number-pad"
                  maxLength={6}
                  placeholder="123456"
                  placeholderTextColor={palette.textMuted}
                />
              </View>

              <TouchableOpacity
                style={[styles.primaryBtn, { backgroundColor: palette.emerald }]}
                onPress={() => {
                  fireTap();
                  setUserPhone(`+254 ${phoneInput || '712 345 678'}`);
                  setStage('role');
                }}
              >
                <Ionicons name="shield-checkmark" size={18} color="#FFFFFF" />
                <Text style={[styles.primaryBtnText, { color: '#FFFFFF' }]}>
                  Verify Number & Continue
                </Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </SafeAreaView>
      </LinearGradient>
    );
  }

  if (stage === 'role') {
    const roles: UserRole[] = ['seeker', 'scout', 'merchant', 'fundi_crew', 'host', 'airbnb_host'];
    return (
      <LinearGradient
        colors={stepBg}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.flex}
      >
        <View
          pointerEvents="none"
          style={[
            styles.bgOrbTop,
            {
              backgroundColor: isDark
                ? 'rgba(249,115,22,0.16)'
                : 'rgba(249,115,22,0.20)',
            },
          ]}
        />
        <View
          pointerEvents="none"
          style={[
            styles.bgOrbBottom,
            {
              backgroundColor: isDark
                ? 'rgba(16,185,129,0.16)'
                : 'rgba(5,150,105,0.14)',
            },
          ]}
        />
        <SafeAreaView style={styles.flex}>
          <ScrollView contentContainerStyle={[styles.scrollPad, { flexGrow: 1 }]}>
            {renderStepChrome(1, 3, () => setStage('auth'))}

            <Text style={[styles.stepChip, { color: palette.accent }]}>STEP 1 OF 3</Text>
            <Text style={[styles.lightTitle, { color: palette.text }]}>
              How will you use Nexa Hub?
            </Text>
            <Text style={[styles.lightSub, { color: palette.textSecondary }]}>
              Your profile, create buttons, and tools adapt to your choice. Switch anytime in Profile.
            </Text>

            {roles.map((r) => {
              const meta = ROLE_META[r];
              const selected = role === r;
              return (
                <TouchableOpacity
                  key={r}
                  activeOpacity={0.82}
                  style={[
                    styles.roleCard,
                    {
                      backgroundColor: isDark
                        ? selected
                          ? '#1E293B'
                          : 'rgba(21,30,50,0.88)'
                        : selected
                        ? '#FFFFFF'
                        : 'rgba(255,255,255,0.88)',
                      borderColor: selected ? palette.accent : palette.border,
                      shadowColor: selected ? palette.accent : '#0F172A',
                      shadowOpacity: selected ? 0.16 : 0.04,
                      shadowRadius: 10,
                      shadowOffset: { width: 0, height: 4 },
                      elevation: selected ? 4 : 1,
                    },
                  ]}
                  onPress={() => {
                    fireTap();
                    setRole(r);
                  }}
                >
                  <View
                    style={[
                      styles.roleIconBox,
                      {
                        backgroundColor: selected
                          ? palette.accentSoft
                          : palette.surfaceMuted,
                      },
                    ]}
                  >
                    <Ionicons
                      name={meta.icon as keyof typeof Ionicons.glyphMap}
                      size={22}
                      color={selected ? palette.accent : palette.text}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.roleTitle, { color: palette.text }]}>
                      {meta.label}
                    </Text>
                    <Text style={[styles.roleDesc, { color: palette.textSecondary }]}>
                      {meta.description}
                    </Text>
                  </View>
                  <Ionicons
                    name={selected ? 'checkmark-circle' : 'ellipse-outline'}
                    size={22}
                    color={selected ? palette.emerald : palette.borderStrong}
                  />
                </TouchableOpacity>
              );
            })}

            <TouchableOpacity
              style={[
                styles.primaryBtn,
                { backgroundColor: palette.primary, marginTop: Spacing.lg },
              ]}
              onPress={() => {
                fireTap();
                setStage('role_details');
              }}
            >
              <Text style={[styles.primaryBtnText, { color: palette.primaryFg }]}>
                Next: Your Profile Details
              </Text>
              <Ionicons name="arrow-forward" size={18} color={palette.primaryFg} />
            </TouchableOpacity>
          </ScrollView>
        </SafeAreaView>
      </LinearGradient>
    );
  }

  if (stage === 'role_details') {
    const isScout = role === 'scout';
    const isMerchant = role === 'merchant';
    const isFundi = role === 'fundi_crew';
    const isHost = role === 'host';
    const isAirbnb = role === 'airbnb_host';

    const isBusiness = isMerchant || isFundi || isHost || isAirbnb;
    const needsIdPhoto = isScout;
    const takenHandles = [
      '@brian.githurai',
      '@faith.finds',
      '@nexahub',
      '@sunview.plots',
      '@roysambu.luxe',
    ];
    const takenBusinessNames = isMerchant
      ? [
          'ruaraka appliances hub',
          "shiko's kicks",
          'shikos kicks',
          'kasarani homeware wholesale',
        ]
      : isFundi
      ? [
          'double touch salon',
          'kasarani calm spa',
          'mama njeri kitchen',
          'sparkleup nairobi crew',
          'swiftmove haulage ke',
          'fixit fundi collective',
        ]
      : isHost
      ? [
          'sunview flats',
          'green court residences',
          'nyayo gate apartments',
          'thika road heights',
        ]
      : [
          'roysambu luxe suites',
          'trm cozy studio',
          'westlands skyline loft',
          'kilimani garden stay',
        ];
    const isBusinessNameTaken =
      isBusiness &&
      roleDetails.businessOrHandle.trim().length > 0 &&
      takenBusinessNames.includes(roleDetails.businessOrHandle.trim().toLowerCase());
    const cleanHandle = roleDetails.businessOrHandle.trim().toLowerCase();
    const formattedHandle = cleanHandle
      ? cleanHandle.startsWith('@')
        ? cleanHandle
        : `@${cleanHandle}`
      : '';
    const isHandleTaken = isScout && !!formattedHandle && takenHandles.includes(formattedHandle);
    const businessCategories = isMerchant
      ? [
          'Appliances',
          'TVs & Electronics',
          'Kitchenware',
          'Shoes & Fashion',
          'Furniture',
          'Phones & Accessories',
          'Beauty & Care',
          'Groceries & Fresh',
          'Hardware & Tools',
          'Baby & Kids',
          'Other',
        ]
      : isFundi
      ? [
          'Salon & Hair',
          'Kinyozi / Barber',
          'Massage & Spa',
          'Food & Catering',
          'Hotels & Stays',
          'Cleaning',
          'Moving & Haulage',
          'Plumbing & Electrical',
          'Mechanics & Auto',
          'Laundry & Dry Clean',
          'Tutoring & Lessons',
          'Other',
        ]
      : isHost
      ? [
          'Bedsitters',
          'Singles / Doubles',
          '1-Bedroom',
          '2-Bedroom',
          '3-Bedroom+',
          'Studios',
          'Maisonettes / Own Compound',
          'Commercial / Shops',
          'Student Hostels',
        ]
      : [
          'Studio / Bedsitter',
          '1-Bedroom Suite',
          '2-Bedroom Apartment',
          'Entire Home',
          'Private Room',
          'Villa / Townhouse',
          'Penthouse / Loft',
          'Cottage / Retreat',
        ];

    const copy = isScout
      ? {
          title: 'Scout Identity & Verification',
          sub: 'Every Scout gets one unique @handle and verifies directly with on-site photos.',
          l1: 'Unique Scout Username (@handle)',
          p1: 'e.g., @dave.thikaroad',
          l2: 'How do you capture listings?',
          p2: 'In-person plot visits & original photos only',
          l3: 'Primary Operating Area / Estate',
          p3: 'e.g., Githurai 44, Kasarani & Thika Town',
          l4: 'ID Photo Verification (no typing ID number)',
          p4: '',
        }
      : isMerchant
      ? {
          title: 'Shop & Business Details',
          sub: 'So buyers always know who and where they buy from.',
          l1: 'Shop / Business Name',
          p1: 'e.g., Shiko’s Kicks / Ruaraka Appliances',
          l2: 'Main Product Category',
          p2: 'e.g., Appliances, TVs, Shoes, Kitchenware',
          l3: 'Exact Shop Location / Landmark',
          p3: 'e.g., Ruaraka, near Survey Stage',
          l4: 'Unique Business Handle (optional)',
          p4: 'e.g., @shikos.kicks',
        }
      : isFundi
      ? {
          title: 'Nexa Services Profile',
          sub: 'List your salon, kinyozi, massage, food joint, cleaning, moving, or repair service inside Nexa Market.',
          l1: 'Unique Service / Business Name',
          p1: 'e.g., Double Touch Salon',
          l2: 'Service Categories',
          p2: 'e.g., Salon & Hair, Massage & Spa, Food & Catering',
          l3: 'Exact Shop / Base Location or Landmark',
          p3: 'e.g., Kasarani, near Seasons Stage',
          l4: 'Owner Username (@handle — visible to clients)',
          p4: 'e.g., @doubletouch.salon',
        }
      : isHost
      ? {
          title: 'Landlord / Plot Details',
          sub: 'Verify your building once so Seekers deal directly with the owner or caretaker.',
          l1: 'Unique Plot / Management Name',
          p1: 'e.g., Sunrise Court Flats',
          l2: 'Unit Types Available',
          p2: 'e.g., Bedsitters, 1-Bedroom, 2-Bedroom',
          l3: 'Exact Plot Location / Landmark',
          p3: 'e.g., Kasarani Seasons, 2 mins from Stage',
          l4: 'Owner / Caretaker Username (@handle)',
          p4: 'e.g., @sunrisecourt.owner',
        }
      : isAirbnb
      ? {
          title: 'Airbnb Host Details',
          sub: 'Set up your direct-booking stay—no Scouts or middlemen.',
          l1: 'Unique Hosting Name / Brand',
          p1: 'e.g., Roysambu Sky Suites',
          l2: 'Stay Types Offered',
          p2: 'e.g., Studio, 1-Bedroom Suite, Entire Home',
          l3: 'Exact Building / Area Landmark',
          p3: 'e.g., Roysambu, 5 mins from TRM Mall',
          l4: 'Host Username (@handle — visible to guests)',
          p4: 'e.g., @roysambu.skysuites',
        }
      : {
          title: 'Quick Seeker Details',
          sub: 'Tell us what you are looking for so we tailor your feed.',
          l1: 'Display Name / Nickname',
          p1: 'e.g., Dave',
          l2: 'Looking For (optional)',
          p2: 'e.g., Bedsitter or 1-Bedroom',
          l3: 'Current Area / Estate',
          p3: 'e.g., Githurai 44',
          l4: 'Preferred Budget (optional)',
          p4: 'e.g., KES 7,000 – 14,000',
        };

    return (
      <LinearGradient
        colors={stepBg}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.flex}
      >
        <View
          pointerEvents="none"
          style={[
            styles.bgOrbTop,
            {
              backgroundColor: isDark
                ? 'rgba(249,115,22,0.16)'
                : 'rgba(249,115,22,0.18)',
            },
          ]}
        />
        <View
          pointerEvents="none"
          style={[
            styles.bgOrbBottom,
            {
              backgroundColor: isDark
                ? 'rgba(16,185,129,0.16)'
                : 'rgba(5,150,105,0.14)',
            },
          ]}
        />
        <SafeAreaView style={styles.flex}>
          <ScrollView
            contentContainerStyle={[styles.scrollPad, { flexGrow: 1 }]}
            keyboardShouldPersistTaps="handled"
          >
            {renderStepChrome(2, 3, () => setStage('role'))}

            <Text style={[styles.stepChip, { color: palette.accent }]}>
              STEP 2 OF 3 • {ROLE_META[role].label.toUpperCase()}
            </Text>
            <Text style={[styles.lightTitle, { color: palette.text }]}>{copy.title}</Text>
            <Text style={[styles.lightSub, { color: palette.textSecondary }]}>{copy.sub}</Text>

            <View
              style={[
                styles.card,
                {
                  backgroundColor: isDark
                    ? 'rgba(21,30,50,0.92)'
                    : 'rgba(255,255,255,0.96)',
                  borderColor: isDark ? '#2C3B59' : 'rgba(230,225,214,0.9)',
                  shadowColor: '#0F172A',
                  shadowOpacity: isDark ? 0.35 : 0.08,
                  shadowRadius: 16,
                  shadowOffset: { width: 0, height: 8 },
                  elevation: 5,
                  padding: Spacing.xl,
                },
              ]}
            >
              <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>{copy.l1}</Text>
              <TextInput
                style={[
                  styles.input,
                  {
                    backgroundColor: palette.bg,
                    borderColor: isHandleTaken
                      ? palette.danger
                      : isScout && formattedHandle
                      ? palette.emerald
                      : isBusinessNameTaken
                      ? palette.danger
                      : isBusiness && roleDetails.businessOrHandle.trim().length > 0
                      ? palette.emerald
                      : palette.borderStrong,
                    color: palette.text,
                    marginBottom:
                      (isScout && formattedHandle) ||
                      (isBusiness && roleDetails.businessOrHandle.trim().length > 0)
                        ? 6
                        : Spacing.md,
                  },
                ]}
                value={roleDetails.businessOrHandle}
                onChangeText={(v) => setRoleDetails({ ...roleDetails, businessOrHandle: v })}
                placeholder={copy.p1}
                placeholderTextColor={palette.textMuted}
                autoCapitalize={isScout ? 'none' : 'words'}
              />
              {isScout && formattedHandle.length > 0 && (
                <Text
                  style={{
                    fontSize: 11.5,
                    fontWeight: '800',
                    color: isHandleTaken ? palette.danger : palette.emerald,
                    marginBottom: Spacing.md,
                  }}
                >
                  {isHandleTaken
                    ? `${formattedHandle} is already taken — only one Scout can own each handle.`
                    : `${formattedHandle} is unique & available ✓`}
                </Text>
              )}
              {isBusiness && roleDetails.businessOrHandle.trim().length > 0 && (
                <Text
                  style={{
                    fontSize: 11.5,
                    fontWeight: '800',
                    color: isBusinessNameTaken ? palette.danger : palette.emerald,
                    marginBottom: Spacing.md,
                  }}
                >
                  {isBusinessNameTaken
                    ? isHost
                      ? 'That plot name is already registered — choose a unique name.'
                      : isAirbnb
                      ? 'That hosting name is already registered — choose a unique name.'
                      : 'That business name is already registered — choose a unique name.'
                    : isMerchant
                    ? 'Unique business name — available ✓'
                    : isFundi
                    ? 'Unique service name — available ✓'
                    : isHost
                    ? 'Unique plot name — available ✓'
                    : 'Unique hosting name — available ✓'}
                </Text>
              )}

              <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>{copy.l2}</Text>
              {isScout ? (
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => {
                    fireTap();
                    setScoutResponsibilityOk((v) => !v);
                    setRoleDetails({
                      ...roleDetails,
                      sourceOrCategory: 'In-person plot visits & original photos only',
                    });
                  }}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'flex-start',
                    gap: 10,
                    padding: 12,
                    borderRadius: Radii.md,
                    borderWidth: 1,
                    backgroundColor: scoutResponsibilityOk
                      ? palette.emeraldSoft
                      : palette.bg,
                    borderColor: scoutResponsibilityOk
                      ? palette.emerald
                      : palette.borderStrong,
                    marginBottom: Spacing.md,
                  }}
                >
                  <Ionicons
                    name={scoutResponsibilityOk ? 'checkbox' : 'square-outline'}
                    size={20}
                    color={scoutResponsibilityOk ? palette.emerald : palette.textMuted}
                  />
                  <Text
                    style={{
                      flex: 1,
                      fontSize: 12.5,
                      lineHeight: 18,
                      fontWeight: '600',
                      color: scoutResponsibilityOk ? palette.emeraldText : palette.textSecondary,
                    }}
                  >
                    I visit properties in person and capture my own photos/videos. No reposts from social media—I am responsible for my listings.
                  </Text>
                </TouchableOpacity>
              ) : isBusiness ? (
                <View style={{ marginBottom: Spacing.md }}>
                  <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={() => {
                      fireTap();
                      setCatExpanded((v) => !v);
                    }}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      borderWidth: 1,
                      borderRadius: Radii.md,
                      backgroundColor: palette.bg,
                      borderColor: catExpanded ? palette.accent : palette.borderStrong,
                      paddingHorizontal: Spacing.md,
                      paddingVertical: 12,
                    }}
                  >
                    <Text
                      style={{
                        flex: 1,
                        fontSize: 14,
                        color: merchantCats.length > 0 ? palette.text : palette.textMuted,
                        fontWeight: merchantCats.length > 0 ? '700' : '400',
                      }}
                      numberOfLines={1}
                    >
                      {merchantCats.length > 0
                        ? merchantCats.join(', ')
                        : isMerchant
                        ? 'Tap to pick product categories...'
                        : isFundi
                        ? 'Tap to pick service categories...'
                        : isHost
                        ? 'Tap to pick unit types...'
                        : 'Tap to pick stay types...'}
                    </Text>
                    <Ionicons
                      name={catExpanded ? 'chevron-up' : 'chevron-down'}
                      size={18}
                      color={palette.textSecondary}
                    />
                  </TouchableOpacity>

                  {catExpanded && (
                    <View
                      style={{
                        flexDirection: 'row',
                        flexWrap: 'wrap',
                        gap: 8,
                        marginTop: 10,
                        padding: 10,
                        borderRadius: Radii.md,
                        backgroundColor: palette.surfaceMuted,
                      }}
                    >
                      {businessCategories.map((cat) => {
                        const active = merchantCats.includes(cat);
                        return (
                          <TouchableOpacity
                            key={cat}
                            onPress={() => {
                              fireTap();
                              const next = active
                                ? merchantCats.filter((c) => c !== cat)
                                : [...merchantCats, cat];
                              setMerchantCats(next);
                              setRoleDetails({
                                ...roleDetails,
                                sourceOrCategory: next.join(', '),
                              });
                            }}
                            style={[
                              styles.areaChip,
                              {
                                backgroundColor: active ? palette.primary : palette.surface,
                                borderColor: active ? palette.primary : palette.borderStrong,
                                paddingVertical: 7,
                                paddingHorizontal: 11,
                              },
                            ]}
                          >
                            <Text
                              style={{
                                fontSize: 12,
                                fontWeight: '700',
                                color: active ? palette.primaryFg : palette.textSecondary,
                              }}
                            >
                              {cat}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  )}

                  <Text
                    style={[
                      styles.fieldLabel,
                      { color: palette.textSecondary, marginTop: Spacing.md },
                    ]}
                  >
                    {isMerchant
                      ? 'Short Shop Description'
                      : isFundi
                      ? 'Short Service Description & Starting Prices'
                      : isHost
                      ? 'Plot Size, Units & Highlights'
                      : 'Stay Description & Perks'}
                  </Text>
                  <TextInput
                    style={[
                      styles.input,
                      {
                        backgroundColor: palette.bg,
                        borderColor: palette.borderStrong,
                        color: palette.text,
                        minHeight: 72,
                        textAlignVertical: 'top',
                        marginBottom: 0,
                      },
                    ]}
                    value={shopDesc}
                    onChangeText={setShopDesc}
                    multiline
                    placeholder={
                      isMerchant
                        ? 'What you sell, warranty, wholesale or retail...'
                        : isFundi
                        ? 'Your work, packages, starting prices (e.g., Braids from KES 800)...'
                        : isHost
                        ? 'e.g., 2 plots (24 units), borehole water, tokens, CCTV, 2 mins to stage...'
                        : 'e.g., Fast Wi-Fi, Netflix, hot shower, rooftop pool, 5 mins to TRM...'
                    }
                    placeholderTextColor={palette.textMuted}
                  />
                </View>
              ) : (
                <TextInput
                  style={[styles.input, { backgroundColor: palette.bg, borderColor: palette.borderStrong, color: palette.text }]}
                  value={roleDetails.sourceOrCategory}
                  onChangeText={(v) => setRoleDetails({ ...roleDetails, sourceOrCategory: v })}
                  placeholder={copy.p2}
                  placeholderTextColor={palette.textMuted}
                />
              )}

              <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>{copy.l3}</Text>
              <TextInput
                style={[
                  styles.input,
                  {
                    backgroundColor: palette.bg,
                    borderColor: palette.borderStrong,
                    color: palette.text,
                    marginBottom: isBusiness ? 8 : Spacing.md,
                  },
                ]}
                value={roleDetails.locationDetail}
                onChangeText={(v) => setRoleDetails({ ...roleDetails, locationDetail: v })}
                placeholder={copy.p3}
                placeholderTextColor={palette.textMuted}
              />
              {isBusiness && (
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => {
                    fireTap();
                    setRoleDetails({
                      ...roleDetails,
                      locationDetail: 'Githurai 44, near Stage (Current GPS)',
                    });
                  }}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6,
                    alignSelf: 'flex-start',
                    paddingHorizontal: 12,
                    paddingVertical: 7,
                    borderRadius: Radii.pill,
                    backgroundColor: palette.emeraldSoft,
                    borderWidth: 1,
                    borderColor: palette.emerald + '55',
                    marginBottom: Spacing.md,
                  }}
                >
                  <Ionicons name="locate" size={14} color={palette.emerald} />
                  <Text style={{ fontSize: 12, fontWeight: '800', color: palette.emeraldText }}>
                    Use My Location
                  </Text>
                </TouchableOpacity>
              )}

              {isBusiness ? (
                <View>
                  <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
                    {isMerchant
                      ? 'Owner Username (@handle — visible to buyers)'
                      : isFundi
                      ? 'Owner Username (@handle — visible to clients)'
                      : isHost
                      ? 'Owner / Caretaker Username (@handle)'
                      : 'Host Username (@handle — visible to guests)'}
                  </Text>
                  <TextInput
                    style={[
                      styles.input,
                      {
                        backgroundColor: palette.bg,
                        borderColor: palette.borderStrong,
                        color: palette.text,
                      },
                    ]}
                    value={ownerHandle}
                    onChangeText={setOwnerHandle}
                    placeholder={
                      isMerchant
                        ? 'e.g., @shiko.owner'
                        : isFundi
                        ? 'e.g., @doubletouch.salon'
                        : isHost
                        ? 'e.g., @sunrisecourt.owner'
                        : 'e.g., @roysambu.skysuites'
                    }
                    placeholderTextColor={palette.textMuted}
                    autoCapitalize="none"
                  />

                  <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
                    {isHost
                      ? 'Owner & Property Verification Photos'
                      : isAirbnb
                      ? 'Host & Listing Verification Photos'
                      : 'Business Verification Photos'}
                  </Text>

                  {(isHost || isAirbnb) && (
                    <View style={{ flexDirection: 'row', gap: 10, marginBottom: 10 }}>
                      <TouchableOpacity
                        activeOpacity={0.85}
                        onPress={() => {
                          fireTap();
                          setIdFrontCaptured(true);
                        }}
                        style={{
                          flex: 1,
                          borderWidth: 1,
                          borderStyle: idFrontCaptured ? 'solid' : 'dashed',
                          borderColor: idFrontCaptured ? palette.emerald : palette.borderStrong,
                          backgroundColor: idFrontCaptured ? palette.emeraldSoft : palette.bg,
                          borderRadius: Radii.md,
                          paddingVertical: 14,
                          paddingHorizontal: 8,
                          alignItems: 'center',
                          gap: 6,
                        }}
                      >
                        <Ionicons
                          name={idFrontCaptured ? 'checkmark-circle' : 'camera-outline'}
                          size={22}
                          color={idFrontCaptured ? palette.emerald : palette.accent}
                        />
                        <Text
                          style={{
                            fontSize: 11.5,
                            fontWeight: '800',
                            textAlign: 'center',
                            color: idFrontCaptured ? palette.emeraldText : palette.text,
                          }}
                        >
                          {idFrontCaptured ? 'ID Front Saved ✓' : 'Take ID Front'}
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        activeOpacity={0.85}
                        onPress={() => {
                          fireTap();
                          setIdBackCaptured(true);
                        }}
                        style={{
                          flex: 1,
                          borderWidth: 1,
                          borderStyle: idBackCaptured ? 'solid' : 'dashed',
                          borderColor: idBackCaptured ? palette.emerald : palette.borderStrong,
                          backgroundColor: idBackCaptured ? palette.emeraldSoft : palette.bg,
                          borderRadius: Radii.md,
                          paddingVertical: 14,
                          paddingHorizontal: 8,
                          alignItems: 'center',
                          gap: 6,
                        }}
                      >
                        <Ionicons
                          name={idBackCaptured ? 'checkmark-circle' : 'id-card-outline'}
                          size={22}
                          color={idBackCaptured ? palette.emerald : palette.accent}
                        />
                        <Text
                          style={{
                            fontSize: 11.5,
                            fontWeight: '800',
                            textAlign: 'center',
                            color: idBackCaptured ? palette.emeraldText : palette.text,
                          }}
                        >
                          {idBackCaptured ? 'ID Back Saved ✓' : 'Take ID Back'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  )}

                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    <TouchableOpacity
                      activeOpacity={0.85}
                      onPress={() => {
                        fireTap();
                        if (isHost || isAirbnb) setOwnershipDocCaptured(true);
                        else setPermitCaptured(true);
                      }}
                      style={{
                        flex: 1,
                        borderWidth: 1,
                        borderStyle: (isHost || isAirbnb ? ownershipDocCaptured : permitCaptured)
                          ? 'solid'
                          : 'dashed',
                        borderColor: (isHost || isAirbnb ? ownershipDocCaptured : permitCaptured)
                          ? palette.emerald
                          : palette.accent,
                        backgroundColor: (isHost || isAirbnb ? ownershipDocCaptured : permitCaptured)
                          ? palette.emeraldSoft
                          : palette.bg,
                        borderRadius: Radii.md,
                        paddingVertical: 14,
                        paddingHorizontal: 8,
                        alignItems: 'center',
                        gap: 6,
                      }}
                    >
                      <Ionicons
                        name={
                          (isHost || isAirbnb ? ownershipDocCaptured : permitCaptured)
                            ? 'checkmark-circle'
                            : 'document-text-outline'
                        }
                        size={22}
                        color={
                          (isHost || isAirbnb ? ownershipDocCaptured : permitCaptured)
                            ? palette.emerald
                            : palette.accent
                        }
                      />
                      <Text
                        style={{
                          fontSize: 11.5,
                          fontWeight: '800',
                          textAlign: 'center',
                          color: (isHost || isAirbnb ? ownershipDocCaptured : permitCaptured)
                            ? palette.emeraldText
                            : palette.text,
                        }}
                      >
                        {isHost
                          ? ownershipDocCaptured
                            ? 'Doc Saved ✓'
                            : 'Ownership Doc *'
                          : isAirbnb
                          ? ownershipDocCaptured
                            ? 'Proof Saved ✓'
                            : 'Listing Proof *'
                          : permitCaptured
                          ? 'Permit Saved ✓'
                          : 'Business Permit *'}
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      activeOpacity={0.85}
                      onPress={() => {
                        fireTap();
                        setShopPhotoCaptured(true);
                      }}
                      style={{
                        flex: 1,
                        borderWidth: 1,
                        borderStyle: shopPhotoCaptured ? 'solid' : 'dashed',
                        borderColor: shopPhotoCaptured ? palette.emerald : palette.borderStrong,
                        backgroundColor: shopPhotoCaptured ? palette.emeraldSoft : palette.bg,
                        borderRadius: Radii.md,
                        paddingVertical: 14,
                        paddingHorizontal: 8,
                        alignItems: 'center',
                        gap: 6,
                      }}
                    >
                      <Ionicons
                        name={
                          shopPhotoCaptured
                            ? 'checkmark-circle'
                            : isHost
                            ? 'business-outline'
                            : isAirbnb
                            ? 'bed-outline'
                            : 'storefront-outline'
                        }
                        size={22}
                        color={shopPhotoCaptured ? palette.emerald : palette.accent}
                      />
                      <Text
                        style={{
                          fontSize: 11.5,
                          fontWeight: '800',
                          textAlign: 'center',
                          color: shopPhotoCaptured ? palette.emeraldText : palette.text,
                        }}
                      >
                        {shopPhotoCaptured
                          ? isMerchant
                            ? 'Shop Saved ✓'
                            : isFundi
                            ? 'Photo Saved ✓'
                            : isHost
                            ? 'Building Saved ✓'
                            : 'Stay Saved ✓'
                          : isMerchant
                          ? 'Shop Front Photo'
                          : isFundi
                          ? 'Shop / Work Photo'
                          : isHost
                          ? 'Building Front Photo'
                          : 'Interior / Stay Photo'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                  <Text
                    style={{
                      fontSize: 11,
                      color: palette.textMuted,
                      marginTop: 8,
                      lineHeight: 16,
                    }}
                  >
                    {isMerchant
                      ? 'Business Permit photo is the main check for Verified Merchant status. (Demo capture)'
                      : isFundi
                      ? 'Business Permit photo is the main check for Verified Nexa Services status. (Demo capture)'
                      : isHost
                      ? 'Title Deed / Allotment / Rate Bill plus ID photos verify direct ownership—no typing raw ID numbers. (Demo capture)'
                      : 'Lease / Ownership / Permit proof plus ID photos verify direct hosting—no typing raw ID numbers. (Demo capture)'}
                  </Text>
                </View>
              ) : (
                <>
                  <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>{copy.l4}</Text>
                  {needsIdPhoto ? (
                    <View>
                      <View style={{ flexDirection: 'row', gap: 10 }}>
                        <TouchableOpacity
                          activeOpacity={0.85}
                          onPress={() => {
                            fireTap();
                            setIdFrontCaptured(true);
                          }}
                          style={{
                            flex: 1,
                            borderWidth: 1,
                            borderStyle: idFrontCaptured ? 'solid' : 'dashed',
                            borderColor: idFrontCaptured ? palette.emerald : palette.borderStrong,
                            backgroundColor: idFrontCaptured ? palette.emeraldSoft : palette.bg,
                            borderRadius: Radii.md,
                            paddingVertical: 14,
                            alignItems: 'center',
                            gap: 6,
                          }}
                        >
                          <Ionicons
                            name={idFrontCaptured ? 'checkmark-circle' : 'camera-outline'}
                            size={22}
                            color={idFrontCaptured ? palette.emerald : palette.accent}
                          />
                          <Text
                            style={{
                              fontSize: 12,
                              fontWeight: '800',
                              color: idFrontCaptured ? palette.emeraldText : palette.text,
                            }}
                          >
                            {idFrontCaptured ? 'ID Front Saved' : 'Take ID Front'}
                          </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          activeOpacity={0.85}
                          onPress={() => {
                            fireTap();
                            setIdBackCaptured(true);
                          }}
                          style={{
                            flex: 1,
                            borderWidth: 1,
                            borderStyle: idBackCaptured ? 'solid' : 'dashed',
                            borderColor: idBackCaptured ? palette.emerald : palette.borderStrong,
                            backgroundColor: idBackCaptured ? palette.emeraldSoft : palette.bg,
                            borderRadius: Radii.md,
                            paddingVertical: 14,
                            alignItems: 'center',
                            gap: 6,
                          }}
                        >
                          <Ionicons
                            name={idBackCaptured ? 'checkmark-circle' : 'id-card-outline'}
                            size={22}
                            color={idBackCaptured ? palette.emerald : palette.accent}
                          />
                          <Text
                            style={{
                              fontSize: 12,
                              fontWeight: '800',
                              color: idBackCaptured ? palette.emeraldText : palette.text,
                            }}
                          >
                            {idBackCaptured ? 'ID Back Saved' : 'Take ID Back'}
                          </Text>
                        </TouchableOpacity>
                      </View>
                      <Text
                        style={{
                          fontSize: 11,
                          color: palette.textMuted,
                          marginTop: 8,
                          lineHeight: 16,
                        }}
                      >
                        Clear photos let Nexa Hub verify identity visually—no typing raw ID numbers. (Demo capture)
                      </Text>
                    </View>
                  ) : (
                    <TextInput
                      style={[styles.input, { backgroundColor: palette.bg, borderColor: palette.borderStrong, color: palette.text, marginBottom: 0 }]}
                      value={roleDetails.idNumber}
                      onChangeText={(v) => setRoleDetails({ ...roleDetails, idNumber: v })}
                      placeholder={copy.p4}
                      placeholderTextColor={palette.textMuted}
                    />
                  )}
                </>
              )}
            </View>

            <TouchableOpacity
              style={[styles.primaryBtn, { backgroundColor: palette.primary, marginTop: Spacing.lg }]}
              onPress={() => {
                fireTap();
                setStage('area');
              }}
            >
              <Text style={[styles.primaryBtnText, { color: palette.primaryFg }]}>
                {isMerchant
                  ? 'Next: Delivery Reach'
                  : isFundi
                  ? 'Next: Service Coverage'
                  : isHost
                  ? 'Next: Letting & Terms'
                  : isAirbnb
                  ? 'Next: Stay Rules & Check-In'
                  : 'Next: Pick Your Areas'}
              </Text>
              <Ionicons name="arrow-forward" size={18} color={palette.primaryFg} />
            </TouchableOpacity>
          </ScrollView>
        </SafeAreaView>
      </LinearGradient>
    );
  }

  return (
    <LinearGradient
      colors={stepBg}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.flex}
    >
      <View
        pointerEvents="none"
        style={[
          styles.bgOrbTop,
          {
            backgroundColor: isDark
              ? 'rgba(16,185,129,0.16)'
              : 'rgba(5,150,105,0.16)',
          },
        ]}
      />
      <View
        pointerEvents="none"
        style={[
          styles.bgOrbBottom,
          {
            backgroundColor: isDark
              ? 'rgba(249,115,22,0.16)'
              : 'rgba(249,115,22,0.20)',
          },
        ]}
      />
      <SafeAreaView style={styles.flex}>
        <ScrollView contentContainerStyle={[styles.scrollPad, { flexGrow: 1 }]}>
          {renderStepChrome(3, 3, () => setStage('role_details'))}

          <Text style={[styles.stepChip, { color: palette.accent }]}>
            {role === 'merchant'
              ? 'STEP 3 OF 3 • DELIVERY REACH'
              : role === 'fundi_crew'
              ? 'STEP 3 OF 3 • SERVICE COVERAGE'
              : role === 'host'
              ? 'STEP 3 OF 3 • LETTING & TERMS'
              : role === 'airbnb_host'
              ? 'STEP 3 OF 3 • STAY RULES & CHECK-IN'
              : 'STEP 3 OF 3 • NAIROBI METROPOLITAN'}
          </Text>
          <Text style={[styles.lightTitle, { color: palette.text }]}>
            {role === 'merchant'
              ? 'Where can you deliver?'
              : role === 'fundi_crew'
              ? 'Where do you serve?'
              : role === 'host'
              ? 'How do you let & manage viewings?'
              : role === 'airbnb_host'
              ? 'How do guests check in?'
              : 'Where are you looking?'}
          </Text>
          <Text style={[styles.lightSub, { color: palette.textSecondary }]}>
            {role === 'merchant'
              ? 'Set how far orders travel and how buyers receive them. You can update this anytime.'
              : role === 'fundi_crew'
              ? 'Set how far you travel and how clients book you—at your shop, mobile, or both.'
              : role === 'host'
              ? 'Set viewing rules, deposit terms, and building highlights upfront so Seekers know before they visit.'
              : role === 'airbnb_host'
              ? 'Set check-in style, booking rates, and house rules upfront for smooth direct stays.'
              : 'We surface homes, landmarks, and local shops closest to you. Your exact location stays private.'}
          </Text>

          {(role === 'merchant' || role === 'fundi_crew') && (
            <View
              style={[
                styles.card,
                {
                  backgroundColor: isDark
                    ? 'rgba(21,30,50,0.92)'
                    : 'rgba(255,255,255,0.96)',
                  borderColor: isDark ? '#2C3B59' : 'rgba(230,225,214,0.9)',
                  marginBottom: Spacing.lg,
                  padding: Spacing.lg,
                },
              ]}
            >
              <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
                {role === 'merchant' ? 'Delivery Scope' : 'Service Reach'}
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: Spacing.md }}>
                {(
                  [
                    { key: 'nairobi', label: 'Nairobi Only' },
                    { key: 'metro', label: 'Nairobi Metropolitan' },
                    { key: 'kenya', label: 'Kenya-Wide' },
                  ] as const
                ).map((opt) => {
                  const active = deliveryScope === opt.key;
                  return (
                    <TouchableOpacity
                      key={opt.key}
                      onPress={() => {
                        fireTap();
                        setDeliveryScope(opt.key);
                      }}
                      style={[
                        styles.areaChip,
                        {
                          backgroundColor: active ? palette.accent : palette.bg,
                          borderColor: active ? palette.accent : palette.borderStrong,
                          paddingVertical: 8,
                        },
                      ]}
                    >
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: '800',
                          color: active ? '#FFFFFF' : palette.textSecondary,
                        }}
                      >
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
                {role === 'merchant' ? 'Delivery & Handover Options' : 'How You Serve Clients'}
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: Spacing.md }}>
                {(role === 'merchant'
                  ? [
                      'Same-Day Rider',
                      'Pick-Up at Shop',
                      'Courier (G4S / Fargo)',
                      'Matatu Parcel',
                    ]
                  : [
                      'At My Shop',
                      'Mobile / Home Visit',
                      'Online / Remote',
                      'Emergency Call-Out',
                    ]
                ).map((mode) => {
                  const list = role === 'merchant' ? deliveryModes : serviceModes;
                  const active = list.includes(mode);
                  return (
                    <TouchableOpacity
                      key={mode}
                      onPress={() => {
                        fireTap();
                        if (role === 'merchant') {
                          setDeliveryModes((prev) =>
                            prev.includes(mode)
                              ? prev.filter((m) => m !== mode)
                              : [...prev, mode]
                          );
                        } else {
                          setServiceModes((prev) =>
                            prev.includes(mode)
                              ? prev.filter((m) => m !== mode)
                              : [...prev, mode]
                          );
                        }
                      }}
                      style={[
                        styles.areaChip,
                        {
                          backgroundColor: active ? palette.emeraldSoft : palette.bg,
                          borderColor: active ? palette.emerald : palette.borderStrong,
                          paddingVertical: 8,
                        },
                      ]}
                    >
                      <Ionicons
                        name={active ? 'checkmark-circle' : 'ellipse-outline'}
                        size={14}
                        color={active ? palette.emerald : palette.textMuted}
                      />
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: '700',
                          color: active ? palette.emeraldText : palette.textSecondary,
                        }}
                      >
                        {mode}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
                {role === 'merchant' ? 'Free Delivery Offer (optional)' : 'Pricing Style'}
              </Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {(role === 'merchant'
                  ? ([
                      { key: 'always', label: 'Always Free' },
                      { key: '3000+', label: 'Orders 3k+' },
                      { key: 'flat', label: 'Flat Fee' },
                    ] as const)
                  : ([
                      { key: 'fixed', label: 'Fixed Menu' },
                      { key: 'quote', label: 'Custom Quote' },
                      { key: 'hourly', label: 'Hourly Rate' },
                    ] as const)
                ).map((rule) => {
                  const active =
                    role === 'merchant'
                      ? freeDeliveryRule === rule.key
                      : servicePricingRule === rule.key;
                  return (
                    <TouchableOpacity
                      key={rule.key}
                      onPress={() => {
                        fireTap();
                        if (role === 'merchant') {
                          setFreeDeliveryRule(rule.key as 'always' | '3000+' | 'flat');
                        } else {
                          setServicePricingRule(rule.key as 'fixed' | 'quote' | 'hourly');
                        }
                      }}
                      style={{
                        flex: 1,
                        paddingVertical: 9,
                        borderRadius: Radii.md,
                        borderWidth: 1,
                        alignItems: 'center',
                        backgroundColor: active ? palette.primary : palette.bg,
                        borderColor: active ? palette.primary : palette.borderStrong,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 11.5,
                          fontWeight: '800',
                          color: active ? palette.primaryFg : palette.textSecondary,
                        }}
                      >
                        {rule.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          )}

          {role === 'host' && (
            <View
              style={[
                styles.card,
                {
                  backgroundColor: isDark
                    ? 'rgba(21,30,50,0.92)'
                    : 'rgba(255,255,255,0.96)',
                  borderColor: isDark ? '#2C3B59' : 'rgba(230,225,214,0.9)',
                  marginBottom: Spacing.lg,
                  padding: Spacing.lg,
                },
              ]}
            >
              <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
                How Do You Manage Viewings?
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: Spacing.md }}>
                {(
                  [
                    { key: 'direct', label: 'Direct with Me' },
                    { key: 'caretaker', label: 'Caretaker On-Site' },
                    { key: 'scouts', label: 'Verified Scouts' },
                  ] as const
                ).map((opt) => {
                  const active = hostViewingMode === opt.key;
                  return (
                    <TouchableOpacity
                      key={opt.key}
                      onPress={() => {
                        fireTap();
                        setHostViewingMode(opt.key);
                      }}
                      style={[
                        styles.areaChip,
                        {
                          backgroundColor: active ? palette.accent : palette.bg,
                          borderColor: active ? palette.accent : palette.borderStrong,
                          paddingVertical: 8,
                        },
                      ]}
                    >
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: '800',
                          color: active ? '#FFFFFF' : palette.textSecondary,
                        }}
                      >
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
                Deposit & Payment Terms
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: Spacing.md }}>
                {[
                  '1 Month Deposit',
                  '2 Months Deposit',
                  'M-Pesa Paybill / Till',
                  'Trusted Fund Escrow',
                ].map((term) => {
                  const active = hostDepositTerms.includes(term);
                  return (
                    <TouchableOpacity
                      key={term}
                      onPress={() => {
                        fireTap();
                        setHostDepositTerms((prev) =>
                          prev.includes(term)
                            ? prev.filter((t) => t !== term)
                            : [...prev, term]
                        );
                      }}
                      style={[
                        styles.areaChip,
                        {
                          backgroundColor: active ? palette.emeraldSoft : palette.bg,
                          borderColor: active ? palette.emerald : palette.borderStrong,
                          paddingVertical: 8,
                        },
                      ]}
                    >
                      <Ionicons
                        name={active ? 'checkmark-circle' : 'ellipse-outline'}
                        size={14}
                        color={active ? palette.emerald : palette.textMuted}
                      />
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: '700',
                          color: active ? palette.emeraldText : palette.textSecondary,
                        }}
                      >
                        {term}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
                Property Highlights
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: Spacing.md }}>
                {[
                  '24/7 Water',
                  'Prepaid Tokens',
                  'Parking Available',
                  'Wi-Fi Ready',
                  'Pets Allowed',
                  'Family-Friendly',
                ].map((item) => {
                  const active = hostAmenities.includes(item);
                  return (
                    <TouchableOpacity
                      key={item}
                      onPress={() => {
                        fireTap();
                        setHostAmenities((prev) =>
                          prev.includes(item)
                            ? prev.filter((a) => a !== item)
                            : [...prev, item]
                        );
                      }}
                      style={[
                        styles.areaChip,
                        {
                          backgroundColor: active ? palette.primary : palette.bg,
                          borderColor: active ? palette.primary : palette.borderStrong,
                          paddingVertical: 7,
                          paddingHorizontal: 11,
                        },
                      ]}
                    >
                      <Text
                        style={{
                          fontSize: 11.5,
                          fontWeight: '700',
                          color: active ? palette.primaryFg : palette.textSecondary,
                        }}
                      >
                        {item}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
                Vacancy Status
              </Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {(
                  [
                    { key: 'now', label: 'Vacancies Now' },
                    { key: 'soon', label: 'Coming Soon' },
                    { key: 'waitlist', label: 'Waitlist Only' },
                  ] as const
                ).map((st) => {
                  const active = hostVacancy === st.key;
                  return (
                    <TouchableOpacity
                      key={st.key}
                      onPress={() => {
                        fireTap();
                        setHostVacancy(st.key);
                      }}
                      style={{
                        flex: 1,
                        paddingVertical: 9,
                        borderRadius: Radii.md,
                        borderWidth: 1,
                        alignItems: 'center',
                        backgroundColor: active ? palette.primary : palette.bg,
                        borderColor: active ? palette.primary : palette.borderStrong,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 11.5,
                          fontWeight: '800',
                          color: active ? palette.primaryFg : palette.textSecondary,
                        }}
                      >
                        {st.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          )}

          {role === 'airbnb_host' && (
            <View
              style={[
                styles.card,
                {
                  backgroundColor: isDark
                    ? 'rgba(21,30,50,0.92)'
                    : 'rgba(255,255,255,0.96)',
                  borderColor: isDark ? '#2C3B59' : 'rgba(230,225,214,0.9)',
                  marginBottom: Spacing.lg,
                  padding: Spacing.lg,
                },
              ]}
            >
              <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
                Check-In Style
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: Spacing.md }}>
                {(
                  [
                    { key: 'lockbox', label: 'Self Check-In Lockbox' },
                    { key: 'host', label: 'Meet Host' },
                    { key: 'reception', label: '24/7 Reception' },
                  ] as const
                ).map((opt) => {
                  const active = airbnbCheckIn === opt.key;
                  return (
                    <TouchableOpacity
                      key={opt.key}
                      onPress={() => {
                        fireTap();
                        setAirbnbCheckIn(opt.key);
                      }}
                      style={[
                        styles.areaChip,
                        {
                          backgroundColor: active ? palette.accent : palette.bg,
                          borderColor: active ? palette.accent : palette.borderStrong,
                          paddingVertical: 8,
                        },
                      ]}
                    >
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: '800',
                          color: active ? '#FFFFFF' : palette.textSecondary,
                        }}
                      >
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
                Booking & Rate Options
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: Spacing.md }}>
                {[
                  'Nightly Rate',
                  'Weekly Discount',
                  'Monthly Stay',
                  'Instant Book',
                ].map((opt) => {
                  const active = airbnbBookingOpts.includes(opt);
                  return (
                    <TouchableOpacity
                      key={opt}
                      onPress={() => {
                        fireTap();
                        setAirbnbBookingOpts((prev) =>
                          prev.includes(opt)
                            ? prev.filter((t) => t !== opt)
                            : [...prev, opt]
                        );
                      }}
                      style={[
                        styles.areaChip,
                        {
                          backgroundColor: active ? palette.emeraldSoft : palette.bg,
                          borderColor: active ? palette.emerald : palette.borderStrong,
                          paddingVertical: 8,
                        },
                      ]}
                    >
                      <Ionicons
                        name={active ? 'checkmark-circle' : 'ellipse-outline'}
                        size={14}
                        color={active ? palette.emerald : palette.textMuted}
                      />
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: '700',
                          color: active ? palette.emeraldText : palette.textSecondary,
                        }}
                      >
                        {opt}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
                House Rules
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: Spacing.md }}>
                {[
                  'No Smoking',
                  'No Parties',
                  'Pets Allowed',
                  'Family-Friendly',
                  'CCTV Outside',
                  'Quiet Hours 10PM',
                ].map((rule) => {
                  const active = airbnbRules.includes(rule);
                  return (
                    <TouchableOpacity
                      key={rule}
                      onPress={() => {
                        fireTap();
                        setAirbnbRules((prev) =>
                          prev.includes(rule)
                            ? prev.filter((r) => r !== rule)
                            : [...prev, rule]
                        );
                      }}
                      style={[
                        styles.areaChip,
                        {
                          backgroundColor: active ? palette.primary : palette.bg,
                          borderColor: active ? palette.primary : palette.borderStrong,
                          paddingVertical: 7,
                          paddingHorizontal: 11,
                        },
                      ]}
                    >
                      <Text
                        style={{
                          fontSize: 11.5,
                          fontWeight: '700',
                          color: active ? palette.primaryFg : palette.textSecondary,
                        }}
                      >
                        {rule}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
                Cancellation Policy
              </Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {(
                  [
                    { key: 'flexible', label: 'Flexible' },
                    { key: 'moderate', label: 'Moderate' },
                    { key: 'strict', label: 'Strict' },
                  ] as const
                ).map((pol) => {
                  const active = airbnbCancelPolicy === pol.key;
                  return (
                    <TouchableOpacity
                      key={pol.key}
                      onPress={() => {
                        fireTap();
                        setAirbnbCancelPolicy(pol.key);
                      }}
                      style={{
                        flex: 1,
                        paddingVertical: 9,
                        borderRadius: Radii.md,
                        borderWidth: 1,
                        alignItems: 'center',
                        backgroundColor: active ? palette.primary : palette.bg,
                        borderColor: active ? palette.primary : palette.borderStrong,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 11.5,
                          fontWeight: '800',
                          color: active ? palette.primaryFg : palette.textSecondary,
                        }}
                      >
                        {pol.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          )}

          {role !== 'merchant' && role !== 'fundi_crew' && role !== 'host' && role !== 'airbnb_host' && (
            <>
              <TouchableOpacity
                activeOpacity={0.85}
                style={[
                  styles.gpsBtn,
                  {
                    backgroundColor: isDark ? '#063729' : '#ECFDF5',
                    borderColor: palette.emerald + '66',
                    shadowColor: palette.emerald,
                    shadowOpacity: 0.12,
                    shadowRadius: 10,
                    shadowOffset: { width: 0, height: 4 },
                    elevation: 3,
                  },
                ]}
                onPress={() => {
                  fireTap();
                  if (!preferredAreas.includes('Githurai 44')) togglePreferredArea('Githurai 44');
                }}
              >
                <Ionicons name="locate" size={22} color={palette.emerald} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.gpsBtnTitle, { color: palette.emeraldText }]}>
                    Use My Current Location
                  </Text>
                  <Text style={[styles.gpsBtnSub, { color: palette.emeraldText }]}>
                    Enables “Near My Location” landmark filters
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={palette.emerald} />
              </TouchableOpacity>

              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  borderWidth: 1,
                  borderRadius: Radii.md,
                  backgroundColor: isDark ? 'rgba(21,30,50,0.9)' : '#FFFFFF',
                  borderColor: palette.borderStrong,
                  paddingHorizontal: Spacing.md,
                  marginTop: Spacing.lg,
                }}
              >
                <Ionicons name="search" size={16} color={palette.textMuted} style={{ marginRight: 8 }} />
                <TextInput
                  style={{ flex: 1, paddingVertical: 11, fontSize: 14, color: palette.text }}
                  value={areaQuery}
                  onChangeText={setAreaQuery}
                  placeholder="Search town or estate (e.g., Thika, Juja, Kahawa, Mwiki...)"
                  placeholderTextColor={palette.textMuted}
                />
                {areaQuery.length > 0 && (
                  <TouchableOpacity onPress={() => setAreaQuery('')}>
                    <Ionicons name="close-circle" size={18} color={palette.textMuted} />
                  </TouchableOpacity>
                )}
              </View>

              <Text
                style={[
                  styles.fieldLabel,
                  { color: palette.textSecondary, marginTop: Spacing.md },
                ]}
              >
                Nairobi & Metropolitan areas ({preferredAreas.length} selected)
              </Text>
              <View style={styles.areaGrid}>
                {NAIROBI_AREAS.filter((area) =>
                  area.toLowerCase().includes(areaQuery.trim().toLowerCase())
                ).map((area) => {
                  const active = preferredAreas.includes(area);
                  return (
                    <TouchableOpacity
                      key={area}
                      activeOpacity={0.8}
                      style={[
                        styles.areaChip,
                        {
                          backgroundColor: active
                            ? palette.primary
                            : isDark
                            ? 'rgba(21,30,50,0.88)'
                            : 'rgba(255,255,255,0.9)',
                          borderColor: active ? palette.primary : palette.borderStrong,
                        },
                      ]}
                      onPress={() => {
                        fireTap();
                        togglePreferredArea(area);
                      }}
                    >
                      <Ionicons
                        name={active ? 'location' : 'location-outline'}
                        size={15}
                        color={active ? palette.accent : palette.textSecondary}
                      />
                      <Text
                        style={[
                          styles.areaChipText,
                          { color: active ? palette.primaryFg : palette.textSecondary },
                        ]}
                      >
                        {area}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </>
          )}

          <TouchableOpacity
            style={[
              styles.primaryBtn,
              {
                backgroundColor: palette.accent,
                marginTop: Spacing.xxl,
                shadowColor: palette.accent,
                shadowOpacity: 0.28,
                shadowRadius: 12,
                shadowOffset: { width: 0, height: 6 },
                elevation: 5,
              },
            ]}
            onPress={() => {
              fireTap();
              setStage('ready');
            }}
          >
            <Text style={[styles.primaryBtnText, { color: '#FFFFFF' }]}>
              Enter Nexa Hub
            </Text>
            <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
          </TouchableOpacity>
        </ScrollView>
      </SafeAreaView>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  bgOrbTop: {
    position: 'absolute',
    width: 280,
    height: 280,
    borderRadius: 140,
    top: -90,
    right: -70,
  },
  bgOrbBottom: {
    position: 'absolute',
    width: 240,
    height: 240,
    borderRadius: 120,
    bottom: -70,
    left: -80,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.md,
  },
  skipPill: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: Radii.pill },
  skipText: { fontSize: 13, fontWeight: '800' },
  slideBody: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: Spacing.xl,
  },
  copyBlock: { paddingHorizontal: 4 },
  eyebrow: {
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1.4,
    marginBottom: Spacing.sm,
  },
  heroTitle: {
    fontSize: 30,
    fontWeight: '900',
    lineHeight: 36,
    marginBottom: Spacing.md,
  },
  heroDesc: { fontSize: 15, lineHeight: 23 },
  footer: {
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.xl,
    gap: Spacing.lg,
  },
  footerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  slideCount: { fontSize: 12, fontWeight: '800' },
  btnRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  backIconBtn: {
    width: 52,
    height: 52,
    borderRadius: Radii.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dots: { flexDirection: 'row', gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 15,
    borderRadius: Radii.pill,
  },
  primaryBtnText: { fontSize: 15, fontWeight: '800' },
  scrollPad: { padding: Spacing.xl, paddingBottom: 40 },
  authHeader: { marginBottom: Spacing.lg },
  stepChip: {
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1.1,
    marginBottom: Spacing.xs,
  },
  lightTitle: { fontSize: 26, fontWeight: '900', marginBottom: Spacing.xs },
  lightSub: { fontSize: 14, lineHeight: 20, marginBottom: Spacing.lg },
  card: {
    borderRadius: Radii.xl,
    padding: Spacing.lg,
    borderWidth: 1,
  },
  fieldLabel: { fontSize: 12, fontWeight: '700', marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 12,
    fontSize: 15,
    marginBottom: Spacing.md,
  },
  phoneRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  prefixBox: {
    borderWidth: 1,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 12,
  },
  prefixText: { fontSize: 15, fontWeight: '800' },
  orRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: Spacing.lg,
    gap: 10,
  },
  orLine: { flex: 1, height: 1 },
  orText: { fontSize: 11, fontWeight: '700' },
  googleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    paddingVertical: 13,
    borderRadius: Radii.pill,
  },
  googleBtnText: { fontSize: 15, fontWeight: '700' },
  guestBtn: { alignItems: 'center', marginTop: Spacing.lg, padding: 8 },
  guestText: { fontSize: 14, fontWeight: '700' },
  termsNote: { fontSize: 12, textAlign: 'center', marginTop: Spacing.md },
  roleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: Radii.lg,
    padding: Spacing.md,
    borderWidth: 1.5,
    marginBottom: Spacing.sm + 2,
  },
  roleIconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roleTitle: { fontSize: 15, fontWeight: '800' },
  roleDesc: { fontSize: 12, marginTop: 2 },
  gpsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    padding: Spacing.md,
    borderRadius: Radii.lg,
  },
  gpsBtnTitle: { fontSize: 15, fontWeight: '800' },
  gpsBtnSub: { fontSize: 12, marginTop: 2 },
  areaGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  areaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  areaChipText: { fontSize: 13, fontWeight: '700' },
});
