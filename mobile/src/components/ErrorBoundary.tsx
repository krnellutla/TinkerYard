import React from "react";
import { Linking, Pressable, ScrollView, Share, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { formatDiagnosticBlock, recordError } from "@/utils/diagnostics";

interface ErrorBoundaryState {
  error: Error | null;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error) {
    recordError("ErrorBoundary", error);
  }

  private handleReset = () => {
    this.setState({ error: null });
  };

  private handleReport = () => {
    const err = this.state.error;
    const diag = formatDiagnosticBlock("unknown", "https://www.tinkeryard.dev");
    const body = `${diag}\n\nCrash: ${err?.name ?? "Error"}: ${err?.message ?? "Unknown error"}\n`;
    const mailto = `mailto:krishna.nellutla@gmail.com?subject=${encodeURIComponent("TallyBack Mobile Crash Report")}&body=${encodeURIComponent(body)}`;
    Linking.openURL(mailto).catch(() => Share.share({ message: body }).catch(() => undefined));
  };

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <SafeAreaView style={styles.container}>
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={styles.eyebrow}>TALLYBACK RECOVERY</Text>
          <Text style={styles.title}>Something went sideways</Text>
          <Text style={styles.subtitle}>
            Your data wasn&apos;t touched. Reload the screen or send us the crash note below so we can fix it right away.
          </Text>
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{this.state.error.message || "Unexpected application error"}</Text>
          </View>
          <Pressable onPress={this.handleReset} style={styles.primaryBtn}>
            <Text style={styles.primaryText}>Reload App</Text>
          </Pressable>
          <Pressable onPress={this.handleReport} style={styles.secondaryBtn}>
            <Text style={styles.secondaryText}>Report Crash</Text>
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    );
  }
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FAF8F4" },
  content: { flexGrow: 1, justifyContent: "center", padding: 24, gap: 14 },
  eyebrow: { fontSize: 11, fontWeight: "700", letterSpacing: 0.8, color: "#78746D" },
  title: { fontSize: 26, fontWeight: "700", color: "#1C1B19" },
  subtitle: { fontSize: 15, lineHeight: 22, color: "#5C5852" },
  errorBox: {
    backgroundColor: "#FFFFFF",
    borderColor: "#E4E0D8",
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
  },
  errorText: { fontSize: 13, color: "#B91C1C" },
  primaryBtn: {
    backgroundColor: "#1C1B19",
    borderRadius: 12,
    minHeight: 50,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryText: { color: "#FFFFFF", fontSize: 15, fontWeight: "600" },
  secondaryBtn: {
    backgroundColor: "#FFFFFF",
    borderColor: "#E4E0D8",
    borderWidth: 1,
    borderRadius: 12,
    minHeight: 50,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryText: { color: "#1C1B19", fontSize: 15, fontWeight: "600" },
});
