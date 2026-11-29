import React, { useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useApp } from "@/state/AppContext";
import { formatDiagnosticBlock, getAppVersionInfo } from "@/utils/diagnostics";
import { haptics } from "@/utils/haptics";

interface BetaFeedbackModalProps {
  visible: boolean;
  onClose: () => void;
}

type FeedbackKind = "problem" | "idea" | "praise";

const KINDS: { key: FeedbackKind; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: "problem", label: "Bug", icon: "bug-outline" },
  { key: "idea", label: "Idea", icon: "bulb-outline" },
  { key: "praise", label: "Praise", icon: "heart-outline" },
];

export function BetaFeedbackModal({ visible, onClose }: BetaFeedbackModalProps) {
  const insets = useSafeAreaInsets();
  const { mode, apiBaseUrl, client, theme } = useApp();
  const { colors, typography, radii } = theme;

  const [kind, setKind] = useState<FeedbackKind>("problem");
  const [mood, setMood] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const openEmailFallback = async (cleanMsg: string) => {
    const diag = formatDiagnosticBlock(mode, apiBaseUrl);
    const body = `${cleanMsg}\n\n---\n${diag}`;
    const mailto = `mailto:krishna.nellutla@gmail.com?subject=${encodeURIComponent(
      `TallyBack Beta Feedback (${kind})`,
    )}&body=${encodeURIComponent(body)}`;
    try {
      await Linking.openURL(mailto);
    } catch {
      await Share.share({ message: body }).catch(() => undefined);
    }
  };

  const handleSubmit = async () => {
    setError(null);
    const clean = message.trim();
    if (!clean) {
      haptics.warning();
      setError("Tell us a little about what happened or what we can improve.");
      return;
    }

    setSending(true);
    try {
      const info = getAppVersionInfo();
      if (mode === "live" && client.submitFeedback) {
        const diagSuffix = kind === "problem" ? `\n\n[${formatDiagnosticBlock(mode, apiBaseUrl)}]` : "";
        const payloadMessage = `${clean}${diagSuffix}`.slice(0, 2000);
        await client.submitFeedback({
          kind,
          mood,
          message: payloadMessage,
          page: `/mobile/v${info.version}-b${info.build}/${info.os}`,
        });
        haptics.success();
        setMessage("");
        setMood(null);
        onClose();
        Alert.alert("Feedback sent", "Thank you — we received your note in TinkerYard Admin.");
      } else {
        await openEmailFallback(clean);
        haptics.success();
        setMessage("");
        setMood(null);
        onClose();
      }
    } catch (err) {
      haptics.error();
      const msg = err instanceof Error ? err.message : "Could not send feedback.";
      setError(msg);
      Alert.alert("Could not reach server", "Send your beta note via email or share sheet instead?", [
        { text: "Cancel", style: "cancel" },
        {
          text: "Open Email / Share",
          onPress: () => {
            openEmailFallback(clean).catch(() => undefined);
          },
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={[styles.backdrop, { backgroundColor: colors.scrim }]}>
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={[
            styles.sheet,
            {
              backgroundColor: colors.card,
              borderTopLeftRadius: radii.sheet,
              borderTopRightRadius: radii.sheet,
              paddingBottom: Math.max(18, insets.bottom),
            },
          ]}
        >
          <View style={[styles.handle, { backgroundColor: colors.line }]} />
          <View style={styles.header}>
            <Text style={[typography.h2, { color: colors.ink }]}>Send Beta Feedback</Text>
            <Pressable onPress={onClose} style={styles.closeBtn} accessibilityLabel="Close feedback modal">
              <Ionicons name="close" size={22} color={colors.ink} />
            </Pressable>
          </View>

          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 14, paddingBottom: 14 }}>
            <View style={{ gap: 6 }}>
              <Text style={[typography.micro, { color: colors.muted }]}>TYPE</Text>
              <View style={styles.row}>
                {KINDS.map((item) => {
                  const active = kind === item.key;
                  return (
                    <Pressable
                      key={item.key}
                      onPress={() => {
                        haptics.selection();
                        setKind(item.key);
                      }}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: active ? colors.ink : colors.paper,
                          borderColor: active ? colors.ink : colors.line,
                          borderRadius: radii.pill,
                        },
                      ]}
                    >
                      <Ionicons name={item.icon} size={15} color={active ? colors.inkInverse : colors.ink} />
                      <Text style={[typography.captionMedium, { color: active ? colors.inkInverse : colors.ink }]}>
                        {item.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={{ gap: 6 }}>
              <Text style={[typography.micro, { color: colors.muted }]}>HOW IS IT FEELING? (OPTIONAL)</Text>
              <View style={styles.row}>
                {[1, 2, 3, 4, 5].map((star) => {
                  const active = mood !== null && star <= mood;
                  return (
                    <Pressable
                      key={star}
                      onPress={() => {
                        haptics.selection();
                        setMood(mood === star ? null : star);
                      }}
                      style={[
                        styles.starBtn,
                        {
                          backgroundColor: active ? colors.warnSoft : colors.paper,
                          borderColor: active ? colors.warn : colors.line,
                          borderRadius: radii.md,
                        },
                      ]}
                      accessibilityLabel={`Rate ${star} out of 5`}
                    >
                      <Ionicons
                        name={active ? "star" : "star-outline"}
                        size={18}
                        color={active ? colors.warn : colors.muted}
                      />
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={{ gap: 6 }}>
              <Text style={[typography.micro, { color: colors.muted }]}>MESSAGE</Text>
              <TextInput
                value={message}
                onChangeText={(v) => {
                  setError(null);
                  setMessage(v);
                }}
                placeholder="What broke, confused you, or felt great?"
                placeholderTextColor={colors.muted}
                multiline
                textAlignVertical="top"
                maxLength={1700}
                style={[
                  styles.textarea,
                  typography.body,
                  { color: colors.ink, backgroundColor: colors.paper, borderColor: colors.line, borderRadius: radii.md },
                ]}
              />
              <Text style={[typography.caption, { color: colors.muted }]}>
                App version, OS, and recent error notes are included for bug reports.
              </Text>
            </View>

            {error ? <Text style={[typography.captionMedium, { color: colors.bad }]}>{error}</Text> : null}

            <Pressable
              onPress={handleSubmit}
              disabled={sending || !message.trim()}
              style={[
                styles.submitBtn,
                { backgroundColor: colors.ink, borderRadius: radii.md, opacity: sending || !message.trim() ? 0.5 : 1 },
              ]}
            >
              <Text style={[typography.subhead, { color: colors.inkInverse }]}>
                {sending ? "Sending…" : mode === "live" ? "Send to TallyBack Team" : "Send via Email / Share"}
              </Text>
            </Pressable>
          </ScrollView>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: "flex-end" },
  sheet: { maxHeight: "88%", paddingHorizontal: 18, paddingTop: 10 },
  handle: { width: 38, height: 4, borderRadius: 2, alignSelf: "center", marginBottom: 10 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 },
  closeBtn: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  row: { flexDirection: "row", gap: 8 },
  chip: {
    flex: 1,
    minHeight: 40,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  starBtn: {
    flex: 1,
    minHeight: 40,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  textarea: {
    borderWidth: 1,
    minHeight: 116,
    padding: 12,
    fontSize: 15,
  },
  submitBtn: {
    minHeight: 50,
    alignItems: "center",
    justifyContent: "center",
  },
});
