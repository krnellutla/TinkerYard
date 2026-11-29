import React, { useEffect, useMemo, useState } from "react";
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
import { settleOptions, type Transfer } from "@tallyback/split/lib/balances";
import { centsToInput, formatMoney, symbolOf, toCents } from "@tallyback/split/lib/money";
import type { GroupDetail } from "@tallyback/split/lib/types";
import { useApp } from "@/state/AppContext";
import { haptics } from "@/utils/haptics";

interface SettleUpModalProps {
  visible: boolean;
  onClose: () => void;
  group: GroupDetail;
  initialTransfer?: Transfer | null;
  onSaved: () => Promise<void>;
}

export function SettleUpModal({ visible, onClose, group, initialTransfer, onSaved }: SettleUpModalProps) {
  const insets = useSafeAreaInsets();
  const { client, theme } = useApp();
  const { colors, typography, radii } = theme;
  const members = useMemo(() => group.members.filter((m) => !m.removed), [group.members]);
  const options = useMemo(() => {
    const grouped = settleOptions(group.debts, group.meId);
    return [...grouped.iOwe, ...grouped.owedToMe, ...grouped.others];
  }, [group.debts, group.meId]);

  const [fromId, setFromId] = useState(group.meId);
  const [toId, setToId] = useState(members.find((m) => m.id !== group.meId)?.id ?? group.meId);
  const [amountInput, setAmountInput] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setError(null);
    const seed = initialTransfer ?? options[0] ?? null;
    if (seed) {
      setFromId(seed.from);
      setToId(seed.to);
      setAmountInput(centsToInput(seed.amount, group.currency));
    } else {
      setFromId(group.meId);
      setToId(members.find((m) => m.id !== group.meId)?.id ?? group.meId);
      setAmountInput("");
    }
    setNotes("");
  }, [visible, initialTransfer, options, group, members]);

  const nameOf = (id: string) => members.find((m) => m.id === id)?.name ?? "Someone";
  const cents = toCents(amountInput) ?? 0;

  const handleSave = async () => {
    setError(null);
    if (fromId === toId) {
      haptics.warning();
      setError("Payer and recipient must be different people.");
      return;
    }
    if (cents <= 0) {
      haptics.warning();
      setError("Enter a payment amount above zero.");
      return;
    }
    setSaving(true);
    try {
      await client.saveEntry(group.id, {
        kind: "payment",
        description: `${nameOf(fromId)} paid ${nameOf(toId)}`,
        amount: cents,
        category: "general",
        date: new Date().toISOString().slice(0, 10),
        paid: { [fromId]: cents },
        from: fromId,
        to: toId,
        notes: notes.trim() || "Recorded in TallyBack Mobile",
      });
      haptics.success();
      await onSaved();
      onClose();
    } catch (e) {
      haptics.error();
      setError(e instanceof Error ? e.message : "Could not record payment.");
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
            <Text style={[typography.h2, { color: colors.ink }]}>Settle up</Text>
            <Pressable onPress={onClose} style={styles.closeBtn} accessibilityLabel="Close settle up">
              <Ionicons name="close" size={22} color={colors.ink} />
            </Pressable>
          </View>

          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 14, paddingBottom: 16 }}>
            {options.length > 0 ? (
              <View style={{ gap: 6 }}>
                <Text style={[typography.micro, { color: colors.muted }]}>SUGGESTED TRANSFERS</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                  {options.map((t) => {
                    const active = t.from === fromId && t.to === toId && toCents(amountInput) === t.amount;
                    return (
                      <Pressable
                        key={`${t.from}-${t.to}`}
                        onPress={() => {
                          haptics.selection();
                          setFromId(t.from);
                          setToId(t.to);
                          setAmountInput(centsToInput(t.amount, group.currency));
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
                          {nameOf(t.from)} → {nameOf(t.to)} · {formatMoney(t.amount, group.currency)}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>
            ) : null}

            {/* From -> To Switcher */}
            <View style={[styles.pairBox, { backgroundColor: colors.paper, borderColor: colors.line, borderRadius: radii.lg }]}>
              <View style={{ flex: 1, gap: 6 }}>
                <Text style={[typography.micro, { color: colors.muted }]}>WHO PAID</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                  {members.map((m) => {
                    const active = m.id === fromId;
                    return (
                      <Pressable
                        key={`from-${m.id}`}
                        onPress={() => {
                          haptics.selection();
                          setFromId(m.id);
                        }}
                        style={[
                          styles.miniChip,
                          {
                            backgroundColor: active ? colors.ink : colors.card,
                            borderColor: active ? colors.ink : colors.line,
                            borderRadius: radii.pill,
                          },
                        ]}
                      >
                        <Text style={[typography.captionMedium, { color: active ? colors.inkInverse : colors.ink }]}>
                          {m.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>

              <Pressable
                onPress={() => {
                  haptics.light();
                  const oldFrom = fromId;
                  setFromId(toId);
                  setToId(oldFrom);
                }}
                style={[styles.swapBtn, { backgroundColor: colors.card, borderColor: colors.line }]}
                accessibilityLabel="Swap payer and recipient"
              >
                <Ionicons name="swap-vertical" size={18} color={colors.ink} />
              </Pressable>

              <View style={{ flex: 1, gap: 6 }}>
                <Text style={[typography.micro, { color: colors.muted }]}>PAID TO</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                  {members.map((m) => {
                    const active = m.id === toId;
                    return (
                      <Pressable
                        key={`to-${m.id}`}
                        onPress={() => {
                          haptics.selection();
                          setToId(m.id);
                        }}
                        style={[
                          styles.miniChip,
                          {
                            backgroundColor: active ? colors.ink : colors.card,
                            borderColor: active ? colors.ink : colors.line,
                            borderRadius: radii.pill,
                          },
                        ]}
                      >
                        <Text style={[typography.captionMedium, { color: active ? colors.inkInverse : colors.ink }]}>
                          {m.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>
            </View>

            {/* Amount */}
            <View style={[styles.amountBox, { backgroundColor: colors.paper, borderColor: colors.line, borderRadius: radii.lg }]}>
              <Text style={[typography.h2, { color: colors.muted }]}>{symbolOf(group.currency)}</Text>
              <TextInput
                value={amountInput}
                onChangeText={setAmountInput}
                keyboardType="decimal-pad"
                placeholder="0.00"
                placeholderTextColor={colors.muted}
                style={[typography.heroBalance, { color: colors.ink, flex: 1, textAlign: "right" }]}
              />
            </View>

            {/* Note */}
            <TextInput
              value={notes}
              onChangeText={setNotes}
              placeholder="Reference note (e.g. PayNow, cash, Wise)"
              placeholderTextColor={colors.muted}
              style={[
                styles.noteInput,
                typography.body,
                { color: colors.ink, backgroundColor: colors.paper, borderColor: colors.line, borderRadius: radii.md },
              ]}
            />

            {error ? <Text style={[typography.captionMedium, { color: colors.bad }]}>{error}</Text> : null}

            <Pressable onPress={handleSave} disabled={saving} style={[styles.saveBtn, { backgroundColor: colors.ink, borderRadius: radii.md }]}>
              <Text style={[typography.subhead, { color: colors.inkInverse }]}>
                {saving ? "Recording…" : `Record payment · ${formatMoney(cents, group.currency)}`}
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
  sheet: { maxHeight: "86%", paddingHorizontal: 16, paddingTop: 10 },
  handle: { width: 38, height: 4, borderRadius: 2, alignSelf: "center", marginBottom: 8 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 10 },
  closeBtn: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  chip: { borderWidth: 1, paddingHorizontal: 12, minHeight: 38, justifyContent: "center" },
  miniChip: { borderWidth: 1, paddingHorizontal: 10, minHeight: 34, justifyContent: "center" },
  pairBox: { borderWidth: 1, padding: 12, gap: 10 },
  swapBtn: { width: 38, height: 38, borderRadius: 19, borderWidth: 1, alignSelf: "flex-end", alignItems: "center", justifyContent: "center" },
  amountBox: { borderWidth: 1, paddingHorizontal: 14, minHeight: 62, flexDirection: "row", alignItems: "center" },
  noteInput: { borderWidth: 1, paddingHorizontal: 12, minHeight: 48, fontSize: 16 },
  saveBtn: { minHeight: 50, alignItems: "center", justifyContent: "center" },
});
