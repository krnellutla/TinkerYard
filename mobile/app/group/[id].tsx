import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  SectionList,
  Share,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { currencyBreakdown } from "@tallyback/split/lib/analytics";
import { debts, myShare, type Transfer } from "@tallyback/split/lib/balances";
import { formatMoney, formatRate } from "@tallyback/split/lib/money";
import { demoDaysLeftFromExpiry } from "@tallyback/split/lib/demoPolicy";
import { tripLength, tripSummary } from "@tallyback/split/lib/trip";
import { categoryOf, type Expense, type GroupDetail } from "@tallyback/split/lib/types";
import {
  CategoryDonutChart,
  CurrencyExposureCard,
  DailySpendChart,
  MemberPaidVsShareChart,
} from "@/components/Charts";
import { ExpenseFormModal } from "@/components/ExpenseFormModal";
import { ReceiptZoomModal } from "@/components/ReceiptZoomModal";
import { SettleUpModal } from "@/components/SettleUpModal";
import { useApp } from "@/state/AppContext";
import { haptics } from "@/utils/haptics";

type GroupSubTab = "expenses" | "balances" | "totals" | "trip";

function dayLabel(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const diff = Math.round((startToday - d.getTime()) / 86_400_000);
  if (diff === 0) return "Today";
  if (diff === 1) return "Yesterday";
  return d.toLocaleDateString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
    ...(d.getFullYear() !== now.getFullYear() ? { year: "numeric" } : {}),
  });
}

export default function GroupDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { client, billScanEnabled, groupsCache, refreshGroup, refreshAll, setAccountSheetOpen, theme } = useApp();
  const { colors, typography, radii, elevation } = theme;

  const [group, setGroup] = useState<GroupDetail | null>(() => (id ? groupsCache[id] ?? null : null));
  const [loading, setLoading] = useState(!group);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [subTab, setSubTab] = useState<GroupSubTab>("expenses");

  const [expenseFormOpen, setExpenseFormOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [detailExpense, setDetailExpense] = useState<Expense | null>(null);
  const [receiptExpense, setReceiptExpense] = useState<Expense | null>(null);
  const [settleOpen, setSettleOpen] = useState(false);
  const [settleSeed, setSettleSeed] = useState<Transfer | null>(null);
  const [commentText, setCommentText] = useState("");
  const [query, setQuery] = useState("");

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setLoadError(null);
    try {
      const fresh = await refreshGroup(id);
      setGroup(fresh);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Could not load this group.");
    } finally {
      setLoading(false);
    }
  }, [id, refreshGroup]);

  useEffect(() => {
    load();
  }, [load]);

  const reloadAfterMutation = useCallback(async () => {
    if (!id) return;
    const [fresh] = await Promise.all([refreshGroup(id), refreshAll()]);
    setGroup(fresh);
  }, [id, refreshGroup, refreshAll]);

  const liveExpenses = useMemo(
    () => (group?.expenses ?? []).filter((e) => !e.deleted),
    [group?.expenses],
  );

  const nameOf = useCallback(
    (memberId: string) => group?.members.find((m) => m.id === memberId)?.name ?? "Someone",
    [group?.members],
  );

  const filteredExpenses = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return liveExpenses;
    return liveExpenses.filter((e) =>
      [
        e.description,
        e.notes,
        categoryOf(e.category).label,
        ...Object.keys(e.paid).map(nameOf),
        (e.amount / 100).toFixed(2),
      ].some((txt) => txt.toLowerCase().includes(q)),
    );
  }, [liveExpenses, nameOf, query]);

  const sections = useMemo(() => {
    const map = new Map<string, Expense[]>();
    for (const e of filteredExpenses) {
      const arr = map.get(e.date) ?? [];
      arr.push(e);
      map.set(e.date, arr);
    }
    return [...map.entries()]
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([title, data]) => ({ title, data }));
  }, [filteredExpenses]);

  const totalsStats = useMemo(() => {
    if (!group) return { groupTotal: 0, myShareTotal: 0, myPaidTotal: 0 };
    let groupTotal = 0;
    let myShareTotal = 0;
    let myPaidTotal = 0;
    for (const e of liveExpenses) {
      if (e.kind !== "expense") continue;
      groupTotal += e.amount;
      myShareTotal += e.owed[group.meId] ?? 0;
      myPaidTotal += e.paid[group.meId] ?? 0;
    }
    return { groupTotal, myShareTotal, myPaidTotal };
  }, [group, liveExpenses]);

  const activeMembers = useMemo(
    () => (group?.members ?? []).filter((m) => !m.removed),
    [group?.members],
  );

  const settlementText = useMemo(() => {
    if (!group) return "";
    const lines = group.debts.map(
      (t, i) => `${i + 1}. *${nameOf(t.from)}* → *${nameOf(t.to)}*: ${formatMoney(t.amount, group.currency)}`,
    );
    return `🧾 *${group.name}* — TallyBack\n${lines.length ? lines.join("\n") : "Everyone is settled up!"}`;
  }, [group, nameOf]);

  if (!group) {
    return (
      <View style={[styles.loadingCenter, { backgroundColor: colors.paper, paddingHorizontal: 24 }]}>
        {loadError ? (
          <View
            style={[
              styles.errorCard,
              { backgroundColor: colors.card, borderColor: colors.line, borderRadius: radii.lg },
            ]}
          >
            <Ionicons name="alert-circle-outline" size={32} color={colors.bad} />
            <Text style={[typography.cardTitle, { color: colors.ink, textAlign: "center" }]}>
              Couldn&apos;t open group
            </Text>
            <Text style={[typography.caption, { color: colors.muted, textAlign: "center" }]}>{loadError}</Text>
            <View style={{ flexDirection: "row", gap: 10, marginTop: 6, width: "100%" }}>
              <Pressable
                onPress={() => router.back()}
                style={[styles.actionOutline, { borderColor: colors.line, borderRadius: radii.md }]}
              >
                <Text style={[typography.subhead, { color: colors.ink }]}>Back</Text>
              </Pressable>
              <Pressable
                onPress={load}
                style={[styles.actionOutline, { borderColor: colors.ink, backgroundColor: colors.ink, borderRadius: radii.md }]}
              >
                <Text style={[typography.subhead, { color: colors.inkInverse }]}>Retry</Text>
              </Pressable>
            </View>
          </View>
        ) : (
          <ActivityIndicator color={colors.ink} size="large" />
        )}
      </View>
    );
  }

  const myNet = group.balances[group.meId] ?? 0;
  const primaryMyTransfer =
    group.debts.find((t) => t.from === group.meId) ??
    group.debts.find((t) => t.to === group.meId) ??
    null;

  const tripData = group.trip;
  const tSummary = tripData ? tripSummary(tripData, group.expenses) : null;
  const tDays = tripData ? Math.max(1, tripLength(tripData)) : 1;
  const tripFxRate = tripData
    ? currencyBreakdown(group.expenses, group.currency).find((c) => c.currency === tripData.currency)?.avgRate ?? null
    : null;
  const displayedDebts = debts(liveExpenses, group.simplify);

  const handleToggleSimplify = async (val: boolean) => {
    const prevSimplify = group.simplify;
    haptics.selection();
    setGroup((prev) => (prev ? { ...prev, simplify: val, debts: debts(liveExpenses, val) } : prev));
    try {
      await client.updateGroup(group.id, { simplify: val });
      await reloadAfterMutation();
    } catch (err) {
      haptics.error();
      setGroup((prev) => (prev ? { ...prev, simplify: prevSimplify, debts: debts(liveExpenses, prevSimplify) } : prev));
      Alert.alert("Could not update setting", err instanceof Error ? err.message : "Please try again.");
    }
  };

  const handleShareWhatsApp = () => {
    haptics.light();
    const encoded = encodeURIComponent(settlementText);
    Linking.openURL(`https://wa.me/?text=${encoded}`).catch(() => Share.share({ message: settlementText }));
  };

  const handleShareNative = () => {
    haptics.light();
    Share.share({ message: settlementText });
  };

  const handleAddComment = async () => {
    if (!detailExpense || !commentText.trim()) return;
    const text = commentText.trim();
    setCommentText("");
    try {
      await client.addComment(group.id, detailExpense.id, text);
      haptics.success();
      await reloadAfterMutation();
    } catch (err) {
      haptics.error();
      setCommentText(text);
      Alert.alert("Could not post comment", err instanceof Error ? err.message : "Please try again.");
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.paper }]}>
      {/* Sticky Top Header */}
      <View style={[styles.topBar, { paddingTop: insets.top + 6, backgroundColor: colors.paper }]}>
        <Pressable
          onPress={() => {
            haptics.light();
            router.back();
          }}
          style={styles.navBtn}
          accessibilityRole="button"
          accessibilityLabel="Back to groups"
        >
          <Ionicons name="arrow-back" size={22} color={colors.ink} />
        </Pressable>

        <View style={{ flex: 1, alignItems: "center", paddingHorizontal: 6 }}>
          <Text style={[typography.cardTitle, { color: colors.ink }]} numberOfLines={1}>
            {group.name}
          </Text>
          <Text style={[typography.caption, { color: colors.muted }]} numberOfLines={1}>
            {[
              tripData
                ? `${tripData.destination} · ${tripData.start.slice(5)} to ${tripData.end.slice(5)} · ${tripData.currency} → ${group.currency}`
                : `${activeMembers.length} members · ${group.currency}`,
              group.demoExpiresAt ? `Demo · ${demoDaysLeftFromExpiry(group.demoExpiresAt)}d left` : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </Text>
        </View>

        <Pressable
          onPress={() => {
            haptics.light();
            setAccountSheetOpen(true);
          }}
          style={styles.navBtn}
          accessibilityRole="button"
          accessibilityLabel="Group and account settings"
        >
          <Ionicons name="ellipsis-horizontal" size={22} color={colors.ink} />
        </Pressable>
      </View>

      {/* 4-Segment Sub-Tab Bar (Expenses | Balances | Totals | Trip) */}
      <View style={{ paddingHorizontal: 16, paddingBottom: 10 }}>
        <View
          style={[
            styles.subTabTrack,
            { backgroundColor: colors.card, borderColor: colors.line, borderRadius: radii.lg },
          ]}
        >
          {(
            [
              { id: "expenses", label: "Expenses" },
              { id: "balances", label: "Balances" },
              { id: "totals", label: "Totals" },
              { id: "trip", label: "Trip" },
            ] as { id: GroupSubTab; label: string }[]
          ).map((t) => {
            const active = subTab === t.id;
            return (
              <Pressable
                key={t.id}
                onPress={() => {
                  haptics.selection();
                  setSubTab(t.id);
                }}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                style={[
                  styles.subTabBtn,
                  { backgroundColor: active ? colors.ink : "transparent", borderRadius: radii.md },
                ]}
              >
                <Text
                  style={[
                    typography.captionMedium,
                    { color: active ? colors.inkInverse : colors.muted },
                  ]}
                >
                  {t.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* TAB 1: EXPENSES */}
      {subTab === "expenses" ? (
        <SectionList
          sections={sections}
          keyExtractor={(item) => item.id}
          refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={colors.ink} />}
          contentContainerStyle={{
            paddingHorizontal: 16,
            paddingBottom: Math.max(96, insets.bottom + 84),
            gap: 8,
          }}
          ListHeaderComponent={
            <View style={{ marginBottom: 8 }}>
              <View
                style={[
                  styles.heroCard,
                  elevation.card,
                  { backgroundColor: colors.heroSurface, borderRadius: radii.xl },
                ]}
              >
                <View style={styles.heroTopRow}>
                  <Text style={[typography.caption, { color: colors.heroMuted, flex: 1 }]}>Your net balance</Text>

                  <View style={styles.avatarStack} accessibilityLabel={`${activeMembers.length} members`}>
                    {activeMembers.slice(0, 4).map((m, idx) => (
                      <View
                        key={m.id}
                        style={[
                          styles.miniAvatar,
                          {
                            backgroundColor: (group.balances[m.id] ?? 0) > 0 ? "#15803D" : "#35322D",
                            borderColor: colors.heroSurface,
                            marginLeft: idx === 0 ? 0 : -6,
                          },
                        ]}
                      >
                        <Text style={styles.miniAvatarText}>
                          {m.name.slice(0, 2).toUpperCase()}
                        </Text>
                      </View>
                    ))}
                    {activeMembers.length > 4 ? (
                      <View
                        style={[
                          styles.miniAvatar,
                          {
                            backgroundColor: "rgba(255,255,255,0.18)",
                            borderColor: colors.heroSurface,
                            marginLeft: -6,
                          },
                        ]}
                      >
                        <Text style={styles.miniAvatarText}>+{activeMembers.length - 4}</Text>
                      </View>
                    ) : null}
                  </View>
                </View>

                <Text
                  style={[
                    styles.heroCompactBalance,
                    {
                      color: myNet > 0 ? "#4ADE80" : myNet < 0 ? "#FB923C" : colors.heroInk,
                      marginTop: 6,
                    },
                  ]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.72}
                >
                  {myNet > 0
                    ? `Gets back ${formatMoney(myNet, group.currency)}`
                    : myNet < 0
                      ? `You owe ${formatMoney(Math.abs(myNet), group.currency)}`
                      : "Settled up"}
                </Text>

                <View style={{ flexDirection: "row", gap: 8, marginTop: 12 }}>
                  <Pressable
                    onPress={() => {
                      haptics.light();
                      setSettleSeed(primaryMyTransfer);
                      setSettleOpen(true);
                    }}
                    style={[styles.heroBtnLight, { backgroundColor: colors.heroInk, borderRadius: radii.md }]}
                  >
                    <Text style={[typography.captionMedium, { color: colors.heroSurface }]} numberOfLines={1}>
                      {primaryMyTransfer && primaryMyTransfer.from === group.meId
                        ? `Pay ${nameOf(primaryMyTransfer.to)} ${formatMoney(primaryMyTransfer.amount, group.currency)}`
                        : "Settle up"}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      haptics.selection();
                      setSubTab("trip");
                    }}
                    style={[styles.heroBtnDark, { backgroundColor: "rgba(255,255,255,0.12)", borderRadius: radii.md }]}
                  >
                    <Text style={[typography.captionMedium, { color: colors.heroInk }]}>✈️ Trip &amp; FX</Text>
                  </Pressable>
                </View>
              </View>

              {liveExpenses.length > 5 ? (
                <View
                  style={[
                    styles.searchBox,
                    { backgroundColor: colors.card, borderColor: colors.line, borderRadius: radii.md, marginTop: 10 },
                  ]}
                >
                  <Ionicons name="search" size={16} color={colors.muted} />
                  <TextInput
                    value={query}
                    onChangeText={setQuery}
                    placeholder="Search expenses"
                    placeholderTextColor={colors.muted}
                    style={[typography.body, { flex: 1, color: colors.ink, minHeight: 40 }]}
                  />
                  {query ? (
                    <Pressable onPress={() => setQuery("")} hitSlop={8}>
                      <Ionicons name="close-circle" size={16} color={colors.muted} />
                    </Pressable>
                  ) : null}
                </View>
              ) : null}
            </View>
          }
          renderSectionHeader={({ section: { title } }) => (
            <Text style={[typography.micro, { color: colors.muted, marginTop: 8, marginBottom: 4 }]}>
              {dayLabel(title).toUpperCase()}
            </Text>
          )}
          renderItem={({ item }) => {
            const delta = myShare(item, group.meId);
            const cat = categoryOf(item.category);
            const payers = Object.entries(item.paid).filter(([, c]) => c > 0);
            const payerLabel =
              item.kind === "payment"
                ? item.notes || "Settlement transfer"
                : payers.length > 1
                  ? `${payers.length} payers · ${item.original ? `${formatMoney(item.original.amount, item.original.currency)} · ` : ""}${formatMoney(item.amount, group.currency)}`
                  : `${nameOf(payers[0]?.[0] ?? group.meId)} paid ${item.original ? `${formatMoney(item.original.amount, item.original.currency)} → ` : ""}${formatMoney(item.amount, group.currency)}`;

            const deltaColor = delta > 0 ? colors.good : delta < 0 ? colors.bad : colors.muted;
            const deltaLabel =
              item.kind === "payment" ? "payment" : delta > 0 ? "you lent" : delta < 0 ? "borrowed" : "even";

            return (
              <Pressable
                onPress={() => {
                  haptics.light();
                  setDetailExpense(item);
                }}
                style={[
                  styles.expRow,
                  { backgroundColor: colors.card, borderColor: colors.line, borderRadius: radii.lg },
                ]}
              >
                <View style={[styles.expIcon, { backgroundColor: colors.paper, borderRadius: radii.md }]}>
                  <Text style={{ fontSize: 18 }}>{item.kind === "payment" ? "💸" : cat.icon}</Text>
                </View>

                <View style={{ flex: 1, paddingHorizontal: 10 }}>
                  <Text style={[typography.bodyMedium, { color: colors.ink, fontWeight: "600" }]} numberOfLines={2}>
                    {item.description} {item.hasReceipt ? "🧾" : ""}
                  </Text>
                  <Text style={[typography.caption, { color: colors.muted, marginTop: 2 }]} numberOfLines={1}>
                    {payerLabel}
                  </Text>
                </View>

                <View style={{ alignItems: "flex-end" }}>
                  <Text style={[typography.micro, { color: deltaColor }]}>{deltaLabel}</Text>
                  <Text style={[typography.monoSm, { color: deltaColor, fontWeight: "700", marginTop: 1 }]}>
                    {item.kind === "payment"
                      ? formatMoney(item.amount, group.currency)
                      : formatMoney(Math.abs(delta), group.currency)}
                  </Text>
                </View>
              </Pressable>
            );
          }}
        />
      ) : null}

      {/* TAB 2: BALANCES */}
      {subTab === "balances" ? (
        <ScrollView
          refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={colors.ink} />}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: Math.max(32, insets.bottom + 20), gap: 14 }}
        >
          {/* Net Standings */}
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.line, borderRadius: radii.lg }]}>
            <View style={[styles.rowBetween, { marginBottom: 10 }]}>
              <Text style={[typography.h2, { color: colors.ink }]}>Net standings</Text>
              <View style={[styles.pillTag, { backgroundColor: colors.goodSoft, borderRadius: radii.pill }]}>
                <Text style={[typography.micro, { color: colors.good }]}>Zero-sum verified</Text>
              </View>
            </View>
            {activeMembers.map((m, idx) => {
              const bal = group.balances[m.id] ?? 0;
              const balColor = bal > 0 ? colors.good : bal < 0 ? colors.bad : colors.muted;
              return (
                <View
                  key={m.id}
                  style={[
                    styles.memberBalanceRow,
                    idx > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
                  ]}
                >
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                    <View
                      style={[
                        styles.standAvatar,
                        { backgroundColor: bal > 0 ? colors.goodSoft : colors.chipBg },
                      ]}
                    >
                      <Text style={[typography.captionMedium, { color: bal > 0 ? colors.good : colors.ink }]}>
                        {m.name.slice(0, 2).toUpperCase()}
                      </Text>
                    </View>
                    <View>
                      <Text style={[typography.bodyMedium, { color: colors.ink, fontWeight: "600" }]}>{m.name}</Text>
                      <Text style={[typography.caption, { color: colors.muted }]}>
                        {bal > 0 ? "gets back" : bal < 0 ? "owes" : "settled up"}
                      </Text>
                    </View>
                  </View>
                  <Text style={[typography.monoSm, { color: balColor, fontWeight: "700" }]}>
                    {bal > 0 ? "+" : bal < 0 ? "−" : ""}
                    {formatMoney(Math.abs(bal), group.currency)}
                  </Text>
                </View>
              );
            })}
          </View>

          {/* Simplify Toggle */}
          <View
            style={[
              styles.card,
              styles.rowBetween,
              { backgroundColor: colors.card, borderColor: colors.line, borderRadius: radii.lg },
            ]}
          >
            <View style={{ flex: 1, paddingRight: 10 }}>
              <Text style={[typography.bodyMedium, { color: colors.ink, fontWeight: "600" }]}>Simplify debts</Text>
              <Text style={[typography.caption, { color: colors.muted }]}>
                {group.simplify
                  ? `Fewest payments (${displayedDebts.length} transfers)`
                  : `Pairwise debts (${displayedDebts.length} transfers)`}
              </Text>
            </View>
            <Switch
              value={group.simplify}
              onValueChange={handleToggleSimplify}
              trackColor={{ false: colors.line, true: colors.good }}
            />
          </View>

          {/* Suggested Transfers */}
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.line, borderRadius: radii.lg }]}>
            <Text style={[typography.h2, { color: colors.ink, marginBottom: 10 }]}>How to settle</Text>
            {displayedDebts.length === 0 ? (
              <Text style={[typography.bodyMedium, { color: colors.good }]}>Everyone is settled up!</Text>
            ) : (
              displayedDebts.map((t, idx) => (
                <View
                  key={`${t.from}-${t.to}`}
                  style={[
                    styles.transferRow,
                    idx > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
                  ]}
                >
                  <View style={{ flex: 1, paddingRight: 10 }}>
                    <Text style={[typography.bodyMedium, { color: colors.ink, fontWeight: "600" }]}>
                      {nameOf(t.from)} → {nameOf(t.to)}
                    </Text>
                    <Text style={[typography.kpiValue, { color: t.from === group.meId ? colors.bad : colors.ink }]}>
                      {formatMoney(t.amount, group.currency)}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => {
                      haptics.light();
                      setSettleSeed(t);
                      setSettleOpen(true);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel="Settle up"
                    style={[styles.recordBtn, { backgroundColor: colors.ink, borderRadius: radii.md }]}
                  >
                    <Text style={[typography.captionMedium, { color: colors.inkInverse }]}>Settle up</Text>
                  </Pressable>
                </View>
              ))
            )}
          </View>

          {/* 1-Tap WhatsApp Tally */}
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.line, borderRadius: radii.lg, gap: 10 }]}>
            <View style={styles.rowBetween}>
              <Text style={[typography.h2, { color: colors.ink }]}>Send settlement summary</Text>
              <View style={[styles.pillTag, { backgroundColor: colors.goodSoft, borderRadius: radii.pill }]}>
                <Text style={[typography.micro, { color: colors.good }]}>1-tap</Text>
              </View>
            </View>
            <View style={[styles.waPreview, { backgroundColor: colors.paper, borderRadius: radii.md }]}>
              <Text style={[typography.monoXs, { color: colors.muted }]}>{settlementText}</Text>
            </View>
            <View style={{ flexDirection: "row", gap: 8 }}>
              <Pressable onPress={handleShareWhatsApp} style={[styles.waShareBtn, { backgroundColor: colors.wa, borderRadius: radii.md }]}>
                <Text style={[typography.subhead, { color: colors.waInk }]}>💬 Share on WhatsApp</Text>
              </Pressable>
              <Pressable
                onPress={handleShareNative}
                style={[styles.copyBtn, { backgroundColor: colors.paper, borderColor: colors.line, borderRadius: radii.md }]}
              >
                <Text style={[typography.subhead, { color: colors.ink }]}>Share</Text>
              </Pressable>
            </View>
          </View>
        </ScrollView>
      ) : null}

      {/* TAB 3: TOTALS (3 KPIs + Category Donut + Paid vs Fair Share) */}
      {subTab === "totals" ? (
        <ScrollView
          refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={colors.ink} />}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: Math.max(32, insets.bottom + 20), gap: 14 }}
        >
          <View style={{ flexDirection: "row", gap: 8 }}>
            {[
              { label: "Group total", value: totalsStats.groupTotal },
              { label: "Your share", value: totalsStats.myShareTotal },
              { label: "You paid", value: totalsStats.myPaidTotal },
            ].map((kpi) => (
              <View
                key={kpi.label}
                style={[
                  styles.kpiTile,
                  { backgroundColor: colors.card, borderColor: colors.line, borderRadius: radii.lg },
                ]}
              >
                <Text style={[typography.caption, { color: colors.muted }]}>{kpi.label}</Text>
                <Text
                  style={[typography.kpiValue, { color: colors.ink, marginTop: 4 }]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.78}
                >
                  {formatMoney(kpi.value, group.currency)}
                </Text>
              </View>
            ))}
          </View>

          <CategoryDonutChart expenses={group.expenses} currency={group.currency} />
          <MemberPaidVsShareChart expenses={group.expenses} members={group.members} currency={group.currency} />
        </ScrollView>
      ) : null}

      {/* TAB 4: DEDICATED TRIP TAB (Trip Header + Burn KPIs + Currency Exposure + Daily Spend) */}
      {subTab === "trip" ? (
        <ScrollView
          refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={colors.ink} />}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: Math.max(32, insets.bottom + 20), gap: 14 }}
        >
          <View style={[styles.heroCard, elevation.card, { backgroundColor: colors.heroSurface, borderRadius: radii.xl }]}>
            <View style={styles.rowBetween}>
              <View>
                <Text style={[typography.micro, { color: colors.heroMuted }]}>TRIP OVERVIEW</Text>
                <Text style={[typography.h2, { color: colors.heroInk, marginTop: 2 }]}>
                  ✈️ {tripData?.destination ?? group.name}
                </Text>
                <Text style={[typography.caption, { color: colors.heroMuted, marginTop: 2 }]}>
                  {tripData
                    ? `${tripData.start} to ${tripData.end} · ${tDays} days · ${activeMembers.length} friends`
                    : `${activeMembers.length} friends · All-time group`}
                </Text>
              </View>
            </View>

            <View style={[styles.rowBetween, { marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.heroLine }]}>
              <Text
                style={[typography.heroBalance, { color: colors.heroInk, flex: 1 }]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.75}
              >
                {formatMoney(tSummary?.total ?? totalsStats.groupTotal, group.currency)}
              </Text>
              {tripData && tripData.currency !== group.currency && tripFxRate !== null ? (
                <View style={[styles.pillTag, { backgroundColor: colors.goodSoft, borderRadius: radii.pill }]}>
                  <Text style={[typography.monoXs, { color: colors.good, fontWeight: "700" }]}>
                    {formatRate(tripFxRate, tripData.currency, group.currency)}
                  </Text>
                </View>
              ) : null}
            </View>
          </View>

          {/* 2-Column Burn Strip */}
          <View style={{ flexDirection: "row", gap: 8 }}>
            <View style={[styles.kpiTile, { backgroundColor: colors.card, borderColor: colors.line, borderRadius: radii.lg }]}>
              <Text style={[typography.caption, { color: colors.muted }]}>Per-person avg</Text>
              <Text
                style={[typography.kpiValue, { color: colors.ink, marginTop: 4 }]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.75}
              >
                {formatMoney(
                  Math.round((tSummary?.total ?? totalsStats.groupTotal) / Math.max(1, activeMembers.length)),
                  group.currency,
                )}
              </Text>
            </View>
            <View style={[styles.kpiTile, { backgroundColor: colors.card, borderColor: colors.line, borderRadius: radii.lg }]}>
              <Text style={[typography.caption, { color: colors.muted }]}>Daily avg</Text>
              <Text
                style={[typography.kpiValue, { color: colors.ink, marginTop: 4 }]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.75}
              >
                {formatMoney(tSummary?.perDay ?? totalsStats.groupTotal, group.currency)}
              </Text>
            </View>
          </View>

          <CurrencyExposureCard expenses={group.expenses} currency={group.currency} />
          <DailySpendChart expenses={group.expenses} currency={group.currency} />

          <Pressable
            onPress={() => {
              haptics.light();
              const msg = `✈️ ${tripData?.destination ?? group.name} Trip Summary\nTotal: ${formatMoney(tSummary?.total ?? totalsStats.groupTotal, group.currency)} (${tDays} days)\n${settlementText}`;
              Share.share({ message: msg });
            }}
            style={[
              styles.wrapBtn,
              { backgroundColor: colors.card, borderColor: colors.line, borderRadius: radii.md },
            ]}
          >
            <Text style={[typography.subhead, { color: colors.ink }]}>💬 Share Trip Wrap</Text>
          </Pressable>
        </ScrollView>
      ) : null}

      {/* Floating Thumb-Zone Action Bar (Hidden when not on Expenses tab) */}
      {subTab === "expenses" ? (
        <View
          style={[
            styles.fabRow,
            { bottom: Math.max(18, insets.bottom + 12) },
          ]}
          pointerEvents="box-none"
        >
          {billScanEnabled ? (
            <Pressable
              onPress={() => {
                haptics.light();
                router.push("/(tabs)/bills");
              }}
              accessibilityRole="button"
              accessibilityLabel="Scan receipt"
              style={[
                styles.fab,
                elevation.fab,
                { backgroundColor: colors.card, borderColor: colors.line, borderWidth: 1 },
              ]}
            >
              <Ionicons name="camera" size={22} color={colors.ink} />
            </Pressable>
          ) : null}

          <Pressable
            onPress={() => {
              haptics.light();
              setEditingExpense(null);
              setExpenseFormOpen(true);
            }}
            accessibilityRole="button"
            accessibilityLabel="Add expense"
            style={[styles.fab, elevation.fab, { backgroundColor: colors.ink }]}
          >
            <Ionicons name="add" size={26} color={colors.inkInverse} />
          </Pressable>
        </View>
      ) : null}

      {/* Expense Detail Sheet (with Comments, Receipt Trigger & Edit) */}
      <Modal
        visible={detailExpense !== null}
        animationType="slide"
        transparent
        onRequestClose={() => setDetailExpense(null)}
      >
        <View style={[styles.detailBackdrop, { backgroundColor: colors.scrim }]}>
          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : "height"}
            style={[
              styles.detailSheet,
              {
                backgroundColor: colors.card,
                borderTopLeftRadius: radii.sheet,
                borderTopRightRadius: radii.sheet,
                paddingBottom: Math.max(16, insets.bottom),
              },
            ]}
          >
            {detailExpense ? (
              <>
                <View style={[styles.handle, { backgroundColor: colors.line }]} />
                <View style={styles.rowBetween}>
                  <Text style={[typography.h2, { color: colors.ink, flex: 1 }]} numberOfLines={2}>
                    {detailExpense.description}
                  </Text>
                  <Pressable onPress={() => setDetailExpense(null)} style={styles.navBtn}>
                    <Ionicons name="close" size={22} color={colors.ink} />
                  </Pressable>
                </View>

                <ScrollView contentContainerStyle={{ gap: 12, paddingTop: 8, paddingBottom: 12 }}>
                  <View style={[styles.amountWell, { backgroundColor: colors.paper, borderRadius: radii.lg }]}>
                    <Text style={[typography.heroBalance, { color: colors.ink }]}>
                      {formatMoney(detailExpense.amount, group.currency)}
                    </Text>
                    {detailExpense.original ? (
                      <Text style={[typography.monoXs, { color: colors.good, marginTop: 4 }]}>
                        {formatMoney(detailExpense.original.amount, detailExpense.original.currency)} ·{" "}
                        {formatRate(detailExpense.original.rate, detailExpense.original.currency, group.currency)}
                      </Text>
                    ) : null}
                    <Text style={[typography.caption, { color: colors.muted, marginTop: 4 }]}>
                      {detailExpense.date} · {categoryOf(detailExpense.category).label}
                    </Text>
                    {detailExpense.notes ? (
                      <Text style={[typography.caption, { color: colors.ink, marginTop: 6 }]}>
                        {detailExpense.notes}
                      </Text>
                    ) : null}
                  </View>

                  {detailExpense.hasReceipt ? (
                    <Pressable
                      onPress={() => {
                        haptics.light();
                        const target = detailExpense;
                        setDetailExpense(null);
                        setReceiptExpense(target);
                      }}
                      style={[
                        styles.receiptBtn,
                        { backgroundColor: colors.goodSoft, borderColor: colors.good, borderRadius: radii.md },
                      ]}
                    >
                      <Ionicons name="receipt-outline" size={18} color={colors.good} />
                      <Text style={[typography.subhead, { color: colors.good }]}>
                        Open Thermal / Photo Receipt
                      </Text>
                    </Pressable>
                  ) : null}

                  <View style={{ gap: 6 }}>
                    <Text style={[typography.micro, { color: colors.muted }]}>BREAKDOWN</Text>
                    {Object.entries(detailExpense.owed).map(([mid, cents]) => (
                      <View key={mid} style={styles.rowBetween}>
                        <Text style={[typography.bodyMedium, { color: colors.ink }]}>{nameOf(mid)}</Text>
                        <Text style={[typography.monoSm, { color: colors.ink }]}>
                          owes {formatMoney(cents, group.currency)}
                        </Text>
                      </View>
                    ))}
                  </View>

                  {/* Comments */}
                  <View style={{ gap: 6, marginTop: 6 }}>
                    <Text style={[typography.micro, { color: colors.muted }]}>COMMENTS</Text>
                    {group.comments
                      .filter((c) => c.expenseId === detailExpense.id)
                      .map((c) => (
                        <View key={c.id} style={[styles.commentBox, { backgroundColor: colors.paper, borderRadius: radii.md }]}>
                          <Text style={[typography.captionMedium, { color: colors.ink }]}>{c.author}</Text>
                          <Text style={[typography.caption, { color: colors.muted, marginTop: 2 }]}>{c.body}</Text>
                        </View>
                      ))}

                    <View style={{ flexDirection: "row", gap: 8, marginTop: 4 }}>
                      <TextInput
                        value={commentText}
                        onChangeText={setCommentText}
                        placeholder="Add a comment…"
                        placeholderTextColor={colors.muted}
                        style={[
                          styles.commentInput,
                          typography.body,
                          { color: colors.ink, backgroundColor: colors.paper, borderColor: colors.line, borderRadius: radii.md },
                        ]}
                      />
                      <Pressable
                        onPress={handleAddComment}
                        style={[styles.postBtn, { backgroundColor: colors.ink, borderRadius: radii.md }]}
                      >
                        <Text style={[typography.captionMedium, { color: colors.inkInverse }]}>Post</Text>
                      </Pressable>
                    </View>
                  </View>

                  {detailExpense.kind === "expense" ? (
                    <View style={{ flexDirection: "row", gap: 8, marginTop: 6 }}>
                      <Pressable
                        onPress={() => {
                          const target = detailExpense;
                          setDetailExpense(null);
                          setEditingExpense(target);
                          setExpenseFormOpen(true);
                        }}
                        style={[styles.actionOutline, { borderColor: colors.line, borderRadius: radii.md }]}
                      >
                        <Text style={[typography.subhead, { color: colors.ink }]}>Edit</Text>
                      </Pressable>
                      <Pressable
                        onPress={() => {
                          const target = detailExpense;
                          Alert.alert("Delete expense?", `Remove "${target.description}" from this group?`, [
                            { text: "Cancel", style: "cancel" },
                            {
                              text: "Delete",
                              style: "destructive",
                              onPress: async () => {
                                try {
                                  await client.deleteEntry(group.id, target.id);
                                  haptics.medium();
                                  setDetailExpense(null);
                                  await reloadAfterMutation();
                                } catch (err) {
                                  haptics.error();
                                  Alert.alert(
                                    "Could not delete expense",
                                    err instanceof Error ? err.message : "Please try again.",
                                  );
                                }
                              },
                            },
                          ]);
                        }}
                        style={[styles.actionOutline, { borderColor: colors.bad, backgroundColor: colors.badSoft, borderRadius: radii.md }]}
                      >
                        <Text style={[typography.subhead, { color: colors.bad }]}>Delete</Text>
                      </Pressable>
                    </View>
                  ) : null}
                </ScrollView>
              </>
            ) : null}
          </KeyboardAvoidingView>
        </View>
      </Modal>

      <ExpenseFormModal
        visible={expenseFormOpen}
        onClose={() => setExpenseFormOpen(false)}
        group={group}
        initialExpense={editingExpense}
        onSaved={reloadAfterMutation}
        onOpenReceipt={(e) => {
          setExpenseFormOpen(false);
          setReceiptExpense(e);
        }}
      />

      <SettleUpModal
        visible={settleOpen}
        onClose={() => setSettleOpen(false)}
        group={group}
        initialTransfer={settleSeed}
        onSaved={reloadAfterMutation}
      />

      {receiptExpense ? (
        <ReceiptZoomModal
          visible={receiptExpense !== null}
          onClose={() => setReceiptExpense(null)}
          groupId={group.id}
          expenseId={receiptExpense.id}
          title={receiptExpense.description}
          original={receiptExpense.original}
          groupCurrency={group.currency}
          groupAmountCents={receiptExpense.amount}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  loadingCenter: { flex: 1, alignItems: "center", justifyContent: "center" },
  errorCard: {
    width: "100%",
    borderWidth: 1,
    padding: 20,
    alignItems: "center",
    gap: 10,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 10,
    paddingBottom: 8,
  },
  navBtn: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  subTabTrack: {
    flexDirection: "row",
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  subTabBtn: {
    flex: 1,
    minHeight: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  heroCard: {
    padding: 14,
  },
  heroTopRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 8,
  },
  heroCompactBalance: {
    fontSize: 24,
    lineHeight: 30,
    fontWeight: "700",
    letterSpacing: -0.5,
    fontVariant: ["tabular-nums"],
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  avatarStack: {
    flexDirection: "row",
    alignItems: "center",
    flexShrink: 0,
  },
  miniAvatar: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  miniAvatarText: {
    fontSize: 9,
    lineHeight: 11,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  heroBtnLight: {
    flex: 1,
    minHeight: 38,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
  },
  heroBtnDark: {
    minHeight: 38,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    paddingHorizontal: 12,
    minHeight: 44,
  },
  expRow: {
    borderWidth: 1,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    minHeight: 66,
  },
  expIcon: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  card: {
    borderWidth: 1,
    padding: 16,
  },
  pillTag: {
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  memberBalanceRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 10,
  },
  standAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  transferRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 10,
  },
  recordBtn: {
    minHeight: 38,
    paddingHorizontal: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  waPreview: {
    padding: 12,
  },
  waShareBtn: {
    flex: 1.4,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  copyBtn: {
    flex: 1,
    minHeight: 48,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  kpiTile: {
    flex: 1,
    borderWidth: 1,
    padding: 12,
    minHeight: 72,
  },
  wrapBtn: {
    minHeight: 48,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  fabRow: {
    position: "absolute",
    right: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  fab: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  detailBackdrop: {
    flex: 1,
    justifyContent: "flex-end",
  },
  detailSheet: {
    maxHeight: "86%",
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  handle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    alignSelf: "center",
    marginBottom: 8,
  },
  amountWell: {
    padding: 14,
    alignItems: "center",
  },
  receiptBtn: {
    minHeight: 46,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  commentBox: {
    padding: 10,
  },
  commentInput: {
    flex: 1,
    minHeight: 44,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 16,
  },
  postBtn: {
    minHeight: 44,
    paddingHorizontal: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  actionOutline: {
    flex: 1,
    minHeight: 46,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
