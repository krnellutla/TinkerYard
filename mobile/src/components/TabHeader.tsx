import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useApp } from "@/state/AppContext";
import { haptics } from "@/utils/haptics";

interface TabHeaderProps {
  title?: string;
  subtitle?: string;
  onNewGroup?: () => void;
}

export function TabHeader({
  title = "TallyBack",
  subtitle = "Split bills & trips fairly with friends.",
  onNewGroup,
}: TabHeaderProps) {
  const insets = useSafeAreaInsets();
  const { mode, userEmail, setAccountSheetOpen, theme } = useApp();
  const { colors, typography, radii } = theme;
  const initials = mode === "live" && userEmail ? userEmail[0].toUpperCase() : null;

  return (
    <View
      style={[
        styles.wrap,
        {
          backgroundColor: colors.paper,
          paddingTop: insets.top + 8,
        },
      ]}
    >
      <View style={{ flex: 1, paddingRight: 8 }}>
        <Text style={[typography.h1, { color: colors.ink }]} numberOfLines={1}>
          {title}
        </Text>
        <Text style={[typography.caption, { color: colors.muted }]} numberOfLines={1}>
          {subtitle}
        </Text>
      </View>

      <View style={styles.actions}>
        {onNewGroup ? (
          <Pressable
            onPress={() => {
              haptics.light();
              onNewGroup();
            }}
            style={[styles.groupPill, { backgroundColor: colors.ink, borderRadius: radii.pill }]}
            accessibilityRole="button"
            accessibilityLabel="Create group"
          >
            <Text style={[typography.captionMedium, { color: colors.inkInverse }]}>+ Group</Text>
          </Pressable>
        ) : null}

        <Pressable
          onPress={() => {
            haptics.light();
            setAccountSheetOpen(true);
          }}
          hitSlop={4}
          style={[styles.avatar, { backgroundColor: colors.card, borderColor: colors.line }]}
          accessibilityRole="button"
          accessibilityLabel="Account and settings"
        >
          {initials ? (
            <Text style={[typography.subhead, { color: colors.ink }]}>{initials}</Text>
          ) : (
            <Ionicons name="person-outline" size={18} color={colors.ink} />
          )}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingBottom: 10,
  },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  groupPill: {
    paddingHorizontal: 14,
    minHeight: 38,
    alignItems: "center",
    justifyContent: "center",
  },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
