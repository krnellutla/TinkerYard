import React, { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { requestEmailOtp, verifyEmailOtp } from "@/api/auth";
import { useApp } from "@/state/AppContext";
import { haptics } from "@/utils/haptics";

export default function SignInScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { apiBaseUrl, setApiBaseUrl, enterDemoMode, enterLiveMode, theme } = useApp();
  const { colors, typography, radii } = theme;

  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [step, setStep] = useState<"email" | "otp">("email");
  const [serverDraft, setServerDraft] = useState(apiBaseUrl);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleRequestOtp = async () => {
    setError(null);
    if (!email.trim().includes("@")) {
      haptics.warning();
      setError("Enter a valid email address.");
      return;
    }
    setBusy(true);
    try {
      const target = serverDraft.trim() || "https://tinkeryard.dev";
      setApiBaseUrl(target);
      await requestEmailOtp(target, email);
      haptics.success();
      setStep("otp");
    } catch (e) {
      haptics.error();
      setError(e instanceof Error ? e.message : "Could not send verification code.");
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async () => {
    setError(null);
    if (otp.trim().length < 6) {
      haptics.warning();
      setError("Enter the 6-digit code from your email.");
      return;
    }
    setBusy(true);
    try {
      const target = serverDraft.trim() || "https://tinkeryard.dev";
      const session = await verifyEmailOtp(target, email, otp);
      await enterLiveMode(session.email);
      haptics.success();
      router.replace("/(tabs)");
    } catch (e) {
      haptics.error();
      setError(e instanceof Error ? e.message : "Verification failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleOpenDemo = async () => {
    setBusy(true);
    try {
      await enterDemoMode();
      haptics.success();
      router.replace("/(tabs)");
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={[styles.container, { backgroundColor: colors.paper }]}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          flexGrow: 1,
          paddingTop: insets.top + 16,
          paddingBottom: Math.max(24, insets.bottom),
          paddingHorizontal: 20,
          justifyContent: "space-between",
        }}
      >
        <View>
          <View style={styles.topRow}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <View style={[styles.logoBox, { backgroundColor: colors.heroSurface, borderRadius: radii.lg }]}>
                <Text style={{ fontSize: 20 }}>🤝</Text>
              </View>
              <View>
                <Text style={[typography.h1, { color: colors.ink }]}>TallyBack</Text>
                <Text style={[typography.caption, { color: colors.muted }]}>
                  Split bills &amp; trips fairly with friends.
                </Text>
              </View>
            </View>

            <Pressable onPress={() => router.back()} style={styles.closeBtn} accessibilityLabel="Close sign in">
              <Ionicons name="close" size={22} color={colors.ink} />
            </Pressable>
          </View>

          <View
            style={[
              styles.card,
              { backgroundColor: colors.card, borderColor: colors.line, borderRadius: radii.xl },
            ]}
          >
            {step === "email" ? (
              <>
                <Text style={[typography.h2, { color: colors.ink }]}>Sign in with Email OTP</Text>
                <Text style={[typography.caption, { color: colors.muted }]}>
                  Invite-only TinkerYard account · 30-day session stored in Keychain / Keystore.
                </Text>

                <TextInput
                  value={email}
                  onChangeText={setEmail}
                  placeholder="you@tinkeryard.dev"
                  placeholderTextColor={colors.muted}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoComplete="email"
                  style={[
                    styles.input,
                    typography.body,
                    { color: colors.ink, backgroundColor: colors.paper, borderColor: colors.line, borderRadius: radii.md },
                  ]}
                />

                <Text style={[typography.micro, { color: colors.muted }]}>SERVER ORIGIN</Text>
                <TextInput
                  value={serverDraft}
                  onChangeText={setServerDraft}
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="url"
                  style={[
                    styles.input,
                    typography.monoSm,
                    { color: colors.ink, backgroundColor: colors.paper, borderColor: colors.line, borderRadius: radii.md },
                  ]}
                />

                {error ? <Text style={[typography.captionMedium, { color: colors.bad }]}>{error}</Text> : null}

                <Pressable
                  onPress={handleRequestOtp}
                  disabled={busy}
                  style={[styles.primaryBtn, { backgroundColor: colors.ink, borderRadius: radii.md, opacity: busy ? 0.6 : 1 }]}
                >
                  <Text style={[typography.subhead, { color: colors.inkInverse }]}>
                    {busy ? "Sending code…" : "Send 6-digit email code"}
                  </Text>
                </Pressable>
              </>
            ) : (
              <>
                <Pressable onPress={() => setStep("email")}>
                  <Text style={[typography.captionMedium, { color: colors.muted }]}>← Change email</Text>
                </Pressable>
                <Text style={[typography.h2, { color: colors.ink }]}>Enter 6-digit code</Text>
                <Text style={[typography.caption, { color: colors.muted }]}>
                  Sent to <Text style={{ color: colors.ink, fontWeight: "600" }}>{email}</Text>
                </Text>
                <TextInput
                  value={otp}
                  onChangeText={setOtp}
                  placeholder="482910"
                  placeholderTextColor={colors.muted}
                  keyboardType="number-pad"
                  maxLength={6}
                  textContentType="oneTimeCode"
                  autoComplete="sms-otp"
                  style={[
                    styles.input,
                    typography.h1,
                    {
                      color: colors.ink,
                      backgroundColor: colors.paper,
                      borderColor: colors.line,
                      borderRadius: radii.md,
                      textAlign: "center",
                      letterSpacing: 6,
                    },
                  ]}
                />
                {error ? <Text style={[typography.captionMedium, { color: colors.bad }]}>{error}</Text> : null}
                <Pressable
                  onPress={handleVerifyOtp}
                  disabled={busy}
                  style={[styles.primaryBtn, { backgroundColor: colors.ink, borderRadius: radii.md, opacity: busy ? 0.6 : 1 }]}
                >
                  <Text style={[typography.subhead, { color: colors.inkInverse }]}>
                    {busy ? "Verifying…" : "Verify & Continue"}
                  </Text>
                </Pressable>
              </>
            )}
          </View>

          {/* 1-Tap Offline Demo Card */}
          <View
            style={[
              styles.demoCard,
              { backgroundColor: colors.card, borderColor: colors.line, borderRadius: radii.xl },
            ]}
          >
            <Text style={[typography.micro, { color: colors.muted }]}>INSTANT PREVIEW · NO ACCOUNT NEEDED</Text>
            <Pressable
              onPress={handleOpenDemo}
              disabled={busy}
              style={[
                styles.demoBtn,
                { backgroundColor: colors.goodSoft, borderColor: colors.good, borderRadius: radii.md },
              ]}
            >
              <Ionicons name="sparkles" size={18} color={colors.good} />
              <Text style={[typography.subhead, { color: colors.good }]}>
                Open 5-Friend Bangkok Demo (Offline)
              </Text>
            </Pressable>
          </View>
        </View>

        <Text style={[typography.caption, { color: colors.muted, textAlign: "center", marginTop: 20 }]}>
          TallyBack Mobile · rpID: tinkeryard.dev
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  topRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 24 },
  logoBox: { width: 46, height: 46, alignItems: "center", justifyContent: "center" },
  closeBtn: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  card: { borderWidth: 1, padding: 18, gap: 12 },
  input: { borderWidth: 1, minHeight: 48, paddingHorizontal: 14, fontSize: 16 },
  primaryBtn: { minHeight: 50, alignItems: "center", justifyContent: "center" },
  demoCard: { borderWidth: 1, borderStyle: "dashed", padding: 16, gap: 10, marginTop: 18 },
  demoBtn: {
    minHeight: 48,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
});
