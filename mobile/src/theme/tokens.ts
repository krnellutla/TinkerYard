import { Platform, type TextStyle, type ViewStyle } from "react-native";

export type ThemeMode = "light" | "dark";

export interface ThemeColors {
  paper: string;
  card: string;
  cardElevated: string;
  heroSurface: string;
  heroInk: string;
  heroMuted: string;
  heroLine: string;
  ink: string;
  inkInverse: string;
  muted: string;
  line: string;
  bad: string;
  badSoft: string;
  warn: string;
  warnSoft: string;
  good: string;
  goodSoft: string;
  wa: string;
  waInk: string;
  scrim: string;
  receiptCanvas: string;
  chipBg: string;
}

export const LIGHT_COLORS: ThemeColors = {
  paper: "#F6F4EF",
  card: "#FFFFFF",
  cardElevated: "#FAF8F4",
  heroSurface: "#1C1B19",
  heroInk: "#F6F4EF",
  heroMuted: "#B8B2A6",
  heroLine: "#2E2C28",
  ink: "#1C1B19",
  inkInverse: "#FFFFFF",
  muted: "#6B675F",
  line: "#E4E0D6",
  bad: "#C2410C",
  badSoft: "#FFF1E8",
  warn: "#A16207",
  warnSoft: "#FDF6DC",
  good: "#15803D",
  goodSoft: "#EAF7EE",
  wa: "#25D366",
  waInk: "#072613",
  scrim: "rgba(18, 17, 16, 0.52)",
  receiptCanvas: "#0D0C0B",
  chipBg: "#EFECE5",
};

export const DARK_COLORS: ThemeColors = {
  paper: "#121110",
  card: "#1C1B19",
  cardElevated: "#252320",
  heroSurface: "#262420",
  heroInk: "#F6F4EF",
  heroMuted: "#9E998E",
  heroLine: "#38352F",
  ink: "#F6F4EF",
  inkInverse: "#121110",
  muted: "#9E998E",
  line: "#2E2C28",
  bad: "#FB923C",
  badSoft: "#33160A",
  warn: "#FACC15",
  warnSoft: "#2E2006",
  good: "#4ADE80",
  goodSoft: "#0B2916",
  wa: "#22C55E",
  waInk: "#05200E",
  scrim: "rgba(0, 0, 0, 0.72)",
  receiptCanvas: "#080807",
  chipBg: "#272522",
};

export const CHART_PALETTE: Record<
  ThemeMode,
  {
    categories: readonly string[];
    currencies: readonly string[];
    paidBar: string;
    shareBar: string;
    dailyBar: string;
    cumulativeLine: string;
  }
> = {
  light: {
    categories: ["#1C1B19", "#C2410C", "#15803D", "#A16207", "#0F766E", "#4F46E5", "#6B675F"],
    currencies: ["#1C1B19", "#15803D", "#B45309", "#4F46E5"],
    paidBar: "#15803D",
    shareBar: "#A16207",
    dailyBar: "#1C1B19",
    cumulativeLine: "#15803D",
  },
  dark: {
    categories: ["#F6F4EF", "#FB923C", "#4ADE80", "#FACC15", "#2DD4BF", "#818CF8", "#9E998E"],
    currencies: ["#F6F4EF", "#4ADE80", "#FACC15", "#818CF8"],
    paidBar: "#4ADE80",
    shareBar: "#FACC15",
    dailyBar: "#E8E4DA",
    cumulativeLine: "#4ADE80",
  },
};

export const SPACING = {
  0: 0,
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  5: 20,
  6: 24,
  8: 32,
  screenX: 16,
  cardPad: 16,
  sectionGap: 14,
  rowGap: 12,
} as const;

export const RADII = {
  xs: 6,
  sm: 10,
  md: 12,
  lg: 16,
  xl: 20,
  sheet: 24,
  pill: 9999,
} as const;

const FONT_MONO = Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" });

export const TYPOGRAPHY: Record<string, TextStyle> = {
  amountHero: { fontSize: 40, lineHeight: 46, fontWeight: "700", letterSpacing: -1.0, fontVariant: ["tabular-nums"] },
  heroBalance: { fontSize: 32, lineHeight: 38, fontWeight: "700", letterSpacing: -0.8, fontVariant: ["tabular-nums"] },
  h1: { fontSize: 22, lineHeight: 28, fontWeight: "700", letterSpacing: -0.4 },
  h2: { fontSize: 18, lineHeight: 24, fontWeight: "700", letterSpacing: -0.2 },
  cardTitle: { fontSize: 15, lineHeight: 20, fontWeight: "600" },
  body: { fontSize: 15, lineHeight: 21, fontWeight: "400" },
  bodyMedium: { fontSize: 14, lineHeight: 20, fontWeight: "500" },
  subhead: { fontSize: 13, lineHeight: 18, fontWeight: "600" },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: "400" },
  captionMedium: { fontSize: 12, lineHeight: 16, fontWeight: "600" },
  micro: { fontSize: 10, lineHeight: 14, fontWeight: "600", letterSpacing: 0.3 },
  monoSm: { fontFamily: FONT_MONO, fontSize: 12, lineHeight: 16, fontWeight: "500", fontVariant: ["tabular-nums"] },
  monoXs: { fontFamily: FONT_MONO, fontSize: 11, lineHeight: 15, fontWeight: "500", fontVariant: ["tabular-nums"] },
  kpiValue: { fontSize: 16, lineHeight: 21, fontWeight: "700", fontVariant: ["tabular-nums"] },
};

export const ELEVATION: Record<"none" | "card" | "fab" | "sheet", ViewStyle> = {
  none: {},
  card: Platform.select({
    ios: { shadowColor: "#1C1B19", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 3 },
    android: { elevation: 1 },
    default: {},
  }) as ViewStyle,
  fab: Platform.select({
    ios: { shadowColor: "#000000", shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.24, shadowRadius: 12 },
    android: { elevation: 6 },
    default: {},
  }) as ViewStyle,
  sheet: Platform.select({
    ios: { shadowColor: "#000000", shadowOffset: { width: 0, height: -4 }, shadowOpacity: 0.14, shadowRadius: 16 },
    android: { elevation: 12 },
    default: {},
  }) as ViewStyle,
};

export const LAYOUT = {
  minTouchTarget: 44,
  headerHeight: 54,
  tabBarHeightSplitFirst: 60,
  tabBarHeightIconOnly: 52,
  fabSize: 48,
  fabGap: 12,
  primaryButtonHeight: 50,
} as const;

export function getTheme(mode: ThemeMode) {
  return {
    mode,
    colors: mode === "dark" ? DARK_COLORS : LIGHT_COLORS,
    charts: CHART_PALETTE[mode],
    spacing: SPACING,
    radii: RADII,
    typography: TYPOGRAPHY,
    elevation: ELEVATION,
    layout: LAYOUT,
  };
}

export type AppTheme = ReturnType<typeof getTheme>;
