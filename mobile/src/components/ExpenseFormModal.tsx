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
import {
  centsToInput,
  convert,
  formatMoney,
  formatRate,
  rateBetween,
  SPEND_CURRENCIES,
  symbolOf,
  toCents,
} from "@tallyback/split/lib/money";
import {
  allocate,
  allocateItemized,
  checkPaid,
  splitAmount,
  type Amounts,
  type SavedReceiptItem,
  type SplitMethod,
} from "@tallyback/split/lib/split";
import { CATEGORIES, type Category, type Expense, type GroupDetail } from "@tallyback/split/lib/types";
import type { EntryInput } from "@/api/client";
import { FALLBACK_SGD_RATES } from "@/data/fallbackRates";
import { useApp } from "@/state/AppContext";
import { haptics } from "@/utils/haptics";

interface ExpenseFormModalProps {
  visible: boolean;
  onClose: () => void;
  group: GroupDetail;
  initialExpense?: Expense | null;
  onSaved: () => Promise<void>;
  onOpenReceipt?: (expense: Expense) => void;
}

const SAMPLE_ITEMS: SavedReceiptItem[] = [
  { lineIndex: 0, description: "Shared Main Dish", qty: 1, printedCents: 3200, verifiedCents: 3200, isDrink: false, members: [] },
  { lineIndex: 1, description: "Side & Dessert", qty: 1, printedCents: 1200, verifiedCents: 1200, isDrink: false, members: [] },
  { lineIndex: 2, description: "Craft Drinks Round", qty: 2, printedCents: 1600, verifiedCents: 1600, isDrink: true, members: [] },
];

export function ExpenseFormModal({
  visible,
  onClose,
  group,
  initialExpense,
  onSaved,
  onOpenReceipt,
}: ExpenseFormModalProps) {
  const insets = useSafeAreaInsets();
  const { client, theme } = useApp();
  const { colors, typography, radii } = theme;
  const activeMembers = useMemo(() => group.members.filter((m) => !m.removed), [group.members]);
  const allIds = useMemo(() => activeMembers.map((m) => m.id), [activeMembers]);

  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<Category>("food");
  const [spentCurrency, setSpentCurrency] = useState(group.trip?.currency ?? group.currency);
  const [amountInput, setAmountInput] = useState("");
  const [rateInput, setRateInput] = useState("1");
  const [showRateEditor, setShowRateEditor] = useState(false);
  const [date, setDate] = useState(group.trip?.start ?? new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState("");

  // Paid state
  const [multiPayer, setMultiPayer] = useState(false);
  const [singlePayer, setSinglePayer] = useState(group.meId);
  const [multiPaidInputs, setMultiPaidInputs] = useState<Record<string, string>>({});

  // Split state
  const [method, setMethod] = useState<SplitMethod>("equal");
  const [includedMembers, setIncludedMembers] = useState<string[]>(allIds);
  const [splitInputs, setSplitInputs] = useState<Record<string, string>>({});
  const [items, setItems] = useState<SavedReceiptItem[]>([]);
  const [nonDrinkers, setNonDrinkers] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setSubmitError(null);
    setShowRateEditor(false);

    if (initialExpense) {
      setDescription(initialExpense.description);
      setCategory(initialExpense.category);
      const cur = initialExpense.original?.currency ?? group.currency;
      setSpentCurrency(cur);
      setAmountInput(
        centsToInput(initialExpense.original ? initialExpense.original.amount : initialExpense.amount, cur),
      );
      setRateInput(String(initialExpense.original?.rate ?? 1));
      setDate(initialExpense.date);
      setNotes(initialExpense.notes);

      const paidEntries = Object.entries(initialExpense.paid).filter(([, c]) => c > 0);
      if (paidEntries.length > 1) {
        setMultiPayer(true);
        setSinglePayer(paidEntries[0]?.[0] ?? group.meId);
        setMultiPaidInputs(
          Object.fromEntries(activeMembers.map((m) => [m.id, initialExpense.paid[m.id] ? centsToInput(initialExpense.paid[m.id]) : ""])),
        );
      } else {
        setMultiPayer(false);
        setSinglePayer(paidEntries[0]?.[0] ?? group.meId);
        setMultiPaidInputs({});
      }

      const sp = initialExpense.split;
      setMethod(sp?.method ?? "equal");
      setIncludedMembers(sp?.members ?? allIds);
      if (sp?.values) {
        setSplitInputs(
          Object.fromEntries(
            activeMembers.map((m) => {
              const v = sp.values?.[m.id];
              if (v === undefined) return [m.id, ""];
              return [m.id, sp.method === "exact" ? centsToInput(v) : String(v)];
            }),
          ),
        );
      } else {
        setSplitInputs({});
      }
      setItems(sp?.itemized?.items ?? []);
      setNonDrinkers(sp?.itemized?.nonDrinkers ?? []);
    } else {
      const defCur = group.trip?.currency ?? group.currency;
      setDescription("");
      setCategory("food");
      setSpentCurrency(defCur);
      setAmountInput("");
      const autoRate = defCur === group.currency ? 1 : (rateBetween(FALLBACK_SGD_RATES, defCur, group.currency) ?? 1);
      setRateInput(String(Number(autoRate.toFixed(6))));
      setDate(new Date().toISOString().slice(0, 10));
      setNotes("");
      setMultiPayer(false);
      setSinglePayer(group.meId);
      setMultiPaidInputs({});
      setMethod("equal");
      setIncludedMembers(allIds);
      setSplitInputs(Object.fromEntries(activeMembers.map((m) => [m.id, "1"])));
      setItems([]);
      setNonDrinkers([]);
    }
  }, [visible, initialExpense, group, activeMembers, allIds]);

  const spentCents = toCents(amountInput) ?? 0;
  const parsedRate = spentCurrency === group.currency ? 1 : Math.max(0.000001, Number(rateInput) || 1);
  const groupCents = spentCurrency === group.currency ? spentCents : convert(spentCents, parsedRate);

  const cycleSpentCurrency = () => {
    haptics.selection();
    const list = [group.currency, ...SPEND_CURRENCIES.filter((c) => c !== group.currency)];
    const idx = list.indexOf(spentCurrency);
    const next = list[(idx + 1) % list.length];
    setSpentCurrency(next);
    if (next === group.currency) {
      setRateInput("1");
    } else {
      const r = rateBetween(FALLBACK_SGD_RATES, next, group.currency) ?? 1;
      setRateInput(String(Number(r.toFixed(6))));
    }
  };

  const paidMap: Amounts = useMemo(() => {
    if (!multiPayer) return { [singlePayer]: groupCents };
    const out: Amounts = {};
    for (const m of activeMembers) {
      const c = toCents(multiPaidInputs[m.id] ?? "");
      if (c && c > 0) out[m.id] = c;
    }
    return out;
  }, [multiPayer, singlePayer, groupCents, activeMembers, multiPaidInputs]);

  const paidError = groupCents > 0 ? checkPaid(groupCents, paidMap) : null;

  // Compute itemized allocation in native spent currency, then project to group currency
  const itemizedPreview = useMemo(() => {
    if (method !== "itemized" || !items.length || groupCents <= 0) return null;
    const totalNative = spentCents || groupCents;
    const res = allocateItemized(
      totalNative,
      items.map((it) => ({ amountCents: it.verifiedCents, members: it.members })),
      allIds,
    );
    if (!res.ok) return res;
    const weights = allIds.map((id) => res.owed[id] ?? 0);
    const groupParts = allocate(groupCents, weights);
    const groupOwed = Object.fromEntries(allIds.map((id, i) => [id, groupParts[i]]));
    return { ok: true as const, groupOwed, native: res };
  }, [method, items, groupCents, spentCents, allIds]);

  const toggleNonDrinker = (memberId: string) => {
    haptics.light();
    const removing = !nonDrinkers.includes(memberId);
    setNonDrinkers((prev) => (removing ? [...prev, memberId] : prev.filter((id) => id !== memberId)));
    setItems((prev) =>
      prev.map((it) => {
        if (!it.isDrink) return it;
        const has = it.members.includes(memberId);
        if (removing && has) return { ...it, members: it.members.filter((id) => id !== memberId) };
        if (!removing && !has) return { ...it, members: [...it.members, memberId] };
        return it;
      }),
    );
  };

  const toggleItemClaimant = (lineIndex: number, memberId: string) => {
    haptics.selection();
    setItems((prev) =>
      prev.map((it) => {
        if (it.lineIndex !== lineIndex) return it;
        const has = it.members.includes(memberId);
        return {
          ...it,
          members: has ? it.members.filter((id) => id !== memberId) : [...it.members, memberId],
        };
      }),
    );
  };

  const handleLoadSampleItems = () => {
    haptics.light();
    const seeded = SAMPLE_ITEMS.map((it) => ({
      ...it,
      members: it.isDrink ? allIds.filter((id) => !nonDrinkers.includes(id)) : allIds,
    }));
    setItems(seeded);
    if (!amountInput) {
      setAmountInput("60.00");
    }
    if (!description.trim()) {
      setDescription("Team Dinner & Drinks");
    }
  };

  const handleSave = async () => {
    setSubmitError(null);
    if (groupCents <= 0) {
      haptics.warning();
      setSubmitError("Enter an amount above zero.");
      return;
    }
    if (paidError) {
      haptics.warning();
      setSubmitError(paidError);
      return;
    }

    let splitPayload: EntryInput["split"];
    if (method === "itemized") {
      if (!itemizedPreview) {
        haptics.warning();
        setSubmitError("Add or load at least one receipt item.");
        return;
      }
      if (!itemizedPreview.ok) {
        haptics.warning();
        setSubmitError(itemizedPreview.error);
        return;
      }
      splitPayload = {
        method: "itemized",
        members: allIds,
        values: itemizedPreview.groupOwed,
        itemized: {
          useVerifiedTotal: true,
          nonDrinkers,
          items,
        },
      };
    } else if (method === "equal") {
      splitPayload = { method: "equal", members: includedMembers };
    } else {
      const vals: Record<string, number> = {};
      for (const m of activeMembers) {
        const raw = splitInputs[m.id] ?? "";
        if (method === "exact") vals[m.id] = toCents(raw) ?? 0;
        else vals[m.id] = Number(raw) || 0;
      }
      splitPayload = { method, members: allIds, values: vals };
    }

    const check = splitPayload ? splitAmount(groupCents, splitPayload) : { ok: false as const, error: "Invalid split" };
    if (!check.ok) {
      haptics.warning();
      setSubmitError(check.error);
      return;
    }

    setSaving(true);
    try {
      await client.saveEntry(
        group.id,
        {
          kind: "expense",
          description: description.trim() || "Expense",
          amount: groupCents,
          category,
          date,
          paid: paidMap,
          split: splitPayload,
          notes,
          original:
            spentCurrency !== group.currency
              ? { currency: spentCurrency, amount: spentCents, rate: parsedRate }
              : null,
        },
        initialExpense?.id,
      );
      haptics.success();
      await onSaved();
      onClose();
    } catch (e) {
      haptics.error();
      setSubmitError(e instanceof Error ? e.message : "Could not save expense.");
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
              backgroundColor: colors.paper,
              borderTopLeftRadius: radii.sheet,
              borderTopRightRadius: radii.sheet,
              maxHeight: "93%",
            },
          ]}
        >
          {/* Sheet Header */}
          <View style={[styles.sheetHeader, { backgroundColor: colors.card, borderBottomColor: colors.line }]}>
            <View style={[styles.handle, { backgroundColor: colors.line }]} />
            <View style={styles.headerRow}>
              <Text style={[typography.h2, { color: colors.ink }]}>
                {initialExpense ? "Edit expense" : "Add expense"}
              </Text>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                {initialExpense?.hasReceipt && onOpenReceipt ? (
                  <Pressable
                    onPress={() => {
                      haptics.light();
                      onOpenReceipt(initialExpense);
                    }}
                    style={[styles.receiptChip, { backgroundColor: colors.goodSoft, borderRadius: radii.pill }]}
                  >
                    <Text style={[typography.captionMedium, { color: colors.good }]}>🧾 View receipt</Text>
                  </Pressable>
                ) : null}
                <Pressable onPress={onClose} style={styles.closeBtn} accessibilityLabel="Close form">
                  <Ionicons name="close" size={22} color={colors.ink} />
                </Pressable>
              </View>
            </View>
          </View>

          {/* Scrollable Body */}
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 24 }}
            showsVerticalScrollIndicator={false}
          >
            {/* Hero Amount + FX Card */}
            <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.line, borderRadius: radii.lg }]}>
              <View style={styles.amountRow}>
                <Pressable
                  onPress={cycleSpentCurrency}
                  style={[styles.currencyPill, { backgroundColor: colors.paper, borderColor: colors.line, borderRadius: radii.md }]}
                >
                  <Text style={[typography.subhead, { color: colors.ink }]}>{spentCurrency} ▾</Text>
                </Pressable>
                <TextInput
                  value={amountInput}
                  onChangeText={setAmountInput}
                  keyboardType="decimal-pad"
                  placeholder="0.00"
                  placeholderTextColor={colors.muted}
                  style={[typography.amountHero, { color: colors.ink, flex: 1, textAlign: "right" }]}
                />
              </View>

              {spentCurrency !== group.currency ? (
                <View style={{ alignItems: "center", marginTop: 8 }}>
                  <Pressable
                    onPress={() => {
                      haptics.selection();
                      setShowRateEditor((s) => !s);
                    }}
                    style={[styles.fxPill, { backgroundColor: colors.goodSoft, borderRadius: radii.pill }]}
                  >
                    <Text style={[typography.monoXs, { color: colors.good, fontWeight: "700" }]}>
                      {formatRate(parsedRate, spentCurrency, group.currency)} → {formatMoney(groupCents, group.currency)} ✎
                    </Text>
                  </Pressable>
                  {showRateEditor ? (
                    <View style={styles.rateEditRow}>
                      <Text style={[typography.caption, { color: colors.muted }]}>1 {spentCurrency} =</Text>
                      <TextInput
                        value={rateInput}
                        onChangeText={setRateInput}
                        keyboardType="decimal-pad"
                        style={[
                          styles.rateInput,
                          typography.monoSm,
                          { color: colors.ink, borderColor: colors.line, backgroundColor: colors.paper, borderRadius: radii.sm },
                        ]}
                      />
                      <Text style={[typography.caption, { color: colors.muted }]}>{group.currency}</Text>
                    </View>
                  ) : null}
                </View>
              ) : null}
            </View>

            {/* Description & Category */}
            <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.line, borderRadius: radii.lg, gap: 10 }]}>
              <TextInput
                value={description}
                onChangeText={setDescription}
                placeholder="What was this for?"
                placeholderTextColor={colors.muted}
                style={[
                  styles.textField,
                  typography.body,
                  { color: colors.ink, backgroundColor: colors.paper, borderColor: colors.line, borderRadius: radii.md },
                ]}
              />

              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                {CATEGORIES.map((c) => {
                  const active = category === c.id;
                  return (
                    <Pressable
                      key={c.id}
                      onPress={() => {
                        haptics.selection();
                        setCategory(c.id);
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
                        {c.icon} {c.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>

            {/* Paid By */}
            <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.line, borderRadius: radii.lg, gap: 10 }]}>
              <View style={styles.rowBetween}>
                <Text style={[typography.subhead, { color: colors.ink }]}>Paid by</Text>
                <Pressable
                  onPress={() => {
                    haptics.selection();
                    setMultiPayer((v) => !v);
                  }}
                >
                  <Text style={[typography.captionMedium, { color: colors.good }]}>
                    {multiPayer ? "Single payer" : "More than one person"}
                  </Text>
                </Pressable>
              </View>

              {!multiPayer ? (
                <View style={styles.wrapRow}>
                  {activeMembers.map((m) => {
                    const active = singlePayer === m.id;
                    return (
                      <Pressable
                        key={m.id}
                        onPress={() => {
                          haptics.selection();
                          setSinglePayer(m.id);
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
                          {m.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              ) : (
                <View style={{ gap: 8 }}>
                  {activeMembers.map((m) => (
                    <View key={m.id} style={styles.rowBetween}>
                      <Text style={[typography.bodyMedium, { color: colors.ink }]}>{m.name}</Text>
                      <View style={styles.smallInputWrap}>
                        <Text style={[typography.monoXs, { color: colors.muted }]}>{symbolOf(group.currency)}</Text>
                        <TextInput
                          value={multiPaidInputs[m.id] ?? ""}
                          onChangeText={(txt) => setMultiPaidInputs((prev) => ({ ...prev, [m.id]: txt }))}
                          keyboardType="decimal-pad"
                          placeholder="0.00"
                          placeholderTextColor={colors.muted}
                          style={[
                            styles.smallNumInput,
                            typography.monoSm,
                            { color: colors.ink, backgroundColor: colors.paper, borderColor: colors.line, borderRadius: radii.sm },
                          ]}
                        />
                      </View>
                    </View>
                  ))}
                  {paidError ? <Text style={[typography.caption, { color: colors.bad }]}>{paidError}</Text> : null}
                </View>
              )}
            </View>

            {/* 5 Split Modes */}
            <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.line, borderRadius: radii.lg, gap: 12 }]}>
              <Text style={[typography.subhead, { color: colors.ink }]}>How to split</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                {(
                  [
                    { id: "itemized", label: `🧾 By items${items.length ? ` (${items.length})` : ""}` },
                    { id: "equal", label: "Equally" },
                    { id: "exact", label: "Exact" },
                    { id: "percent", label: "Percent" },
                    { id: "shares", label: "Shares" },
                  ] as { id: SplitMethod; label: string }[]
                ).map((m) => {
                  const active = method === m.id;
                  return (
                    <Pressable
                      key={m.id}
                      onPress={() => {
                        haptics.selection();
                        setMethod(m.id);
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
                        {m.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              {method === "itemized" ? (
                <View style={{ gap: 10 }}>
                  {/* Non-drinker exclusion bar */}
                  <View style={[styles.warnWell, { backgroundColor: colors.warnSoft, borderRadius: radii.md }]}>
                    <Text style={[typography.captionMedium, { color: colors.warn }]}>
                      🍺 Non-drinkers (excluded from alcohol lines):
                    </Text>
                    <View style={[styles.wrapRow, { marginTop: 6 }]}>
                      {activeMembers.map((m) => {
                        const excluded = nonDrinkers.includes(m.id);
                        return (
                          <Pressable
                            key={m.id}
                            onPress={() => toggleNonDrinker(m.id)}
                            style={[
                              styles.chip,
                              {
                                backgroundColor: excluded ? colors.badSoft : colors.card,
                                borderColor: excluded ? colors.bad : colors.line,
                                borderRadius: radii.pill,
                              },
                            ]}
                          >
                            <Text style={[typography.captionMedium, { color: excluded ? colors.bad : colors.ink }]}>
                              {excluded ? `✕ ${m.name} (No 🍺)` : m.name}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>

                  {items.length === 0 ? (
                    <Pressable
                      onPress={handleLoadSampleItems}
                      style={[styles.sampleBtn, { borderColor: colors.line, backgroundColor: colors.paper, borderRadius: radii.md }]}
                    >
                      <Text style={[typography.subhead, { color: colors.ink }]}>✨ Load sample receipt items</Text>
                    </Pressable>
                  ) : (
                    <View style={{ gap: 8 }}>
                      {items.map((it) => (
                        <View
                          key={it.lineIndex}
                          style={[
                            styles.itemCard,
                            { backgroundColor: colors.paper, borderColor: colors.line, borderRadius: radii.md },
                          ]}
                        >
                          <View style={styles.rowBetween}>
                            <Text style={[typography.bodyMedium, { color: colors.ink, fontWeight: "600", flex: 1 }]}>
                              {it.isDrink ? "🍺 " : ""}
                              {it.qty && it.qty > 1 ? `${it.qty}× ` : ""}
                              {it.description}
                            </Text>
                            <Text style={[typography.monoSm, { color: colors.ink, fontWeight: "700" }]}>
                              {formatMoney(it.verifiedCents, spentCurrency)}
                            </Text>
                          </View>
                          <View style={[styles.wrapRow, { marginTop: 8 }]}>
                            {activeMembers.map((m) => {
                              const claimed = it.members.includes(m.id);
                              return (
                                <Pressable
                                  key={m.id}
                                  onPress={() => toggleItemClaimant(it.lineIndex, m.id)}
                                  style={[
                                    styles.miniChip,
                                    {
                                      backgroundColor: claimed ? colors.ink : colors.card,
                                      borderColor: claimed ? colors.ink : colors.line,
                                      borderRadius: radii.pill,
                                    },
                                  ]}
                                >
                                  <Text style={[typography.caption, { color: claimed ? colors.inkInverse : colors.muted }]}>
                                    {claimed ? "● " : ""}
                                    {m.name}
                                  </Text>
                                </Pressable>
                              );
                            })}
                          </View>
                        </View>
                      ))}

                      {itemizedPreview?.ok ? (
                        <View style={[styles.summaryBox, { backgroundColor: colors.goodSoft, borderRadius: radii.md }]}>
                          <Text style={[typography.captionMedium, { color: colors.good }]}>
                            + Proportional service/VAT &amp; rounding allocated to the cent:
                          </Text>
                          <Text style={[typography.monoXs, { color: colors.ink, marginTop: 4 }]}>
                            {activeMembers
                              .map((m) => `${m.name}: ${formatMoney(itemizedPreview.groupOwed[m.id] ?? 0, group.currency)}`)
                              .join("  ·  ")}
                          </Text>
                        </View>
                      ) : itemizedPreview && !itemizedPreview.ok ? (
                        <Text style={[typography.caption, { color: colors.bad }]}>{itemizedPreview.error}</Text>
                      ) : null}
                    </View>
                  )}
                </View>
              ) : method === "equal" ? (
                <View style={{ gap: 6 }}>
                  {activeMembers.map((m) => {
                    const checked = includedMembers.includes(m.id);
                    const each =
                      checked && groupCents > 0 && includedMembers.length > 0
                        ? formatMoney(Math.round(groupCents / includedMembers.length), group.currency)
                        : "—";
                    return (
                      <Pressable
                        key={m.id}
                        onPress={() => {
                          haptics.selection();
                          setIncludedMembers((prev) =>
                            checked ? prev.filter((id) => id !== m.id) : [...prev, m.id],
                          );
                        }}
                        style={[styles.memberRow, { borderColor: colors.line }]}
                      >
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                          <Ionicons
                            name={checked ? "checkbox" : "square-outline"}
                            size={20}
                            color={checked ? colors.ink : colors.muted}
                          />
                          <Text style={[typography.bodyMedium, { color: colors.ink }]}>{m.name}</Text>
                        </View>
                        <Text style={[typography.monoSm, { color: colors.muted }]}>{each}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              ) : (
                <View style={{ gap: 8 }}>
                  {activeMembers.map((m) => (
                    <View key={m.id} style={styles.rowBetween}>
                      <Text style={[typography.bodyMedium, { color: colors.ink }]}>{m.name}</Text>
                      <View style={styles.smallInputWrap}>
                        <TextInput
                          value={splitInputs[m.id] ?? ""}
                          onChangeText={(txt) => setSplitInputs((prev) => ({ ...prev, [m.id]: txt }))}
                          keyboardType="decimal-pad"
                          placeholder={method === "shares" ? "1" : "0"}
                          placeholderTextColor={colors.muted}
                          style={[
                            styles.smallNumInput,
                            typography.monoSm,
                            { color: colors.ink, backgroundColor: colors.paper, borderColor: colors.line, borderRadius: radii.sm },
                          ]}
                        />
                        <Text style={[typography.monoXs, { color: colors.muted, width: 22 }]}>
                          {method === "percent" ? "%" : method === "shares" ? "×" : ""}
                        </Text>
                      </View>
                    </View>
                  ))}
                </View>
              )}
            </View>
          </ScrollView>

          {/* Sticky Footer */}
          <View
            style={[
              styles.footer,
              {
                backgroundColor: colors.card,
                borderTopColor: colors.line,
                paddingBottom: Math.max(16, insets.bottom),
              },
            ]}
          >
            {submitError ? (
              <Text style={[typography.captionMedium, { color: colors.bad, marginBottom: 8 }]}>{submitError}</Text>
            ) : null}
            <Pressable
              onPress={handleSave}
              disabled={saving}
              style={[
                styles.saveBtn,
                { backgroundColor: colors.ink, borderRadius: radii.md, opacity: saving ? 0.6 : 1 },
              ]}
            >
              <Text style={[typography.subhead, { color: colors.inkInverse }]}>
                {saving
                  ? "Saving…"
                  : `Save · ${formatMoney(groupCents, group.currency)}${
                      spentCurrency !== group.currency && spentCents > 0 ? ` (${formatMoney(spentCents, spentCurrency)})` : ""
                    }`}
              </Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: "flex-end" },
  sheet: { flex: 1, overflow: "hidden" },
  sheetHeader: { paddingTop: 10, paddingHorizontal: 16, paddingBottom: 10, borderBottomWidth: 1 },
  handle: { width: 38, height: 4, borderRadius: 2, alignSelf: "center", marginBottom: 8 },
  headerRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  closeBtn: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  receiptChip: { paddingHorizontal: 12, minHeight: 36, justifyContent: "center" },
  card: { borderWidth: 1, padding: 14 },
  amountRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  currencyPill: { borderWidth: 1, paddingHorizontal: 12, minHeight: 44, justifyContent: "center" },
  fxPill: { paddingHorizontal: 12, minHeight: 34, justifyContent: "center" },
  rateEditRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 8 },
  rateInput: { borderWidth: 1, paddingHorizontal: 10, minHeight: 38, minWidth: 84, textAlign: "center" },
  textField: { borderWidth: 1, paddingHorizontal: 12, minHeight: 48, fontSize: 16 },
  chip: { borderWidth: 1, paddingHorizontal: 12, minHeight: 38, justifyContent: "center" },
  miniChip: { borderWidth: 1, paddingHorizontal: 10, minHeight: 34, justifyContent: "center" },
  wrapRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  rowBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  smallInputWrap: { flexDirection: "row", alignItems: "center", gap: 6 },
  smallNumInput: { borderWidth: 1, minHeight: 40, minWidth: 82, paddingHorizontal: 10, textAlign: "right", fontSize: 16 },
  warnWell: { padding: 10 },
  sampleBtn: { borderWidth: 1, borderStyle: "dashed", minHeight: 48, alignItems: "center", justifyContent: "center" },
  itemCard: { borderWidth: 1, padding: 10 },
  summaryBox: { padding: 10 },
  memberRow: { minHeight: 46, flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderBottomWidth: StyleSheet.hairlineWidth },
  footer: { borderTopWidth: 1, paddingHorizontal: 16, paddingTop: 12 },
  saveBtn: { minHeight: 50, alignItems: "center", justifyContent: "center" },
});
