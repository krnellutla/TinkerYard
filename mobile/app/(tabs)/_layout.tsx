import React from "react";
import { Tabs } from "expo-router";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useApp } from "@/state/AppContext";
import { haptics } from "@/utils/haptics";

function IconOnlyTabIcon({
  name,
  focused,
  color,
  dotColor,
}: {
  name: React.ComponentProps<typeof Ionicons>["name"];
  focused: boolean;
  color: string;
  dotColor: string;
}) {
  return (
    <View style={{ alignItems: "center", justifyContent: "center", gap: 4 }}>
      <Ionicons name={name} size={23} color={color} />
      <View
        style={{
          width: 4,
          height: 4,
          borderRadius: 2,
          backgroundColor: focused ? dotColor : "transparent",
        }}
      />
    </View>
  );
}

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const { billScanEnabled, theme } = useApp();
  const { colors, layout } = theme;

  const baseHeight = billScanEnabled ? layout.tabBarHeightIconOnly : layout.tabBarHeightSplitFirst;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.ink,
        tabBarInactiveTintColor: colors.muted,
        tabBarShowLabel: !billScanEnabled,
        tabBarLabelStyle: { fontSize: 11, fontWeight: "600", marginBottom: 2 },
        tabBarStyle: {
          backgroundColor: colors.card,
          borderTopColor: colors.line,
          borderTopWidth: 1,
          height: baseHeight + insets.bottom,
          paddingBottom: Math.max(6, insets.bottom),
          paddingTop: 6,
        },
      }}
      screenListeners={{
        tabPress: () => {
          haptics.selection();
        },
      }}
    >
      {/* Tab 1 when Flag On: Bills (compact icon-only) */}
      <Tabs.Screen
        name="bills"
        options={{
          title: "Bills",
          href: billScanEnabled ? undefined : null,
          tabBarAccessibilityLabel: "Bills",
          tabBarIcon: ({ color, focused }) => (
            <IconOnlyTabIcon
              name={focused ? "receipt" : "receipt-outline"}
              focused={focused}
              color={color}
              dotColor={colors.ink}
            />
          ),
        }}
      />

      {/* Groups (Primary Home in Split-First, or Tab 2 Split when Flag On) */}
      <Tabs.Screen
        name="index"
        options={{
          title: billScanEnabled ? "Split" : "Groups",
          tabBarAccessibilityLabel: billScanEnabled ? "Split" : "Groups",
          tabBarIcon: ({ color, focused }) =>
            billScanEnabled ? (
              <IconOnlyTabIcon
                name={focused ? "people" : "people-outline"}
                focused={focused}
                color={color}
                dotColor={colors.ink}
              />
            ) : (
              <Ionicons name={focused ? "albums" : "albums-outline"} size={22} color={color} />
            ),
        }}
      />

      {/* Friends (3-tab Split-First only) */}
      <Tabs.Screen
        name="friends"
        options={{
          title: "Friends",
          href: billScanEnabled ? null : undefined,
          tabBarAccessibilityLabel: "Friends",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? "people" : "people-outline"} size={22} color={color} />
          ),
        }}
      />

      {/* Activity (3-tab Split-First only) */}
      <Tabs.Screen
        name="activity"
        options={{
          title: "Activity",
          href: billScanEnabled ? null : undefined,
          tabBarAccessibilityLabel: "Activity",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? "flash" : "flash-outline"} size={22} color={color} />
          ),
        }}
      />
    </Tabs>
  );
}
