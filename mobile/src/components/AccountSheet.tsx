import React, { useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useApp, type ThemePreference } from "@/state/AppContext";
import { haptics } from "@/utils/haptics";

export function AccountSheet() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const {
    accountSheetOpen,
    setAccountSheetOpen,
    mode,
    userEmail,
    apiBaseUrl,
    setApiBaseUrl,
    billScanEnabled,
    setBillScanEnabled,
    themePreference,
    setThemePreference,
    enterDemoMode,
    signOut,
    theme,
  } = useApp();
  const { colors, typography, radii } = theme;
  const [urlDraft, setUrlDraft] = useState(apiBaseUrl);

  const initials = (userEmail[0] ?? "K").toUpperCase();

  const close = () => setAccountSheetOpen(false);

  return (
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
                <Text style={[typography.cardTitle, { color: colors.heroInk }]}>{initials}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[typography.bodyMedium, { color: colors.ink, fontWeight: "700" }]} numberOfLines={1}>
                  {userEmail}
                </Text>
                <Text
                  style={[
                    typography.caption,
                    { color: mode === "demo" ? colors.warn : colors.good, fontWeight: "600" },
                  ]}
                >
                  {mode === "demo" ? "Offline Bangkok Demo Mode · Active" : "Live Sync · Better Auth Session"}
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

            {/* ENABLE_BILL_SCAN Live Switch */}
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

            {/* Server URL */}
            <View style={{ gap: 6 }}>
              <Text style={[typography.micro, { color: colors.muted }]}>TINKERYARD SERVER URL (LIVE MODE)</Text>
              <View style={styles.urlRow}>
                <TextInput
                  value={urlDraft}
                  onChangeText={setUrlDraft}
                  onBlur={() => setApiBaseUrl(urlDraft.trim() || "https://tinkeryard.dev")}
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="url"
                  style={[
                    styles.urlInput,
                    typography.monoSm,
                    {
                      color: colors.ink,
                      backgroundColor: colors.paper,
                      borderColor: colors.line,
                      borderRadius: radii.md,
                    },
                  ]}
                />
                <Pressable
                  onPress={() => {
                    haptics.light();
                    setApiBaseUrl(urlDraft.trim() || "https://tinkeryard.dev");
                  }}
                  style={[styles.applyBtn, { backgroundColor: colors.ink, borderRadius: radii.md }]}
                >
                  <Text style={[typography.captionMedium, { color: colors.inkInverse }]}>Save</Text>
                </Pressable>
              </View>
            </View>

            {/* Actions */}
            <Pressable
              onPress={async () => {
                haptics.success();
                await enterDemoMode();
                close();
              }}
              style={[
                styles.actionBtn,
                { backgroundColor: colors.goodSoft, borderColor: colors.good, borderRadius: radii.md },
              ]}
            >
              <Ionicons name="sparkles" size={18} color={colors.good} />
              <Text style={[typography.subhead, { color: colors.good }]}>
                Reset 5-Friend Bangkok Demo (SGD ↔ THB)
              </Text>
            </Pressable>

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
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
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
  urlRow: {
    flexDirection: "row",
    gap: 8,
  },
  urlInput: {
    flex: 1,
    minHeight: 44,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 14,
  },
  applyBtn: {
    minHeight: 44,
    paddingHorizontal: 14,
    alignItems: "center",
    justifyContent: "center",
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
