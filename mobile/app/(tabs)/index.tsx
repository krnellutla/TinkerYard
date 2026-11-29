import React, { useMemo, useState } from "react";
import { Alert, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { formatMoney } from "@tallyback/split/lib/money";
import { demoDaysLeftFromExpiry } from "@tallyback/split/lib/demoPolicy";
import { kindOf } from "@tallyback/split/lib/types";
import { NewGroupModal } from "@/components/NewGroupModal";
import { TabHeader } from "@/components/TabHeader";
import { useApp } from "@/state/AppContext";
import { haptics } from "@/utils/haptics";

export default function SplitHomeScreen() {
  const router = useRouter();
  const {
    mode,
    billScanEnabled,
    splitSubTab,
    setSplitSubTab,
    dashboard,
    activity,
    groupsCache,
    loading,
    error,
    clearError,
    refreshAll,
    loadOrResetDemo,
    theme,
  } = useApp();
  const { colors, typography, radii, elevation } = theme;
  const [newGroupOpen, setNewGroupOpen] = useState(false);

  const primaryTotals = useMemo(() => {
    const entries = Object.entries(dashboard?.totals ?? {});
    if (!entries.length) return { currency: "SGD", owe: 0, owed: 0, net: 0 };
    const [currency, vals] = entries[0];
    return { currency, owe: vals.owe, owed: vals.owed, net: vals.owed - vals.owe };
  }, [dashboard]);

  const activeSubView = billScanEnabled ? splitSubTab : "groups";

  const handleLoadDemo = async () => {
    try {
      haptics.success();
      const id = await loadOrResetDemo();
      router.push(`/group/${id}`);
    } catch (err) {
      haptics.error();
      Alert.alert("Could not load demo", err instanceof Error ? err.message : "Please try again.");
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.paper }]}>
      <TabHeader onNewGroup={() => setNewGroupOpen(true)} />

      <FlatList
        data={
          activeSubView === "groups"
            ? dashboard?.groups ?? []
            : []
        }
        keyExtractor={(item) => item.id}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={refreshAll} tintColor={colors.ink} />}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 28, gap: 12 }}
        ListHeaderComponent={
          <View style={{ gap: 12 }}>
            {mode === "demo" ? (
              <View
                style={[
                  styles.bannerCard,
                  { backgroundColor: colors.warnSoft, borderColor: colors.warn, borderRadius: radii.lg },
                ]}
              >
                <View style={{ flex: 1, paddingRight: 8 }}>
                  <Text style={[typography.captionMedium, { color: colors.ink }]}>
                    Offline Demo · Local preview only
                  </Text>
                  <Text style={[typography.caption, { color: colors.muted, marginTop: 1 }]}>
                    Sign in with your invited email to sync trips with friends.
                  </Text>
                </View>
                <Pressable
                  onPress={() => {
                    haptics.light();
                    router.push("/sign-in");
                  }}
                  style={[styles.bannerBtn, { backgroundColor: colors.ink, borderRadius: radii.pill }]}
                >
                  <Text style={[typography.captionMedium, { color: colors.inkInverse }]}>Sign in</Text>
                </Pressable>
              </View>
            ) : null}

            {error ? (
              <View
                style={[
                  styles.bannerCard,
                  { backgroundColor: colors.badSoft, borderColor: colors.bad, borderRadius: radii.lg },
                ]}
              >
                <Text style={[typography.captionMedium, { color: colors.bad, flex: 1, paddingRight: 8 }]}>
                  {error}
                </Text>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <Pressable
                    onPress={() => {
                      haptics.light();
                      refreshAll();
                    }}
                    style={[styles.bannerBtn, { backgroundColor: colors.bad, borderRadius: radii.pill }]}
                  >
                    <Text style={[typography.captionMedium, { color: "#FFFFFF" }]}>Retry</Text>
                  </Pressable>
                  <Pressable onPress={clearError} hitSlop={8} accessibilityLabel="Dismiss error">
                    <Ionicons name="close" size={18} color={colors.bad} />
                  </Pressable>
                </View>
              </View>
            ) : null}

            {/* Compact Icon-Only Sub-Nav when ENABLE_BILL_SCAN = true (saves vertical reading space) */}
            {billScanEnabled ? (
              <View
                style={[
                  styles.iconSubNav,
                  { backgroundColor: colors.card, borderColor: colors.line, borderRadius: radii.lg },
                ]}
              >
                {(
                  [
                    { key: "groups", icon: "albums-outline", activeIcon: "albums", label: "Groups" },
                    { key: "friends", icon: "people-outline", activeIcon: "people", label: "Friends" },
                    { key: "activity", icon: "flash-outline", activeIcon: "flash", label: "Activity" },
                  ] as const
                ).map((item) => {
                  const active = splitSubTab === item.key;
                  return (
                    <Pressable
                      key={item.key}
                      onPress={() => {
                        haptics.selection();
                        setSplitSubTab(item.key);
                      }}
                      accessibilityRole="tab"
                      accessibilityLabel={item.label}
                      accessibilityState={{ selected: active }}
                      style={[
                        styles.iconSubBtn,
                        { backgroundColor: active ? colors.ink : "transparent", borderRadius: radii.md },
                      ]}
                    >
                      <Ionicons
                        name={active ? item.activeIcon : item.icon}
                        size={19}
                        color={active ? colors.inkInverse : colors.muted}
                      />
                    </Pressable>
                  );
                })}
              </View>
            ) : null}

            {/* Hero Overall Balance Card */}
            <View
              style={[
                styles.heroCard,
                elevation.card,
                { backgroundColor: colors.heroSurface, borderRadius: radii.xl },
              ]}
            >
              <View style={styles.rowBetween}>
                <Text style={[typography.caption, { color: colors.heroMuted }]}>Overall standing</Text>
                <View style={[styles.badgePill, { backgroundColor: "rgba(255,255,255,0.12)", borderRadius: radii.pill }]}>
                  <Text style={[typography.micro, { color: colors.heroInk }]}>{primaryTotals.currency} BASE</Text>
                </View>
              </View>

              <View style={[styles.rowBetween, { marginTop: 8, alignItems: "flex-end" }]}>
                <View>
                  <Text style={[typography.caption, { color: colors.heroMuted }]}>
                    {primaryTotals.net >= 0 ? "You are owed" : "Overall you owe"}
                  </Text>
                  <Text
                    style={[
                      typography.heroBalance,
                      {
                        color: primaryTotals.net > 0 ? "#4ADE80" : primaryTotals.net < 0 ? "#FB923C" : colors.heroInk,
                        marginTop: 2,
                      },
                    ]}
                  >
                    {formatMoney(Math.abs(primaryTotals.net), primaryTotals.currency)}
                  </Text>
                </View>

                <View style={{ alignItems: "flex-end", gap: 3 }}>
                  <Text style={[typography.monoXs, { color: colors.heroMuted }]}>
                    owed <Text style={{ color: "#4ADE80", fontWeight: "700" }}>{formatMoney(primaryTotals.owed, primaryTotals.currency)}</Text>
                  </Text>
                  <Text style={[typography.monoXs, { color: colors.heroMuted }]}>
                    you owe <Text style={{ color: "#FB923C", fontWeight: "700" }}>{formatMoney(primaryTotals.owe, primaryTotals.currency)}</Text>
                  </Text>
                </View>
              </View>
            </View>

            {/* Inline Friends view when Flag On */}
            {billScanEnabled && activeSubView === "friends" ? (
              <View style={[styles.listCard, { backgroundColor: colors.card, borderColor: colors.line, borderRadius: radii.lg }]}>
                {(dashboard?.friends ?? []).map((f, idx) => {
                  const [cur, amt] = Object.entries(f.balances)[0] ?? ["SGD", 0];
                  return (
                    <Pressable
                      key={f.key}
                      onPress={() => {
                        const gid = f.groups[0]?.groupId;
                        if (gid) router.push(`/group/${gid}`);
                      }}
                      style={[
                        styles.inlineRow,
                        idx > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
                      ]}
                    >
                      <View>
                        <Text style={[typography.bodyMedium, { color: colors.ink, fontWeight: "600" }]}>{f.name}</Text>
                        <Text style={[typography.caption, { color: colors.muted }]}>
                          {f.groups.map((g) => g.groupName).join(", ") || "Settled up"}
                        </Text>
                      </View>
                      <Text
                        style={[
                          typography.monoSm,
                          {
                            color: amt > 0 ? colors.good : amt < 0 ? colors.bad : colors.muted,
                            fontWeight: "700",
                          },
                        ]}
                      >
                        {amt === 0 ? "settled" : `${amt > 0 ? "+" : "−"}${formatMoney(Math.abs(amt), cur)}`}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}

            {/* Inline Activity view when Flag On */}
            {billScanEnabled && activeSubView === "activity" ? (
              <View style={[styles.listCard, { backgroundColor: colors.card, borderColor: colors.line, borderRadius: radii.lg }]}>
                {activity.map((a, idx) => (
                  <Pressable
                    key={a.id}
                    onPress={() => router.push(`/group/${a.groupId}`)}
                    style={[
                      styles.inlineRow,
                      idx > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
                    ]}
                  >
                    <View style={{ flex: 1, paddingRight: 8 }}>
                      <Text style={[typography.bodyMedium, { color: colors.ink, fontWeight: "600" }]}>{a.text}</Text>
                      <Text style={[typography.caption, { color: colors.muted, marginTop: 2 }]}>
                        {a.groupName} · {a.createdAt.slice(0, 10)}
                      </Text>
                    </View>
                    <Ionicons name="chevron-forward" size={16} color={colors.muted} />
                  </Pressable>
                ))}
              </View>
            ) : null}
          </View>
        }
        renderItem={({ item }) => {
          const meta = kindOf(item.kind);
          const cached = groupsCache[item.id];
          const fxLabel = cached?.trip?.currency
            ? `${item.currency} ↔ ${cached.trip.currency}`
            : item.id === "demo-bkk-2026"
              ? "SGD ↔ THB"
              : null;
          const receiptCount = cached?.expenses.filter((e) => !e.deleted && e.hasReceipt).length ?? (item.id === "demo-bkk-2026" ? 3 : 0);
          const balColor = item.myBalance > 0 ? colors.good : item.myBalance < 0 ? colors.bad : colors.muted;
          const balLabel = item.myBalance > 0 ? "gets back" : item.myBalance < 0 ? "you owe" : "settled up";

          return (
            <Pressable
              onPress={() => {
                haptics.light();
                router.push(`/group/${item.id}`);
              }}
              style={[
                styles.groupCard,
                elevation.card,
                { backgroundColor: colors.card, borderColor: colors.line, borderRadius: radii.lg },
              ]}
            >
              <View style={styles.groupTop}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 12, flex: 1 }}>
                  <View style={[styles.groupIcon, { backgroundColor: colors.paper, borderRadius: radii.md }]}>
                    <Text style={{ fontSize: 20 }}>{meta.icon}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[typography.cardTitle, { color: colors.ink }]} numberOfLines={1}>
                      {item.name}
                    </Text>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 3, flexWrap: "wrap" }}>
                      <Text style={[typography.caption, { color: colors.muted }]}>
                        {item.members} members · {item.currency}
                      </Text>
                      {fxLabel ? (
                        <View style={[styles.fxTag, { backgroundColor: colors.chipBg, borderRadius: radii.xs }]}>
                          <Text style={[typography.micro, { color: colors.ink }]}>{fxLabel}</Text>
                        </View>
                      ) : null}
                      {item.demoExpiresAt ? (
                        <View style={[styles.fxTag, { backgroundColor: colors.warnSoft, borderRadius: radii.xs }]}>
                          <Text style={[typography.micro, { color: colors.warn }]}>
                            Demo · {demoDaysLeftFromExpiry(item.demoExpiresAt)}d left
                          </Text>
                        </View>
                      ) : null}
                    </View>
                  </View>
                </View>

                <View style={{ alignItems: "flex-end" }}>
                  <Text style={[typography.micro, { color: balColor }]}>{balLabel}</Text>
                  {item.myBalance !== 0 ? (
                    <Text style={[typography.kpiValue, { color: balColor, marginTop: 1 }]}>
                      {formatMoney(Math.abs(item.myBalance), item.currency)}
                    </Text>
                  ) : null}
                </View>
              </View>

              {receiptCount > 0 ? (
                <View style={[styles.groupFoot, { borderTopColor: colors.line }]}>
                  <Text style={[typography.caption, { color: colors.muted }]}>
                    {receiptCount} attached receipts 🧾
                  </Text>
                  <Text style={[typography.captionMedium, { color: colors.ink }]}>Open ›</Text>
                </View>
              ) : null}
            </Pressable>
          );
        }}
        ListEmptyComponent={
          activeSubView === "groups" && !loading ? (
            <View
              style={[
                styles.emptyCard,
                { backgroundColor: colors.card, borderColor: colors.line, borderRadius: radii.lg },
              ]}
            >
              <Text style={[typography.cardTitle, { color: colors.ink }]}>No groups yet</Text>
              <Text style={[typography.caption, { color: colors.muted, textAlign: "center", marginTop: 4 }]}>
                Start a trip or shared house ledger, or load the Bangkok demo to explore first.
              </Text>
              <View style={{ flexDirection: "row", gap: 8, marginTop: 12 }}>
                <Pressable
                  onPress={() => {
                    haptics.light();
                    setNewGroupOpen(true);
                  }}
                  style={[styles.emptyBtn, { backgroundColor: colors.ink, borderRadius: radii.md }]}
                >
                  <Text style={[typography.captionMedium, { color: colors.inkInverse }]}>+ New Group</Text>
                </Pressable>
                <Pressable
                  onPress={handleLoadDemo}
                  style={[
                    styles.emptyBtn,
                    { backgroundColor: colors.paper, borderColor: colors.line, borderWidth: 1, borderRadius: radii.md },
                  ]}
                >
                  <Text style={[typography.captionMedium, { color: colors.ink }]}>Load Bangkok Demo</Text>
                </Pressable>
              </View>
            </View>
          ) : null
        }
        ListFooterComponent={
          activeSubView === "groups" ? (
            <View style={{ gap: 6, marginTop: 4 }}>
              <Pressable
                onPress={handleLoadDemo}
                style={[
                  styles.demoCta,
                  { backgroundColor: colors.card, borderColor: colors.line, borderRadius: radii.lg, marginTop: 0 },
                ]}
              >
                <Ionicons name="sparkles" size={18} color={colors.good} />
                <Text style={[typography.subhead, { color: colors.ink }]}>
                  Load / Reset 5-friend Bangkok Demo (SGD ↔ THB)
                </Text>
              </Pressable>
              <Text style={[typography.caption, { color: colors.muted, textAlign: "center" }]}>
                Demo data auto-removes after 14 days.
              </Text>
            </View>
          ) : null
        }
      />

      <NewGroupModal
        visible={newGroupOpen}
        onClose={() => setNewGroupOpen(false)}
        onCreated={(id) => router.push(`/group/${id}`)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  bannerCard: {
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 11,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  bannerBtn: {
    paddingHorizontal: 12,
    minHeight: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyCard: {
    borderWidth: 1,
    padding: 20,
    alignItems: "center",
  },
  emptyBtn: {
    paddingHorizontal: 14,
    minHeight: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  iconSubNav: {
    borderWidth: 1,
    padding: 4,
    flexDirection: "row",
    gap: 4,
  },
  iconSubBtn: {
    flex: 1,
    minHeight: 38,
    alignItems: "center",
    justifyContent: "center",
  },
  heroCard: {
    padding: 18,
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  badgePill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  groupCard: {
    borderWidth: 1,
    padding: 14,
  },
  groupTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  groupIcon: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  fxTag: {
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  groupFoot: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  demoCta: {
    minHeight: 50,
    borderWidth: 1,
    borderStyle: "dashed",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 14,
    marginTop: 4,
  },
  listCard: {
    borderWidth: 1,
    overflow: "hidden",
  },
  inlineRow: {
    minHeight: 58,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
});
