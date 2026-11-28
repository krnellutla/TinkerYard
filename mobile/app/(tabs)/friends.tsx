import React from "react";
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { formatMoney } from "@tallyback/split/lib/money";
import { TabHeader } from "@/components/TabHeader";
import { useApp } from "@/state/AppContext";
import { haptics } from "@/utils/haptics";

export default function FriendsScreen() {
  const router = useRouter();
  const { dashboard, loading, refreshAll, theme } = useApp();
  const { colors, typography, radii, elevation } = theme;
  const friends = dashboard?.friends ?? [];

  return (
    <View style={[styles.container, { backgroundColor: colors.paper }]}>
      <TabHeader title="Friends" subtitle="Where you stand across every shared group." />

      <FlatList
        data={friends}
        keyExtractor={(item) => item.key}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={refreshAll} tintColor={colors.ink} />}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 28, gap: 10 }}
        ListEmptyComponent={
          <View style={[styles.empty, { backgroundColor: colors.card, borderColor: colors.line, borderRadius: radii.lg }]}>
            <Text style={[typography.bodyMedium, { color: colors.ink }]}>No friends yet</Text>
            <Text style={[typography.caption, { color: colors.muted, marginTop: 4 }]}>
              Create a group or load the Bangkok demo from Groups.
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const [cur, amt] = Object.entries(item.balances)[0] ?? ["SGD", 0];
          const balColor = amt > 0 ? colors.good : amt < 0 ? colors.bad : colors.muted;
          const initials = item.name.slice(0, 2).toUpperCase();

          return (
            <Pressable
              onPress={() => {
                const gid = item.groups[0]?.groupId;
                if (gid) {
                  haptics.light();
                  router.push(`/group/${gid}`);
                }
              }}
              style={[
                styles.card,
                elevation.card,
                { backgroundColor: colors.card, borderColor: colors.line, borderRadius: radii.lg },
              ]}
            >
              <View style={styles.rowBetween}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 12, flex: 1 }}>
                  <View style={[styles.avatar, { backgroundColor: colors.chipBg }]}>
                    <Text style={[typography.captionMedium, { color: colors.ink }]}>{initials}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[typography.cardTitle, { color: colors.ink }]}>{item.name}</Text>
                    <Text style={[typography.caption, { color: colors.muted }]} numberOfLines={1}>
                      {item.groups.length
                        ? item.groups.map((g) => g.groupName).join(" · ")
                        : "Settled across groups"}
                    </Text>
                  </View>
                </View>

                <View style={{ alignItems: "flex-end" }}>
                  <Text style={[typography.micro, { color: balColor }]}>
                    {amt > 0 ? "owes you" : amt < 0 ? "you owe" : "even"}
                  </Text>
                  <Text style={[typography.kpiValue, { color: balColor }]}>
                    {amt === 0 ? "Settled" : formatMoney(Math.abs(amt), cur)}
                  </Text>
                </View>
              </View>
            </Pressable>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  card: { borderWidth: 1, padding: 14 },
  rowBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  avatar: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  empty: { borderWidth: 1, padding: 24, alignItems: "center", marginTop: 12 },
});
