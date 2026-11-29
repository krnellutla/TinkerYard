import React, { useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { CURRENCIES } from "@tallyback/split/lib/money";
import { GROUP_KINDS, type GroupKind } from "@tallyback/split/lib/types";
import { useApp } from "@/state/AppContext";
import { haptics } from "@/utils/haptics";

interface NewGroupModalProps {
  visible: boolean;
  onClose: () => void;
  onCreated: (groupId: string) => void;
}

interface MemberDraft {
  name: string;
  email: string;
}

const emptyMember = (): MemberDraft => ({ name: "", email: "" });

export function NewGroupModal({ visible, onClose, onCreated }: NewGroupModalProps) {
  const insets = useSafeAreaInsets();
  const { client, refreshAll, theme } = useApp();
  const { colors, typography, radii } = theme;

  const [name, setName] = useState("");
  const [kind, setKind] = useState<GroupKind>("trip");
  const [currency, setCurrency] = useState("SGD");
  const [memberRows, setMemberRows] = useState<MemberDraft[]>([emptyMember()]);
  const [destination, setDestination] = useState("");
  const [tripCurrency, setTripCurrency] = useState("THB");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const updateRow = (index: number, patch: Partial<MemberDraft>) => {
    setMemberRows((rows) => rows.map((row, idx) => (idx === index ? { ...row, ...patch } : row)));
  };

  const removeRow = (index: number) => {
    setMemberRows((rows) => (rows.length <= 1 ? [emptyMember()] : rows.filter((_, idx) => idx !== index)));
  };

  const handleCreate = async () => {
    setError(null);
    if (!name.trim()) {
      haptics.warning();
      setError("Give the group a name.");
      return;
    }

    const members = memberRows
      .map((m) => ({
        name: m.name.trim(),
        ...(m.email.trim() ? { email: m.email.trim().toLowerCase() } : {}),
      }))
      .filter((m) => m.name.length > 0);

    for (const m of members) {
      if (m.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m.email)) {
        haptics.warning();
        setError(`"${m.email}" doesn't look like a valid email.`);
        return;
      }
    }

    setSaving(true);
    try {
      const today = new Date().toISOString().slice(0, 10);
      const res = await client.createGroup({
        name: name.trim(),
        kind,
        currency,
        members,
        trip:
          kind === "trip" && destination.trim()
            ? { destination: destination.trim(), start: today, end: today, currency: tripCurrency }
            : null,
      });
      haptics.success();
      await refreshAll();
      setName("");
      setDestination("");
      setMemberRows([emptyMember()]);
      setError(null);
      onClose();
      onCreated(res.id);
    } catch (err) {
      haptics.error();
      setError(err instanceof Error ? err.message : "Could not create group. Please try again.");
    } finally {
      setSaving(false);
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
              paddingBottom: Math.max(16, insets.bottom),
            },
          ]}
        >
          <View style={[styles.handle, { backgroundColor: colors.line }]} />
          <View style={styles.header}>
            <Text style={[typography.h2, { color: colors.ink }]}>New group</Text>
            <Pressable onPress={onClose} style={styles.closeBtn} accessibilityLabel="Close new group">
              <Ionicons name="close" size={22} color={colors.ink} />
            </Pressable>
          </View>

          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 14, paddingBottom: 16 }}>
            <TextInput
              value={name}
              onChangeText={(v) => {
                setError(null);
                setName(v);
              }}
              placeholder="Group name (e.g. Tokyo Ski Week)"
              placeholderTextColor={colors.muted}
              style={[
                styles.input,
                typography.body,
                { color: colors.ink, backgroundColor: colors.paper, borderColor: colors.line, borderRadius: radii.md },
              ]}
            />

            <View style={{ gap: 6 }}>
              <Text style={[typography.micro, { color: colors.muted }]}>TYPE</Text>
              <View style={styles.wrapRow}>
                {GROUP_KINDS.map((k) => {
                  const active = k.id === kind;
                  return (
                    <Pressable
                      key={k.id}
                      onPress={() => {
                        haptics.selection();
                        setKind(k.id);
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
                      <Text style={[typography.captionMedium, { color: active ? colors.inkInverse : colors.ink }]}>
                        {k.icon} {k.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={{ gap: 6 }}>
              <Text style={[typography.micro, { color: colors.muted }]}>BASE CURRENCY</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                {CURRENCIES.map((cur) => {
                  const active = cur === currency;
                  return (
                    <Pressable
                      key={cur}
                      onPress={() => {
                        haptics.selection();
                        setCurrency(cur);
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
                      <Text style={[typography.captionMedium, { color: active ? colors.inkInverse : colors.ink }]}>
                        {cur}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>

            {kind === "trip" ? (
              <View style={{ gap: 8 }}>
                <Text style={[typography.micro, { color: colors.muted }]}>TRIP DESTINATION &amp; SPEND CURRENCY</Text>
                <View style={{ flexDirection: "row", gap: 8 }}>
                  <TextInput
                    value={destination}
                    onChangeText={setDestination}
                    placeholder="Destination (e.g. Bangkok)"
                    placeholderTextColor={colors.muted}
                    style={[
                      styles.input,
                      typography.body,
                      { flex: 1, color: colors.ink, backgroundColor: colors.paper, borderColor: colors.line, borderRadius: radii.md },
                    ]}
                  />
                  <Pressable
                    onPress={() => {
                      const nextIdx = (CURRENCIES.indexOf(tripCurrency as (typeof CURRENCIES)[number]) + 1) % CURRENCIES.length;
                      setTripCurrency(CURRENCIES[nextIdx]);
                    }}
                    style={[
                      styles.curToggle,
                      { backgroundColor: colors.paper, borderColor: colors.line, borderRadius: radii.md },
                    ]}
                  >
                    <Text style={[typography.subhead, { color: colors.ink }]}>{tripCurrency} ▾</Text>
                  </Pressable>
                </View>
              </View>
            ) : null}

            <View style={{ gap: 8 }}>
              <Text style={[typography.micro, { color: colors.muted }]}>FRIENDS (OPTIONAL EMAIL TO SYNC)</Text>
              {memberRows.map((row, idx) => (
                <View key={idx} style={{ flexDirection: "row", gap: 6, alignItems: "center" }}>
                  <TextInput
                    value={row.name}
                    onChangeText={(v) => updateRow(idx, { name: v })}
                    placeholder="Name"
                    placeholderTextColor={colors.muted}
                    style={[
                      styles.input,
                      typography.body,
                      { flex: 1, color: colors.ink, backgroundColor: colors.paper, borderColor: colors.line, borderRadius: radii.md },
                    ]}
                  />
                  <TextInput
                    value={row.email}
                    onChangeText={(v) => updateRow(idx, { email: v })}
                    placeholder="Email (optional)"
                    placeholderTextColor={colors.muted}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    style={[
                      styles.input,
                      typography.body,
                      { flex: 1.3, color: colors.ink, backgroundColor: colors.paper, borderColor: colors.line, borderRadius: radii.md },
                    ]}
                  />
                  <Pressable
                    onPress={() => removeRow(idx)}
                    style={styles.removeBtn}
                    accessibilityLabel={`Remove friend row ${idx + 1}`}
                  >
                    <Ionicons name="trash-outline" size={18} color={colors.muted} />
                  </Pressable>
                </View>
              ))}
              <Pressable
                onPress={() => {
                  haptics.light();
                  setMemberRows((rows) => [...rows, emptyMember()]);
                }}
                style={[styles.addFriendBtn, { borderColor: colors.line, borderRadius: radii.md }]}
              >
                <Ionicons name="add" size={18} color={colors.ink} />
                <Text style={[typography.captionMedium, { color: colors.ink }]}>Add another friend</Text>
              </Pressable>
            </View>

            {error ? <Text style={[typography.captionMedium, { color: colors.bad }]}>{error}</Text> : null}

            <Pressable
              onPress={handleCreate}
              disabled={saving || !name.trim()}
              style={[
                styles.saveBtn,
                { backgroundColor: colors.ink, borderRadius: radii.md, opacity: saving || !name.trim() ? 0.5 : 1 },
              ]}
            >
              <Text style={[typography.subhead, { color: colors.inkInverse }]}>
                {saving ? "Creating…" : "Create group"}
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
  sheet: { maxHeight: "88%", paddingHorizontal: 16, paddingTop: 10 },
  handle: { width: 38, height: 4, borderRadius: 2, alignSelf: "center", marginBottom: 8 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 },
  closeBtn: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  input: { borderWidth: 1, minHeight: 46, paddingHorizontal: 12, fontSize: 15 },
  wrapRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: { borderWidth: 1, paddingHorizontal: 12, minHeight: 38, justifyContent: "center" },
  curToggle: { borderWidth: 1, minHeight: 46, paddingHorizontal: 14, justifyContent: "center" },
  removeBtn: { width: 36, height: 44, alignItems: "center", justifyContent: "center" },
  addFriendBtn: {
    borderWidth: 1,
    borderStyle: "dashed",
    minHeight: 42,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  saveBtn: { minHeight: 50, alignItems: "center", justifyContent: "center" },
});
