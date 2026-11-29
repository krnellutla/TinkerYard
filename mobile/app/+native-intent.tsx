export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  try {
    const parsed = new URL(path, "https://www.tinkeryard.dev");
    const normalizedPath = parsed.pathname.replace(/\/+$/, "");
    if (normalizedPath === "/tallyback" || parsed.host === "tallyback") {
      const groupId = parsed.searchParams.get("g")?.trim();
      if (groupId) {
        return `/group/${encodeURIComponent(groupId)}`;
      }
      return "/(tabs)";
    }
  } catch {
    // Fall back to Expo Router default handling
  }
  return path;
}
