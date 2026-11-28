import React, { useState } from "react";
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { ReceiptZoomModal } from "@/components/ReceiptZoomModal";
import { TabHeader } from "@/components/TabHeader";
import { DEMO_GROUP_ID } from "@/data/demoSeed";
import { useApp } from "@/state/AppContext";
import { haptics } from "@/utils/haptics";

/**
 * Dormant `Bills` tab shown only when `ENABLE_BILL_SCAN = true` in Account Settings.
 * Preserves the TallyBack receipt audit & Audit Shield handoff preview while keeping zero dead code.
 */
export default function BillsTabScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { theme } = useApp();
  const { colors, typography, radii, elevation } = theme;
  const [auditChoice, setAuditChoice] = useState<"verified" | "printed">("verified");
  const [zoomOpen, setZoomOpen] = useState(false);

  const splitTotal = auditChoice === "verified" ? "S$54.22" : "S$56.95";

  const handleDisputeWa = () => {
    haptics.light();
    const msg = encodeURIComponent(
      "Hi FairPrice Finest team, my bill #8841 dated 18 Oct 2026 added 9% GST twice on tax-included items (S$5.18 instead of S$2.45). Could you please refund S$2.73?",
    );
    Linking.openURL(`https://wa.me/?text=${msg}`).catch(() => undefined);
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.paper }]}>
      <TabHeader title="Bills" subtitle="Flagged preview · Receipt audit & dispute shield" />

      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingBottom: Math.max(96, insets.bottom + 84),
          gap: 14,
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* Interactive Flagged Receipt Preview (FairPrice Audit Example) */}
        <View
          style={[
            styles.card,
            elevation.card,
            { backgroundColor: colors.card, borderColor: colors.line, borderRadius: radii.lg, gap: 12 },
          ]}
        >
          <View style={styles.rowBetween}>
            <View>
              <Text style={[typography.cardTitle, { color: colors.ink }]}>FairPrice Finest #8841</Text>
              <Text style={[typography.caption, { color: colors.muted }]}>18 Oct 2026 · Groceries</Text>
            </View>
            <Text style={[typography.kpiValue, { color: colors.ink }]}>S$56.95</Text>
          </View>

          <View
            style={[
              styles.receiptPreview,
              { backgroundColor: "#FCFAF5", borderColor: "#D8D1C2", borderRadius: radii.md },
            ]}
          >
            <View style={styles.rowBetween}>
              <Text style={[typography.monoXs, { color: "#1C1B19" }]}>2× Strawberries</Text>
              <Text style={[typography.monoXs, { color: "#1C1B19" }]}>S$17.80</Text>
            </View>
            <View style={styles.rowBetween}>
              <Text style={[typography.monoXs, { color: "#1C1B19" }]}>Organic Milk</Text>
              <Text style={[typography.monoXs, { color: "#1C1B19" }]}>S$6.40</Text>
            </View>
            <View style={[styles.flaggedBox, { backgroundColor: "#FFF1E8", borderColor: "#C2410C", borderRadius: radii.xs }]}>
              <Text style={[typography.monoXs, { color: "#C2410C", fontWeight: "700" }]}>GST 9% (Added twice)</Text>
              <Text style={[typography.monoXs, { color: "#C2410C", fontWeight: "700" }]}>S$5.18</Text>
            </View>
          </View>

          <View style={[styles.verdictCard, { backgroundColor: colors.badSoft, borderColor: colors.bad, borderRadius: radii.md }]}>
            <Text style={[typography.captionMedium, { color: colors.bad }]}>⚠️ DOESN'T ADD UP · −S$2.73 AT STAKE</Text>
            <Text style={[typography.caption, { color: colors.ink, marginTop: 2 }]}>
              Tax was added on top of prices that already included 9% GST.
            </Text>
          </View>

          {/* Audit Shield Verified vs Printed */}
          <View style={{ gap: 6 }}>
            <Text style={[typography.micro, { color: colors.muted }]}>TALLYBACK AUDIT SHIELD</Text>
            <View style={{ flexDirection: "row", gap: 8 }}>
              <Pressable
                onPress={() => {
                  haptics.selection();
                  setAuditChoice("verified");
                }}
                style={[
                  styles.toggleBtn,
                  {
                    backgroundColor: auditChoice === "verified" ? colors.ink : colors.paper,
                    borderColor: colors.line,
                    borderRadius: radii.md,
                  },
                ]}
              >
                <Text
                  style={[
                    typography.captionMedium,
                    { color: auditChoice === "verified" ? colors.inkInverse : colors.ink },
                  ]}
                >
                  Verified S$54.22
                </Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  haptics.selection();
                  setAuditChoice("printed");
                }}
                style={[
                  styles.toggleBtn,
                  {
                    backgroundColor: auditChoice === "printed" ? colors.ink : colors.paper,
                    borderColor: colors.line,
                    borderRadius: radii.md,
                  },
                ]}
              >
                <Text
                  style={[
                    typography.captionMedium,
                    { color: auditChoice === "printed" ? colors.inkInverse : colors.ink },
                  ]}
                >
                  Printed S$56.95
                </Text>
              </Pressable>
            </View>
          </View>

          <View style={{ flexDirection: "row", gap: 8 }}>
            <Pressable onPress={handleDisputeWa} style={[styles.waBtn, { backgroundColor: colors.wa, borderRadius: radii.md }]}>
              <Text style={[typography.captionMedium, { color: colors.waInk }]}>💬 Dispute on WhatsApp</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                haptics.light();
                router.push(`/group/${DEMO_GROUP_ID}`);
              }}
              style={[styles.splitBtn, { backgroundColor: colors.ink, borderRadius: radii.md }]}
            >
              <Text style={[typography.captionMedium, { color: colors.inkInverse }]}>🤝 Split {splitTotal}</Text>
            </Pressable>
          </View>
        </View>

        {/* Somboon Receipt Archive Entry */}
        <Pressable
          onPress={() => setZoomOpen(true)}
          style={[
            styles.card,
            elevation.card,
            styles.rowBetween,
            { backgroundColor: colors.card, borderColor: colors.line, borderRadius: radii.lg },
          ]}
        >
          <View>
            <Text style={[typography.cardTitle, { color: colors.ink }]}>Somboon Seafood Bantadthong</Text>
            <Text style={[typography.caption, { color: colors.good, marginTop: 2 }]}>
              ✓ Checks out · 10% Service + 7% VAT verified
            </Text>
          </View>
          <Text style={[typography.monoSm, { color: colors.ink, fontWeight: "700" }]}>฿4,820.35</Text>
        </Pressable>
      </ScrollView>

      {/* Icon-Only Camera FAB (48x48pt) */}
      <Pressable
        onPress={() => {
          haptics.light();
          setZoomOpen(true);
        }}
        accessibilityRole="button"
        accessibilityLabel="Scan receipt"
        style={[
          styles.cameraFab,
          elevation.fab,
          { backgroundColor: colors.ink, bottom: 16 },
        ]}
      >
        <Ionicons name="camera" size={22} color={colors.inkInverse} />
      </Pressable>

      <ReceiptZoomModal
        visible={zoomOpen}
        onClose={() => setZoomOpen(false)}
        groupId={DEMO_GROUP_ID}
        expenseId="exp-somboon"
        title="Somboon Seafood Bantadthong"
        groupCurrency="SGD"
        groupAmountCents={18558}
        original={{ currency: "THB", amount: 482035, rate: 0.0385 }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  card: { borderWidth: 1, padding: 14 },
  rowBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  receiptPreview: { borderWidth: 1, padding: 10, gap: 5 },
  flaggedBox: {
    borderWidth: 1.5,
    paddingHorizontal: 8,
    paddingVertical: 5,
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 2,
  },
  verdictCard: { borderWidth: 1, padding: 10 },
  toggleBtn: { flex: 1, minHeight: 42, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  waBtn: { flex: 1, minHeight: 46, alignItems: "center", justifyContent: "center" },
  splitBtn: { flex: 1, minHeight: 46, alignItems: "center", justifyContent: "center" },
  cameraFab: {
    position: "absolute",
    right: 16,
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
  },
});
