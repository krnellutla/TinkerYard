import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useColorScheme } from "react-native";
import { DemoApiClient, LiveApiClient, type TallyBackClient } from "@/api/client";
import { clearStoredAuth, getStoredAuth, signOutLive } from "@/api/auth";
import { getTheme, type AppTheme, type ThemeMode } from "@/theme/tokens";
import type { Activity, Dashboard, GroupDetail } from "@tallyback/split/lib/types";

export type AppMode = "demo" | "live";
export type ThemePreference = "system" | "light" | "dark";
export type SplitSubTab = "groups" | "friends" | "activity";

interface AppContextValue {
  mode: AppMode;
  userEmail: string;
  apiBaseUrl: string;
  setApiBaseUrl: (url: string) => void;
  /** Feature flag mirroring `Tallyback/src/ui/Home.tsx` (`ENABLE_BILL_SCAN = false` by default). */
  billScanEnabled: boolean;
  setBillScanEnabled: (enabled: boolean) => void;
  /** Inline sub-tab used inside Tab 2 (Split) when `billScanEnabled === true`. */
  splitSubTab: SplitSubTab;
  setSplitSubTab: (tab: SplitSubTab) => void;
  themePreference: ThemePreference;
  setThemePreference: (pref: ThemePreference) => void;
  theme: AppTheme;
  client: TallyBackClient;
  dashboard: Dashboard | null;
  activity: Activity[];
  groupsCache: Record<string, GroupDetail>;
  loading: boolean;
  accountSheetOpen: boolean;
  setAccountSheetOpen: (open: boolean) => void;
  refreshAll: () => Promise<void>;
  refreshGroup: (groupId: string) => Promise<GroupDetail>;
  enterDemoMode: () => Promise<string>;
  enterLiveMode: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

const DEFAULT_API_URL = process.env.EXPO_PUBLIC_API_URL || "https://tinkeryard.dev";

export function AppProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const [mode, setMode] = useState<AppMode>("demo");
  const [userEmail, setUserEmail] = useState("krishna@tinkeryard.dev");
  const [apiBaseUrl, setApiBaseUrl] = useState(DEFAULT_API_URL);
  const [billScanEnabled, setBillScanEnabled] = useState(false);
  const [splitSubTab, setSplitSubTab] = useState<SplitSubTab>("groups");
  const [themePreference, setThemePreference] = useState<ThemePreference>("system");
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [activity, setActivity] = useState<Activity[]>([]);
  const [groupsCache, setGroupsCache] = useState<Record<string, GroupDetail>>({});
  const [loading, setLoading] = useState(true);
  const [accountSheetOpen, setAccountSheetOpen] = useState(false);

  const resolvedMode: ThemeMode =
    themePreference === "system" ? (systemScheme === "dark" ? "dark" : "light") : themePreference;
  const theme = useMemo(() => getTheme(resolvedMode), [resolvedMode]);

  const demoClient = useMemo(() => new DemoApiClient(), []);
  const liveClient = useMemo(() => new LiveApiClient(() => apiBaseUrl), [apiBaseUrl]);
  const client: TallyBackClient = mode === "live" ? liveClient : demoClient;

  const refreshAll = useCallback(async () => {
    setLoading(true);
    try {
      const [dash, act] = await Promise.all([client.getDashboard(), client.getActivity()]);
      setDashboard(dash);
      setActivity(act);
    } finally {
      setLoading(false);
    }
  }, [client]);

  const refreshGroup = useCallback(
    async (groupId: string) => {
      const detail = await client.getGroup(groupId);
      setGroupsCache((prev) => ({ ...prev, [groupId]: detail }));
      return detail;
    },
    [client],
  );

  // Hydrate initial state: resume live session if stored, otherwise boot immediately into Bangkok Demo
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const stored = await getStoredAuth();
        if (stored && active) {
          setMode("live");
          setUserEmail(stored.email);
        }
      } finally {
        if (active) {
          await refreshAll();
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [refreshAll]);

  const enterDemoMode = useCallback(async () => {
    setMode("demo");
    setUserEmail("krishna@tinkeryard.dev");
    const res = await demoClient.resetDemo();
    const [dash, act, grp] = await Promise.all([
      demoClient.getDashboard(),
      demoClient.getActivity(),
      demoClient.getGroup(res.groupId),
    ]);
    setDashboard(dash);
    setActivity(act);
    setGroupsCache({ [res.groupId]: grp });
    return res.groupId;
  }, [demoClient]);

  const enterLiveMode = useCallback(
    async (email: string) => {
      setMode("live");
      setUserEmail(email);
      setGroupsCache({});
      const [dash, act] = await Promise.all([liveClient.getDashboard(), liveClient.getActivity()]);
      setDashboard(dash);
      setActivity(act);
    },
    [liveClient],
  );

  const signOut = useCallback(async () => {
    if (mode === "live") {
      await signOutLive(apiBaseUrl);
    } else {
      await clearStoredAuth();
    }
    setAccountSheetOpen(false);
    setMode("demo");
    await enterDemoMode();
  }, [apiBaseUrl, enterDemoMode, mode]);

  const value: AppContextValue = {
    mode,
    userEmail,
    apiBaseUrl,
    setApiBaseUrl,
    billScanEnabled,
    setBillScanEnabled,
    splitSubTab,
    setSplitSubTab,
    themePreference,
    setThemePreference,
    theme,
    client,
    dashboard,
    activity,
    groupsCache,
    loading,
    accountSheetOpen,
    setAccountSheetOpen,
    refreshAll,
    refreshGroup,
    enterDemoMode,
    enterLiveMode,
    signOut,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
