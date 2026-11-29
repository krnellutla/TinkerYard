import React, { useEffect, useState } from "react";
import { ActivityIndicator, Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SvgXml } from "react-native-svg";
import { Ionicons } from "@expo/vector-icons";
import { formatMoney } from "@tallyback/split/lib/money";
import { authHeadersFor, getStoredAuth } from "@/api/auth";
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
  const [authHeaders, setAuthHeaders] = useState<Record<string, string> | null>(null);
  const [imageLoading, setImageLoading] = useState(false);
  const [imageError, setImageError] = useState(false);

  const demoSpec = DEMO_RECEIPTS[expenseId];
  const svgXml = demoSpec ? buildReceiptSvgXml(demoSpec) : null;

  useEffect(() => {
    if (!visible || mode !== "live") {
      setAuthHeaders(null);
      setImageError(false);
      return;
    }
    let active = true;
    setAuthHeaders(null);
    setImageError(false);
    getStoredAuth()
      .then((auth) => {
        if (active) setAuthHeaders(authHeadersFor(auth));
      })
      .catch(() => {
        if (active) setAuthHeaders({});
      });
    return () => {
      active = false;
    };
  }, [visible, mode, groupId, expenseId]);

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
              authHeaders === null ? (
                <View style={[styles.fallbackBox, { backgroundColor: colors.card, borderRadius: radii.lg }]}>
                  <ActivityIndicator color={colors.ink} />
                  <Text style={[typography.caption, { color: colors.muted, marginTop: 10 }]}>Loading receipt…</Text>
                </View>
              ) : imageError ? (
                <View style={[styles.fallbackBox, { backgroundColor: colors.card, borderRadius: radii.lg }]}>
                  <Ionicons name="alert-circle-outline" size={34} color={colors.bad} />
                  <Text style={[typography.bodyMedium, { color: colors.ink, marginTop: 10 }]}>
                    Receipt preview unavailable
                  </Text>
                  <Text style={[typography.caption, { color: colors.muted, marginTop: 4, textAlign: "center" }]}>
                    Open on tinkeryard.dev if this receipt is an SVG/PDF.
                  </Text>
                </View>
              ) : (
                <View style={{ alignItems: "center", justifyContent: "center" }}>
                  {imageLoading ? (
                    <ActivityIndicator color="#FFFFFF" style={{ position: "absolute", zIndex: 1 }} />
                  ) : null}
                  <Image
                    source={{
                      uri: remoteUrl,
                      headers: Object.keys(authHeaders).length > 0 ? authHeaders : undefined,
                    }}
                    style={{ width: 336, height: 480, borderRadius: 12 }}
                    resizeMode="contain"
                    onLoadStart={() => setImageLoading(true)}
                    onLoadEnd={() => setImageLoading(false)}
                    onError={() => {
                      setImageLoading(false);
                      setImageError(true);
                    }}
                  />
                </View>
              )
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
