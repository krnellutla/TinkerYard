import React, { useEffect, useState } from "react";
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SvgXml } from "react-native-svg";
import { Ionicons } from "@expo/vector-icons";
import { formatMoney } from "@tallyback/split/lib/money";
import { getStoredAuth } from "@/api/auth";
import { buildReceiptSvgXml, DEMO_RECEIPTS } from "@/data/demoSeed";
import { useApp } from "@/state/AppContext";
import { haptics } from "@/utils/haptics";

interface ReceiptZoomModalProps {
  visible: boolean;
  onClose: () => void;
  groupId: string;
  expenseId: string;
  title: string;
  original?: { currency: string; amount: number; rate: number } | null;
  groupCurrency: string;
  groupAmountCents: number;
}

export function ReceiptZoomModal({
  visible,
  onClose,
  groupId,
  expenseId,
  title,
  original,
  groupCurrency,
  groupAmountCents,
}: ReceiptZoomModalProps) {
  const insets = useSafeAreaInsets();
  const { mode, apiBaseUrl, theme } = useApp();
  const { colors, typography, radii } = theme;
  const [zoom, setZoom] = useState<1 | 1.5 | 2>(1);
  const [cookie, setCookie] = useState<string>("");

  const demoSpec = DEMO_RECEIPTS[expenseId];
  const svgXml = demoSpec ? buildReceiptSvgXml(demoSpec) : null;

  useEffect(() => {
    if (!visible || mode !== "live") return;
    getStoredAuth().then((auth) => {
      if (auth?.cookie) setCookie(auth.cookie);
    });
  }, [visible, mode]);

  const cycleZoom = () => {
    haptics.light();
    setZoom((z) => (z === 1 ? 1.5 : z === 1.5 ? 2 : 1));
  };

  const remoteUrl = `${apiBaseUrl.replace(/\/+$/, "")}/api/tallyback/groups/${groupId}/expenses/${expenseId}/receipt`;

  return (
    <Modal visible={visible} animationType="fade" transparent={false} onRequestClose={onClose}>
      <View style={[styles.container, { backgroundColor: colors.receiptCanvas }]}>
        {/* Top Overlay */}
        <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
          <Pressable
            onPress={() => {
              haptics.light();
              onClose();
            }}
            accessibilityRole="button"
            accessibilityLabel="Close receipt"
            style={styles.iconBtn}
          >
            <Ionicons name="close" size={24} color="#FFFFFF" />
          </Pressable>
          <View style={{ flex: 1, marginHorizontal: 10 }}>
            <Text style={[typography.subhead, { color: "#FFFFFF" }]} numberOfLines={1}>
              {demoSpec?.merchant ?? title}
            </Text>
            {demoSpec ? (
              <Text style={[typography.caption, { color: "#B8B2A6" }]}>
                {demoSpec.date} · #{demoSpec.billNumber}
              </Text>
            ) : null}
          </View>
          <Pressable
            onPress={cycleZoom}
            accessibilityRole="button"
            accessibilityLabel="Toggle zoom"
            style={[styles.zoomPill, { borderRadius: radii.pill }]}
          >
            <Text style={[typography.captionMedium, { color: "#FFFFFF" }]}>{zoom}×</Text>
          </Pressable>
        </View>

        {/* Scrollable Receipt Area */}
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          maximumZoomScale={3}
          minimumZoomScale={1}
          showsVerticalScrollIndicator={false}
        >
          <View style={{ transform: [{ scale: zoom }], width: 340, alignItems: "center", paddingVertical: 20 }}>
            {svgXml ? (
              <SvgXml xml={svgXml} width={336} height={490} />
            ) : mode === "live" ? (
              <Image
                source={{ uri: remoteUrl, headers: cookie ? { Cookie: cookie } : undefined }}
                style={{ width: 336, height: 480, borderRadius: 12 }}
                resizeMode="contain"
              />
            ) : (
              <View style={[styles.fallbackBox, { backgroundColor: colors.card, borderRadius: radii.lg }]}>
                <Ionicons name="receipt-outline" size={38} color={colors.muted} />
                <Text style={[typography.bodyMedium, { color: colors.ink, marginTop: 10 }]}>{title}</Text>
                <Text style={[typography.caption, { color: colors.muted, marginTop: 4 }]}>
                  Attached receipt preview
                </Text>
              </View>
            )}
          </View>
        </ScrollView>

        {/* Bottom FX & Amount Strip */}
        <View style={[styles.bottomBar, { paddingBottom: Math.max(16, insets.bottom) }]}>
          <View style={[styles.fxFooter, { borderRadius: radii.pill }]}>
            <Text style={[typography.monoSm, { color: "#FFFFFF", fontWeight: "700" }]}>
              {original
                ? `${formatMoney(original.amount, original.currency)} → ${formatMoney(groupAmountCents, groupCurrency)}`
                : formatMoney(groupAmountCents, groupCurrency)}
            </Text>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingBottom: 10,
  },
  iconBtn: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  zoomPill: {
    paddingHorizontal: 12,
    minHeight: 36,
    backgroundColor: "rgba(255,255,255,0.16)",
    alignItems: "center",
    justifyContent: "center",
  },
  scrollContent: {
    flexGrow: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  fallbackBox: {
    width: 320,
    height: 260,
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  bottomBar: {
    alignItems: "center",
    paddingTop: 10,
  },
  fxFooter: {
    backgroundColor: "rgba(255,255,255,0.14)",
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
});
