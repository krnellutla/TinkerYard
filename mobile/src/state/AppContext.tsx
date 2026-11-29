import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useColorScheme } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { ApiError, DemoApiClient, LiveApiClient, type TallyBackClient } from "@/api/client";
import { clearStoredAuth, getStoredAuth, signOutLive } from "@/api/auth";
import { getTheme, type AppTheme, type ThemeMode } from "@/theme/tokens";
import { recordError } from "@/utils/diagnostics";
import type { Activity, Dashboard, GroupDetail } from "@tallyback/split/lib/types";

export type AppMode = "demo" | "live";
export type ThemePreference = "system" | "light" | "dark";
export type SplitSubTab = "groups" | "friends" | "activity";

const THEME_PREF_KEY = "@tallyback/theme-pref-v1";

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
  error: string | null;
  clearError: () => void;
  accountSheetOpen: boolean;
  setAccountSheetOpen: (open: boolean) => void;
  refreshAll: () => Promise<void>;
  refreshGroup: (groupId: string) => Promise<GroupDetail>;
  enterDemoMode: () => Promise<string>;
  loadOrResetDemo: () => Promise<string>;
  enterLiveMode: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

const DEFAULT_API_URL = process.env.EXPO_PUBLIC_API_URL || "https://www.tinkeryard.dev";

export function AppProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const [mode, setMode] = useState<AppMode>("demo");
  const [userEmail, setUserEmail] = useState("");
  const [apiBaseUrl, setApiBaseUrl] = useState(DEFAULT_API_URL);
  const [billScanEnabledState, setBillScanEnabledState] = useState(false);
  const [splitSubTab, setSplitSubTab] = useState<SplitSubTab>("groups");
  const [themePreferenceState, setThemePreferenceState] = useState<ThemePreference>("system");
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [activity, setActivity] = useState<Activity[]>([]);
  const [groupsCache, setGroupsCache] = useState<Record<string, GroupDetail>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [accountSheetOpen, setAccountSheetOpen] = useState(false);

  const clearError = useCallback(() => setError(null), []);

  const setBillScanEnabled = useCallback((enabled: boolean) => {
    setBillScanEnabledState(__DEV__ ? enabled : false);
  }, []);

  const setThemePreference = useCallback((pref: ThemePreference) => {
    setThemePreferenceState(pref);
    AsyncStorage.setItem(THEME_PREF_KEY, pref).catch(() => undefined);
  }, []);

  const resolvedMode: ThemeMode =
    themePreferenceState === "system" ? (systemScheme === "dark" ? "dark" : "light") : themePreferenceState;
  const theme = useMemo(() => getTheme(resolvedMode), [resolvedMode]);

  const demoClient = useMemo(() => new DemoApiClient(), []);

  const handleUnauthorized = useCallback(() => {
    setMode("demo");
    setUserEmail("");
    setGroupsCache({});
    setError("Your session expired. Sign in again to resume Live Sync.");
    Promise.all([demoClient.getDashboard(), demoClient.getActivity()])
      .then(([dash, act]) => {
        setDashboard(dash);
        setActivity(act);
      })
      .catch(() => undefined);
  }, [demoClient]);

  const unauthorizedRef = useRef(handleUnauthorized);
  unauthorizedRef.current = handleUnauthorized;

  const liveClient = useMemo(
    () => new LiveApiClient(() => apiBaseUrl, () => unauthorizedRef.current()),
    [apiBaseUrl],
  );
  const client: TallyBackClient = mode === "live" ? liveClient : demoClient;

  const refreshAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [dash, act] = await Promise.all([client.getDashboard(), client.getActivity()]);
      setDashboard(dash);
      setActivity(act);
    } catch (err) {
      recordError("AppContext.refreshAll", err);
      if (!(err instanceof ApiError && err.status === 401)) {
        setError(err instanceof Error ? err.message : "Could not load your groups. Pull to retry.");
      }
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

  // Hydrate initial state once: load persisted theme and resume live session if stored, otherwise boot into Bangkok Demo.
  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      try {
        const [savedTheme, stored] = await Promise.all([
          AsyncStorage.getItem(THEME_PREF_KEY).catch(() => null),
          getStoredAuth(),
        ]);
        if (!active) return;

        if (savedTheme === "system" || savedTheme === "light" || savedTheme === "dark") {
          setThemePreferenceState(savedTheme);
        }

        if (stored) {
          setMode("live");
          setUserEmail(stored.email);
          try {
            const [dash, act] = await Promise.all([liveClient.getDashboard(), liveClient.getActivity()]);
            if (!active) return;
            setDashboard(dash);
            setActivity(act);
            setError(null);
          } catch (err) {
            if (!active) return;
            recordError("AppContext.bootLive", err);
            if (!(err instanceof ApiError && err.status === 401)) {
              setError(err instanceof Error ? err.message : "Could not reach Live Server.");
            }
          }
        } else {
          const [dash, act] = await Promise.all([demoClient.getDashboard(), demoClient.getActivity()]);
          if (!active) return;
          setDashboard(dash);
          setActivity(act);
        }
      } catch (err) {
        if (!active) return;
        recordError("AppContext.boot", err);
        setError(err instanceof Error ? err.message : "Could not initialize app data.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
    // Run once against initial mount; live/demo switching is driven by enterLiveMode/enterDemoMode/signOut.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const enterDemoMode = useCallback(async () => {
    setError(null);
    setMode("demo");
    setUserEmail("");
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

  const loadOrResetDemo = useCallback(async () => {
    if (mode === "live") {
      setError(null);
      const res = await liveClient.loadDemo();
      const [dash, act, grp] = await Promise.all([
        liveClient.getDashboard(),
        liveClient.getActivity(),
        liveClient.getGroup(res.groupId),
      ]);
      setDashboard(dash);
      setActivity(act);
      setGroupsCache((prev) => ({ ...prev, [res.groupId]: grp }));
      return res.groupId;
    }
    return enterDemoMode();
  }, [enterDemoMode, liveClient, mode]);

  const enterLiveMode = useCallback(
    async (email: string) => {
      setError(null);
      try {
        const [dash, act] = await Promise.all([liveClient.getDashboard(), liveClient.getActivity()]);
        setMode("live");
        setUserEmail(email);
        setGroupsCache({});
        setDashboard(dash);
        setActivity(act);
      } catch (err) {
        if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
          await clearStoredAuth();
        }
        throw err;
      }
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
    await enterDemoMode();
  }, [apiBaseUrl, enterDemoMode, mode]);

  const value: AppContextValue = {
    mode,
    userEmail,
    apiBaseUrl,
    setApiBaseUrl,
    billScanEnabled: __DEV__ ? billScanEnabledState : false,
    setBillScanEnabled,
    splitSubTab,
    setSplitSubTab,
    themePreference: themePreferenceState,
    setThemePreference,
    theme,
    client,
    dashboard,
    activity,
    groupsCache,
    loading,
    error,
    clearError,
    accountSheetOpen,
    setAccountSheetOpen,
    refreshAll,
    refreshGroup,
    enterDemoMode,
    loadOrResetDemo,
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
