import React from "react";
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { TabHeader } from "@/components/TabHeader";
import { useApp } from "@/state/AppContext";
import { haptics } from "@/utils/haptics";

export default function ActivityScreen() {
  const router = useRouter();
  const { activity, loading, refreshAll, theme } = useApp();
  const { colors, typography, radii, elevation } = theme;

  return (
    <View style={[styles.container, { backgroundColor: colors.paper }]}>
      <TabHeader title="Activity" subtitle="Recent bills, trips, and PayNow settlements." />

      <FlatList
        data={activity}
        keyExtractor={(item) => item.id}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={refreshAll} tintColor={colors.ink} />}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 28, gap: 10 }}
        ListEmptyComponent={
          <View style={[styles.empty, { backgroundColor: colors.card, borderColor: colors.line, borderRadius: radii.lg }]}>
            <Text style={[typography.bodyMedium, { color: colors.ink }]}>No activity yet</Text>
          </View>
        }
        renderItem={({ item }) => (
          <Pressable
            onPress={() => {
              haptics.light();
              router.push(`/group/${item.groupId}`);
            }}
            style={[
              styles.card,
              elevation.card,
              { backgroundColor: colors.card, borderColor: colors.line, borderRadius: radii.lg },
            ]}
          >
            <View style={{ flex: 1, paddingRight: 10 }}>
              <Text style={[typography.bodyMedium, { color: colors.ink, fontWeight: "600" }]}>
                {item.text}
              </Text>
              <Text style={[typography.caption, { color: colors.muted, marginTop: 4 }]}>
                {item.groupName} · {item.createdAt.slice(0, 10)}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.muted} />
          </Pressable>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  card: {
    borderWidth: 1,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  empty: { borderWidth: 1, padding: 24, alignItems: "center", marginTop: 12 },
});
