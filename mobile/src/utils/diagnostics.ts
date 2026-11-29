import Constants from "expo-constants";
import { Platform } from "react-native";

export interface DiagnosticErrorEntry {
  at: string;
  source: string;
  message: string;
}

const MAX_ERRORS = 15;
const errorRing: DiagnosticErrorEntry[] = [];

export function recordError(source: string, err: unknown): void {
  const message = err instanceof Error ? err.message : String(err ?? "Unknown error");
  errorRing.unshift({
    at: new Date().toISOString(),
    source,
    message: message.slice(0, 400),
  });
  if (errorRing.length > MAX_ERRORS) {
    errorRing.length = MAX_ERRORS;
  }
}

export function getRecentErrors(): DiagnosticErrorEntry[] {
  return [...errorRing];
}

export function getAppVersionInfo(): {
  version: string;
  build: string;
  os: string;
  osVersion: string;
} {
  const expoConfig = Constants.expoConfig;
  const version = expoConfig?.version ?? "1.0.0";
  const build =
    Platform.OS === "ios"
      ? String(expoConfig?.ios?.buildNumber ?? "1")
      : String(expoConfig?.android?.versionCode ?? "1");
  return {
    version,
    build,
    os: Platform.OS,
    osVersion: String(Platform.Version),
  };
}

export function formatDiagnosticBlock(mode: string, apiBaseUrl: string): string {
  const info = getAppVersionInfo();
  let apiHost = apiBaseUrl;
  try {
    apiHost = new URL(apiBaseUrl).host;
  } catch {
    // keep raw string
  }
  const lines = [
    `App: TallyBack v${info.version} (build ${info.build})`,
    `OS: ${info.os} ${info.osVersion}`,
    `Mode: ${mode} (${apiHost})`,
  ];
  if (errorRing.length > 0) {
    lines.push("Recent Errors:");
    for (const e of errorRing.slice(0, 5)) {
      lines.push(`- [${e.at}] ${e.source}: ${e.message}`);
    }
  }
  return lines.join("\n");
}
