import React, { useState } from "react";
import { Alert, Linking, Modal, Pressable, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { BetaFeedbackModal } from "@/components/BetaFeedbackModal";
import { useApp, type ThemePreference } from "@/state/AppContext";
import { getAppVersionInfo } from "@/utils/diagnostics";
import { haptics } from "@/utils/haptics";

export function AccountSheet() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const {
    accountSheetOpen,
    setAccountSheetOpen,
    mode,
    userEmail,
    billScanEnabled,
    setBillScanEnabled,
    themePreference,
    setThemePreference,
    loadOrResetDemo,
    signOut,
    theme,
  } = useApp();
  const { colors, typography, radii } = theme;
  const [feedbackOpen, setFeedbackOpen] = useState(false);

  const initials = mode === "live" && userEmail ? userEmail[0].toUpperCase() : null;
  const versionInfo = getAppVersionInfo();

  const close = () => setAccountSheetOpen(false);

  return (
    <>
      <Modal visible={accountSheetOpen} animationType="slide" transparent onRequestClose={close}>
        <Pressable style={[styles.backdrop, { backgroundColor: colors.scrim }]} onPress={close}>
          <Pressable
            style={[
              styles.sheet,
              {
                backgroundColor: colors.card,
                borderColor: colors.line,
                borderTopLeftRadius: radii.sheet,
                borderTopRightRadius: radii.sheet,
                paddingBottom: Math.max(20, insets.bottom),
              },
            ]}
            onPress={(e) => e.stopPropagation()}
          >
            <View style={[styles.handle, { backgroundColor: colors.line }]} />

            <View style={styles.header}>
              <Text style={[typography.h2, { color: colors.ink }]}>Account &amp; Settings</Text>
              <Pressable onPress={close} hitSlop={8} style={styles.closeBtn} accessibilityLabel="Close account sheet">
                <Ionicons name="close" size={22} color={colors.ink} />
              </Pressable>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 14, paddingBottom: 8 }}>
              {/* Identity Card */}
              <View
                style={[
                  styles.identityCard,
                  { backgroundColor: colors.paper, borderColor: colors.line, borderRadius: radii.lg },
                ]}
              >
                <View style={[styles.avatar, { backgroundColor: colors.heroSurface }]}>
                  {initials ? (
                    <Text style={[typography.cardTitle, { color: colors.heroInk }]}>{initials}</Text>
                  ) : (
                    <Ionicons name="person-outline" size={20} color={colors.heroInk} />
                  )}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[typography.bodyMedium, { color: colors.ink, fontWeight: "700" }]} numberOfLines={1}>
                    {mode === "live" && userEmail ? userEmail : "Offline Demo Mode"}
                  </Text>
                  <Text
                    style={[
                      typography.caption,
                      { color: mode === "demo" ? colors.warn : colors.good, fontWeight: "600" },
                    ]}
                  >
                    {mode === "demo" ? "Local Preview · Not synced to cloud" : "Live Sync · Signed in"}
                  </Text>
                </View>
              </View>

              {/* Appearance */}
              <View style={{ gap: 6 }}>
                <Text style={[typography.micro, { color: colors.muted }]}>APPEARANCE</Text>
                <View
                  style={[
                    styles.segmentTrack,
                    { backgroundColor: colors.paper, borderColor: colors.line, borderRadius: radii.md },
                  ]}
                >
                  {(
                    [
                      { k: "system", label: "System" },
                      { k: "light", label: "Warm Paper" },
                      { k: "dark", label: "Dark Ink" },
                    ] as { k: ThemePreference; label: string }[]
                  ).map((item) => {
                    const active = themePreference === item.k;
                    return (
                      <Pressable
                        key={item.k}
                        onPress={() => {
                          haptics.selection();
                          setThemePreference(item.k);
                        }}
                        style={[
                          styles.segmentBtn,
                          {
                            backgroundColor: active ? colors.ink : "transparent",
                            borderRadius: radii.sm,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            typography.captionMedium,
                            { color: active ? colors.inkInverse : colors.muted },
                          ]}
                        >
                          {item.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {/* ENABLE_BILL_SCAN Dev-Only Switch */}
              {__DEV__ ? (
                <View
                  style={[
                    styles.settingRow,
                    { backgroundColor: colors.paper, borderColor: colors.line, borderRadius: radii.lg },
                  ]}
                >
                  <View style={{ flex: 1, paddingRight: 12 }}>
                    <Text style={[typography.bodyMedium, { color: colors.ink, fontWeight: "600" }]}>
                      Bills + Split Mode (ENABLE_BILL_SCAN)
                    </Text>
                    <Text style={[typography.caption, { color: colors.muted, marginTop: 2 }]}>
                      {billScanEnabled
                        ? "Active: compact icon-only 2-tab bar + Camera FAB."
                        : "Off: 3-tab Split-First bar (Groups · Friends · Activity)."}
                    </Text>
                  </View>
                  <Switch
                    value={billScanEnabled}
                    onValueChange={(v) => {
                      haptics.selection();
                      setBillScanEnabled(v);
                    }}
                    trackColor={{ false: colors.line, true: colors.good }}
                  />
                </View>
              ) : null}

              {/* Demo Action */}
              <View style={{ gap: 6 }}>
                <Pressable
                  onPress={async () => {
                    try {
                      haptics.success();
                      const gid = await loadOrResetDemo();
                      close();
                      router.push(`/group/${gid}`);
                    } catch (err) {
                      haptics.error();
                      Alert.alert("Could not load demo", err instanceof Error ? err.message : "Please try again.");
                    }
                  }}
                  style={[
                    styles.actionBtn,
                    { backgroundColor: colors.goodSoft, borderColor: colors.good, borderRadius: radii.md },
                  ]}
                >
                  <Ionicons name="sparkles" size={18} color={colors.good} />
                  <Text style={[typography.subhead, { color: colors.good }]}>
                    {mode === "live" ? "Load 5-Friend Bangkok Demo" : "Reset 5-Friend Bangkok Demo"}
                  </Text>
                </Pressable>
                <Text style={[typography.caption, { color: colors.muted, textAlign: "center" }]}>
                  Demo data auto-removes after 14 days.
                </Text>
              </View>

              <Pressable
                onPress={() => {
                  haptics.light();
                  close();
                  router.push("/sign-in");
                }}
                style={[
                  styles.actionBtn,
                  { backgroundColor: colors.paper, borderColor: colors.line, borderRadius: radii.md },
                ]}
              >
                <Ionicons name="key-outline" size={18} color={colors.ink} />
                <Text style={[typography.subhead, { color: colors.ink }]}>
                  {mode === "demo" ? "Sign in to Live Server (Email OTP)" : "Switch Account"}
                </Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  haptics.light();
                  close();
                  setFeedbackOpen(true);
                }}
                style={[
                  styles.actionBtn,
                  { backgroundColor: colors.paper, borderColor: colors.line, borderRadius: radii.md },
                ]}
              >
                <Ionicons name="chatbox-ellipses-outline" size={18} color={colors.ink} />
                <Text style={[typography.subhead, { color: colors.ink }]}>Send Beta Feedback / Report Bug</Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  haptics.light();
                  Linking.openURL("https://www.tinkeryard.dev/privacy").catch(() => undefined);
                }}
                style={[
                  styles.actionBtn,
                  { backgroundColor: colors.paper, borderColor: colors.line, borderRadius: radii.md },
                ]}
              >
                <Ionicons name="shield-checkmark-outline" size={18} color={colors.ink} />
                <Text style={[typography.subhead, { color: colors.ink }]}>Privacy Policy &amp; Data Deletion</Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  haptics.light();
                  Linking.openURL("https://www.tinkeryard.dev/terms").catch(() => undefined);
                }}
                style={[
                  styles.actionBtn,
                  { backgroundColor: colors.paper, borderColor: colors.line, borderRadius: radii.md },
                ]}
              >
                <Ionicons name="document-text-outline" size={18} color={colors.ink} />
                <Text style={[typography.subhead, { color: colors.ink }]}>Terms of Use &amp; License</Text>
              </Pressable>

              {mode === "live" ? (
                <Pressable
                  onPress={async () => {
                    haptics.medium();
                    await signOut();
                  }}
                  style={[
                    styles.actionBtn,
                    { backgroundColor: colors.badSoft, borderColor: colors.bad, borderRadius: radii.md },
                  ]}
                >
                  <Ionicons name="log-out-outline" size={18} color={colors.bad} />
                  <Text style={[typography.subhead, { color: colors.bad }]}>Sign out &amp; return to Demo</Text>
                </Pressable>
              ) : null}

              <Text style={[typography.caption, { color: colors.muted, textAlign: "center", marginTop: 2 }]}>
                TallyBack v{versionInfo.version} (build {versionInfo.build}) · {versionInfo.os} ·{" "}
                {mode === "live" ? "Live Sync" : "Offline Demo"}
              </Text>
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

      <BetaFeedbackModal visible={feedbackOpen} onClose={() => setFeedbackOpen(false)} />
    </>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: "flex-end",
  },
  sheet: {
    maxHeight: "86%",
    borderTopWidth: 1,
    paddingHorizontal: 18,
    paddingTop: 10,
  },
  handle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    alignSelf: "center",
    marginBottom: 10,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  closeBtn: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  identityCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    borderWidth: 1,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  segmentTrack: {
    flexDirection: "row",
    padding: 4,
    borderWidth: 1,
  },
  segmentBtn: {
    flex: 1,
    minHeight: 38,
    alignItems: "center",
    justifyContent: "center",
  },
  settingRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    borderWidth: 1,
  },
  actionBtn: {
    minHeight: 48,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 14,
  },
});
