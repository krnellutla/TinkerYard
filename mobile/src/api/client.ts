import AsyncStorage from "@react-native-async-storage/async-storage";
import { debts, netBalances } from "@tallyback/split/lib/balances";
import { demoExpiresAt, isDemoExpired, isDemoGroupName } from "@tallyback/split/lib/demoPolicy";
import { splitAmount, type Amounts, type Split } from "@tallyback/split/lib/split";
import type { Trip } from "@tallyback/split/lib/trip";
import type {
  Activity,
  Category,
  Comment,
  Dashboard,
  Expense,
  Friend,
  GroupDetail,
  GroupKind,
  GroupSummary,
} from "@tallyback/split/lib/types";
import { buildDemoGroups, DEMO_GROUP_ID } from "@/data/demoSeed";
import { FALLBACK_SGD_RATES } from "@/data/fallbackRates";
import { recordError } from "@/utils/diagnostics";
import { authHeadersFor, clearStoredAuth, fetchWithTimeout, getStoredAuth } from "./auth";

const DEMO_STORAGE_KEY = "@tallyback/mobile-demo-v1";

export interface EntryInput {
  kind: "expense" | "payment";
  description: string;
  amount: number;
  category: Category;
  date: string;
  paid: Amounts;
  split?: Split;
  from?: string;
  to?: string;
  notes?: string;
  original?: { currency: string; amount: number; rate: number } | null;
}

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export interface GroupMemberInput {
  name: string;
  email?: string;
}

export interface CreateGroupInput {
  name: string;
  kind: GroupKind;
  currency: string;
  members: GroupMemberInput[];
  trip?: Trip | null;
}

export interface FeedbackInput {
  kind: "idea" | "problem" | "praise";
  mood: number | null;
  message: string;
  page: string;
}

export interface RateTable {
  base: string;
  date: string;
  source: string;
  rates: Record<string, number>;
}

export interface TallyBackClient {
  getDashboard(): Promise<Dashboard>;
  getGroup(id: string): Promise<GroupDetail>;
  createGroup(input: CreateGroupInput): Promise<{ id: string }>;
  updateGroup(id: string, patch: Partial<Pick<GroupDetail, "name" | "kind" | "currency" | "simplify" | "trip">>): Promise<void>;
  saveEntry(groupId: string, input: EntryInput, expenseId?: string): Promise<void>;
  deleteEntry(groupId: string, expenseId: string): Promise<void>;
  restoreEntry(groupId: string, expenseId: string): Promise<void>;
  addComment(groupId: string, expenseId: string, text: string): Promise<void>;
  deleteComment(groupId: string, expenseId: string, commentId: string): Promise<void>;
  getActivity(): Promise<Activity[]>;
  getRates(base: string): Promise<RateTable>;
  loadDemo(): Promise<{ groupId: string }>;
  resetDemo(): Promise<{ groupId: string }>;
  submitFeedback?(input: FeedbackInput): Promise<void>;
}

function recomputeGroup(g: GroupDetail): GroupDetail {
  const live = g.expenses.filter((e) => !e.deleted);
  const memberIds = g.members.map((m) => m.id);
  return {
    ...g,
    balances: netBalances(live, memberIds),
    debts: debts(live, g.simplify),
  };
}

interface StoredDemoPayload {
  seededAt: string | null;
  groups: GroupDetail[];
}

const isSeededDemo = (g: GroupDetail) => g.id.startsWith("demo-") || isDemoGroupName(g.name);

function deriveDashboard(groups: GroupDetail[], demoExpiry: string | null, meEmail = ""): Dashboard {
  const summaries: GroupSummary[] = groups.map((g) => ({
    id: g.id,
    name: g.name,
    kind: g.kind,
    currency: g.currency,
    members: g.members.filter((m) => !m.removed).length,
    myBalance: g.balances[g.meId] ?? 0,
    updatedAt: g.expenses[0]?.createdAt ?? new Date().toISOString(),
    demoExpiresAt: isSeededDemo(g) ? demoExpiry : null,
  }));

  const totals: Record<string, { owe: number; owed: number }> = {};
  for (const s of summaries) {
    totals[s.currency] ??= { owe: 0, owed: 0 };
    if (s.myBalance > 0) totals[s.currency].owed += s.myBalance;
    else if (s.myBalance < 0) totals[s.currency].owe += Math.abs(s.myBalance);
  }

  // Pairwise balances against "meId" across every group
  const friendMap = new Map<string, Friend>();
  for (const g of groups) {
    const live = g.expenses.filter((e) => !e.deleted);
    const pairDebts = debts(live, false);
    for (const m of g.members) {
      if (m.id === g.meId || m.removed) continue;
      let delta = 0;
      for (const t of pairDebts) {
        if (t.from === m.id && t.to === g.meId) delta += t.amount;
        if (t.from === g.meId && t.to === m.id) delta -= t.amount;
      }
      const key = (m.email ?? m.name).toLowerCase();
      const existing = friendMap.get(key) ?? {
        key,
        name: m.name,
        email: m.email,
        balances: {},
        groups: [],
      };
      existing.balances[g.currency] = (existing.balances[g.currency] ?? 0) + delta;
      if (delta !== 0) {
        existing.groups.push({
          groupId: g.id,
          groupName: g.name,
          currency: g.currency,
          amount: delta,
        });
      }
      friendMap.set(key, existing);
    }
  }

  return {
    me: { email: meEmail },
    groups: summaries,
    friends: [...friendMap.values()].sort((a, b) => a.name.localeCompare(b.name)),
    totals,
    deleted: [],
  };
}

/**
 * Zero-setup Offline Demo client backed by shared `@tallyback/split/lib/*` math and AsyncStorage.
 * Seeded demo groups automatically purge 14 days after creation (`DEMO_TTL_DAYS`).
 */
export class DemoApiClient implements TallyBackClient {
  private groups: GroupDetail[] | null = null;
  private seededAt: string | null = null;

  private async ensureLoaded(): Promise<GroupDetail[]> {
    if (this.groups) {
      if (this.seededAt && isDemoExpired(this.seededAt)) {
        this.groups = this.groups.filter((g) => !isSeededDemo(g));
        this.seededAt = null;
        await this.persist();
      }
      return this.groups;
    }

    try {
      const raw = await AsyncStorage.getItem(DEMO_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as GroupDetail[] | StoredDemoPayload;
        if (Array.isArray(parsed) && parsed.length > 0) {
          this.seededAt = new Date().toISOString();
          this.groups = parsed.map(recomputeGroup);
          await this.persist();
          return this.groups;
        }
        if (parsed && !Array.isArray(parsed) && Array.isArray(parsed.groups)) {
          const expired = parsed.seededAt ? isDemoExpired(parsed.seededAt) : false;
          this.seededAt = expired ? null : parsed.seededAt;
          this.groups = (expired ? parsed.groups.filter((g) => !isSeededDemo(g)) : parsed.groups).map(recomputeGroup);
          if (expired) await this.persist();
          return this.groups;
        }
      }
    } catch {
      // Fall back to fresh Bangkok demo seed
    }
    this.seededAt = new Date().toISOString();
    this.groups = buildDemoGroups().map(recomputeGroup);
    await this.persist();
    return this.groups;
  }

  private async persist() {
    if (!this.groups) return;
    const payload: StoredDemoPayload = { seededAt: this.seededAt, groups: this.groups };
    await AsyncStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(payload)).catch(() => undefined);
  }

  private demoExpiry(): string | null {
    return this.seededAt ? demoExpiresAt(this.seededAt) : null;
  }

  async getDashboard(): Promise<Dashboard> {
    const groups = await this.ensureLoaded();
    return deriveDashboard(groups, this.demoExpiry());
  }

  async getGroup(id: string): Promise<GroupDetail> {
    const groups = await this.ensureLoaded();
    const found = groups.find((g) => g.id === id);
    if (!found) throw new Error("Group not found in offline demo");
    return {
      ...found,
      demoExpiresAt: isSeededDemo(found) ? this.demoExpiry() : null,
    };
  }

  async createGroup(input: CreateGroupInput): Promise<{ id: string }> {
    const groups = await this.ensureLoaded();
    const id = `grp-${Date.now()}`;
    const members = [
      { id: `${id}-me`, name: "You", email: null, joined: true, removed: false },
      ...input.members
        .map((m) => ({
          name: m.name.trim(),
          email: m.email?.trim() ? m.email.trim().toLowerCase() : null,
        }))
        .filter((m) => m.name && m.name.toLowerCase() !== "you")
        .map((m, i) => ({
          id: `${id}-m${i}`,
          name: m.name,
          email: m.email,
          joined: false,
          removed: false,
        })),
    ];
    const next: GroupDetail = {
      id,
      name: input.name.trim() || "New Group",
      kind: input.kind,
      currency: input.currency,
      simplify: true,
      meId: members[0].id,
      members,
      expenses: [],
      comments: [],
      activity: [],
      balances: Object.fromEntries(members.map((m) => [m.id, 0])),
      debts: [],
      trip: input.trip ?? null,
      tab: null,
    };
    this.groups = [next, ...groups];
    await this.persist();
    return { id };
  }

  async updateGroup(
    id: string,
    patch: Partial<Pick<GroupDetail, "name" | "kind" | "currency" | "simplify" | "trip">>,
  ): Promise<void> {
    const groups = await this.ensureLoaded();
    this.groups = groups.map((g) => (g.id === id ? recomputeGroup({ ...g, ...patch }) : g));
    await this.persist();
  }

  async saveEntry(groupId: string, input: EntryInput, expenseId?: string): Promise<void> {
    const groups = await this.ensureLoaded();
    const g = groups.find((x) => x.id === groupId);
    if (!g) throw new Error("Group not found");

    const now = new Date().toISOString();
    let newExpense: Expense;

    if (input.kind === "payment") {
      if (!input.from || !input.to) throw new Error("Select both payer and recipient.");
      const fromName = g.members.find((m) => m.id === input.from)?.name ?? "Someone";
      const toName = g.members.find((m) => m.id === input.to)?.name ?? "Someone";
      newExpense = {
        id: expenseId ?? `pay-${Date.now()}`,
        kind: "payment",
        description: `${fromName} paid ${toName}`,
        amount: input.amount,
        category: "general",
        date: input.date,
        paid: { [input.from]: input.amount },
        owed: { [input.to]: input.amount },
        split: null,
        notes: input.notes ?? "",
        hasReceipt: false,
        original: null,
        repeat: "never",
        nextRepeat: null,
        createdBy: "You",
        createdAt: now,
        deleted: false,
      };
    } else {
      if (!input.split) throw new Error("Missing split configuration");
      const splitRes = splitAmount(input.amount, input.split);
      if (!splitRes.ok) throw new Error(splitRes.error);
      const existing = expenseId ? g.expenses.find((e) => e.id === expenseId) : undefined;
      newExpense = {
        id: expenseId ?? `exp-${Date.now()}`,
        kind: "expense",
        description: input.description.trim() || "Expense",
        amount: input.amount,
        category: input.category,
        date: input.date,
        paid: input.paid,
        owed: splitRes.owed,
        split: input.split,
        notes: input.notes ?? "",
        hasReceipt: existing?.hasReceipt ?? false,
        original: input.original ?? null,
        repeat: "never",
        nextRepeat: null,
        createdBy: "You",
        createdAt: existing?.createdAt ?? now,
        deleted: false,
      };
    }

    const updatedExpenses = expenseId
      ? g.expenses.map((e) => (e.id === expenseId ? newExpense : e))
      : [newExpense, ...g.expenses];

    const act: Activity = {
      id: `act-${Date.now()}`,
      groupId: g.id,
      groupName: g.name,
      actor: "You",
      text: `${expenseId ? "Updated" : "Added"} ${newExpense.description}`,
      expenseId: newExpense.id,
      createdAt: now,
      mine: true,
    };

    this.groups = groups.map((x) =>
      x.id === groupId
        ? recomputeGroup({ ...x, expenses: updatedExpenses, activity: [act, ...x.activity] })
        : x,
    );
    await this.persist();
  }

  async deleteEntry(groupId: string, expenseId: string): Promise<void> {
    const groups = await this.ensureLoaded();
    this.groups = groups.map((g) =>
      g.id === groupId
        ? recomputeGroup({
            ...g,
            expenses: g.expenses.map((e) => (e.id === expenseId ? { ...e, deleted: true } : e)),
          })
        : g,
    );
    await this.persist();
  }

  async restoreEntry(groupId: string, expenseId: string): Promise<void> {
    const groups = await this.ensureLoaded();
    this.groups = groups.map((g) =>
      g.id === groupId
        ? recomputeGroup({
            ...g,
            expenses: g.expenses.map((e) => (e.id === expenseId ? { ...e, deleted: false } : e)),
          })
        : g,
    );
    await this.persist();
  }

  async addComment(groupId: string, expenseId: string, text: string): Promise<void> {
    const clean = text.trim();
    if (!clean) return;
    const groups = await this.ensureLoaded();
    const comment: Comment = {
      id: `cmt-${Date.now()}`,
      expenseId,
      author: "You",
      body: clean,
      createdAt: new Date().toISOString(),
      mine: true,
    };
    this.groups = groups.map((g) =>
      g.id === groupId ? { ...g, comments: [...g.comments, comment] } : g,
    );
    await this.persist();
  }

  async deleteComment(groupId: string, _expenseId: string, commentId: string): Promise<void> {
    const groups = await this.ensureLoaded();
    this.groups = groups.map((g) =>
      g.id === groupId ? { ...g, comments: g.comments.filter((c) => c.id !== commentId) } : g,
    );
    await this.persist();
  }

  async getActivity(): Promise<Activity[]> {
    const groups = await this.ensureLoaded();
    return groups
      .flatMap((g) => g.activity)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async getRates(base: string): Promise<RateTable> {
    if (base === "SGD") return FALLBACK_SGD_RATES;
    const basePerSgd = FALLBACK_SGD_RATES.rates[base] ?? 1;
    const rates: Record<string, number> = {};
    for (const [k, v] of Object.entries(FALLBACK_SGD_RATES.rates)) {
      rates[k] = Number((v / basePerSgd).toFixed(6));
    }
    return { base, date: FALLBACK_SGD_RATES.date, source: "offline-reference", rates };
  }

  async loadDemo(): Promise<{ groupId: string }> {
    return this.resetDemo();
  }

  async resetDemo(): Promise<{ groupId: string }> {
    const current = await this.ensureLoaded();
    const userGroups = current.filter((g) => !isSeededDemo(g));
    this.seededAt = new Date().toISOString();
    this.groups = [...buildDemoGroups(), ...userGroups].map(recomputeGroup);
    await this.persist();
    return { groupId: DEMO_GROUP_ID };
  }
}

/**
 * Live Next.js Backend client authenticating with the SecureStore Better Auth bearer token or session cookie.
 */
export class LiveApiClient implements TallyBackClient {
  constructor(
    private readonly getBaseUrl: () => string,
    private readonly onUnauthorized?: () => void,
  ) {}

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const baseUrl = this.getBaseUrl().replace(/\/+$/, "");
    const auth = await getStoredAuth();
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Origin: new URL(baseUrl).origin,
      ...authHeadersFor(auth),
      ...((init.headers as Record<string, string>) ?? {}),
    };

    let res: Response;
    try {
      res = await fetchWithTimeout(`${baseUrl}${path}`, {
        ...init,
        credentials: "omit",
        headers,
      });
    } catch (err) {
      recordError(`API ${path}`, err);
      throw err;
    }

    if (!res.ok) {
      const errBody = await res.json().catch(() => null);
      const msg = errBody?.error ?? errBody?.message ?? `Request failed (${res.status})`;
      recordError(`API ${path}`, `${res.status}: ${msg}`);
      if (res.status === 401) {
        await clearStoredAuth();
        this.onUnauthorized?.();
      }
      throw new ApiError(res.status, msg);
    }
    return (await res.json()) as T;
  }

  getDashboard = () => this.request<Dashboard>("/api/tallyback/groups");
  getGroup = (id: string) => this.request<GroupDetail>(`/api/tallyback/groups/${id}`);
  createGroup = (input: CreateGroupInput) =>
    this.request<{ id: string }>("/api/tallyback/groups", {
      method: "POST",
      body: JSON.stringify({
        name: input.name,
        kind: input.kind,
        currency: input.currency,
        members: input.members
          .map((m) => ({
            name: m.name.trim(),
            ...(m.email?.trim() ? { email: m.email.trim().toLowerCase() } : {}),
          }))
          .filter((m) => m.name.length > 0),
        ...(input.trip ? { trip: input.trip } : {}),
      }),
    });
  updateGroup = (id: string, patch: Partial<Pick<GroupDetail, "name" | "kind" | "currency" | "simplify" | "trip">>) =>
    this.request<void>(`/api/tallyback/groups/${id}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    });
  saveEntry = (groupId: string, input: EntryInput, expenseId?: string) =>
    this.request<void>(
      expenseId ? `/api/tallyback/groups/${groupId}/expenses/${expenseId}` : `/api/tallyback/groups/${groupId}/expenses`,
      {
        method: expenseId ? "PATCH" : "POST",
        body: JSON.stringify(input),
      },
    );
  deleteEntry = (groupId: string, expenseId: string) =>
    this.request<void>(`/api/tallyback/groups/${groupId}/expenses/${expenseId}`, { method: "DELETE" });
  restoreEntry = (groupId: string, expenseId: string) =>
    this.request<void>(`/api/tallyback/groups/${groupId}/expenses/${expenseId}`, {
      method: "PATCH",
      body: JSON.stringify({ restore: true }),
    });
  addComment = (groupId: string, expenseId: string, text: string) =>
    this.request<void>(`/api/tallyback/groups/${groupId}/expenses/${expenseId}/comments`, {
      method: "POST",
      body: JSON.stringify({ text }),
    });
  deleteComment = (groupId: string, expenseId: string, commentId: string) =>
    this.request<void>(
      `/api/tallyback/groups/${groupId}/expenses/${expenseId}/comments?commentId=${encodeURIComponent(commentId)}`,
      { method: "DELETE" },
    );
  getActivity = async () => (await this.request<{ activity: Activity[] }>("/api/tallyback/activity")).activity;
  getRates = (base: string) => this.request<RateTable>(`/api/tallyback/rates?base=${encodeURIComponent(base)}`);
  loadDemo = () => this.request<{ groupId: string }>("/api/tallyback/demo", { method: "POST" });
  resetDemo = () => this.loadDemo();
  submitFeedback = (input: FeedbackInput) =>
    this.request<void>("/api/feedback", {
      method: "POST",
      body: JSON.stringify({ app: "tallyback", ...input }),
    });
}
