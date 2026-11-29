"use client";

import { Loading } from "@ui/ProgressRing";
import { Description } from "@heroui/react/description";
import { Dropdown } from "@heroui/react/dropdown";
import { Header } from "@heroui/react/header";
import { Label } from "@heroui/react/label";
import { Separator } from "@heroui/react/separator";
import { useCallback, useEffect, useMemo, useState } from "react";
import { myShare } from "../lib/balances";
import { CURRENCIES, CURRENCY_NAMES, formatMoney, formatRate } from "../lib/money";
import { demoDaysLeftFromExpiry } from "../lib/demoPolicy";
import { GROUP_KINDS, categoryOf, kindOf, type Expense, type GroupDetail, type GroupKind } from "../lib/types";
import { ActivityList } from "./Dashboard";
import { ExpenseForm, PaymentForm } from "./EntryForms";
import { SettleUp } from "./SettleUp";
import { RoundsCard, StartRounds } from "./Rounds";
import { TripForm, TripSummaryText } from "./Trip";
import { lastPaidDates, payOrder } from "../lib/turns";
import { tripLength, tripSummary } from "../lib/trip";
import { REPEATS } from "../lib/repeat";
import type { BillDraft } from "../lib/fromBill";
import { Avatar, ErrorNote, Sheet, Tabs, api, errorText, field, fieldBase, iconButton, primary, secondary, when } from "./kit";
import { ReceiptViewer, receiptUrl, useReceiptPickers } from "./receipt";
import { ENABLE_BILL_SCAN } from "@tallyback/ui/Home";
import { categoryBreakdown, currencyBreakdown, dailySpending, memberComparison } from "../lib/analytics";
import { CategoryDonutChart, CurrencyExposureCard, DailySpendChart, MemberPaidVsShareChart } from "./Charts";

// One group: its expenses, who owes whom, spending totals and trip analytics, plus its settings.
type Tab = "expenses" | "balances" | "totals" | "trip";
type Open =
  | { kind: "add"; file?: File }
  | { kind: "edit"; expense: Expense }
  | { kind: "pay"; preset?: { from: string; to: string; amount: number } }
  | { kind: "settle"; preset?: { from: string; to: string; amount: number } }
  | { kind: "detail"; id: string }
  | { kind: "settings" }
  | { kind: "rounds" }
  | { kind: "trip-edit" }
  | null;

// `draft`: arrived from "Split this bill", so the pre-filled expense form opens once the group loads.
export function GroupView({ id, onBack, draft, onDraftDone }: { id: string; onBack: () => void; draft?: BillDraft | null; onDraftDone?: () => void }) {
  const [g, setG] = useState<GroupDetail | null>(null);
  const [tab, setTab] = useState<Tab>("expenses");
  const [open, setOpen] = useState<Open>(null);
  const [showDeleted, setShowDeleted] = useState(false);
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(() => api<GroupDetail>(`/groups/${id}`).then(setG, (e) => setError(errorText(e))), [id]);
  useEffect(() => {
    reload();
  }, [reload]);
  // While rounds are going, keep everyone's phone on the same turn.
  const live = !!g?.tab;
  useEffect(() => {
    if (!live) return;
    const tick = () => document.visibilityState === "visible" && reload();
    const t = setInterval(tick, 10_000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [live, reload]);
  useEffect(() => {
    if (draft && g) setOpen((o) => o ?? { kind: "add" });
  }, [draft, g]);
  const saved = () => {
    if (open?.kind === "add") onDraftDone?.();
    setOpen(null);
    reload();
  };

  // The Scan button opens the camera straight away; the photo then opens the form, already being read.
  const scan = useReceiptPickers((file) => setOpen({ kind: "add", file }));

  if (!g)
    return (
      <section className="space-y-4">
        <button onClick={onBack} className={`${iconButton} -ml-3 w-auto px-3 text-sm text-muted`}>
          ← All groups
        </button>
        {error ? (
          <ErrorNote text={error} />
        ) : (
          <Loading label="Opening the group" expectedMs={1500} className="pt-16" />
        )}
      </section>
    );

  const nameOf = (mid: string) => (mid === g.meId ? "You" : (g.members.find((m) => m.id === mid)?.name ?? "Someone"));
  const mine = g.balances[g.meId] ?? 0;
  const deleted = g.expenses.filter((e) => e.deleted).length;
  // Search, like Splitwise's expense filters: what it was for, the notes, who paid, or the amount.
  const q = query.trim().toLowerCase();
  const matches = (e: Expense) =>
    !q ||
    [e.description, e.notes, categoryOf(e.category).label, ...Object.keys(e.paid).map(nameOf), (e.amount / 100).toFixed(2)].some((t) => t.toLowerCase().includes(q));
  const shown = g.expenses.filter((e) => (showDeleted || !e.deleted) && matches(e));
  const detail = open?.kind === "detail" ? g.expenses.find((e) => e.id === open.id) : undefined;
  const active = g.members.filter((m) => !m.removed);
  // The one thing to do next: pay who you owe, nudge who owes you, or nothing at all.
  const iOwe = g.debts.filter((t) => t.from === g.meId).sort((a, b) => b.amount - a.amount)[0];
  const owesMe = g.debts.filter((t) => t.to === g.meId);
  // Whose turn to pay for the next thing: whoever owes the group the most.
  const nextPayer = active.length > 1 && g.expenses.some((e) => !e.deleted) ? payOrder(active.map((m) => m.id), g.balances, lastPaidDates(g.expenses))[0] : null;
  const headerSub = [
    g.trip
      ? `${g.trip.destination} · ${g.trip.start.slice(5)} to ${g.trip.end.slice(5)} · ${g.trip.currency} → ${g.currency}`
      : `${active.length} members · ${g.currency}`,
    g.demoExpiresAt ? `Demo · ${demoDaysLeftFromExpiry(g.demoExpiresAt)}d left` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <section className="space-y-4 pb-24">
      <div className="-mx-1 flex items-center justify-between gap-2">
        <button onClick={onBack} aria-label="All groups" className={`${iconButton} text-xl text-muted`}>
          ←
        </button>
        <div className="min-w-0 flex-1 text-center">
          <h1 className="flex items-center justify-center gap-1.5 truncate text-base font-semibold">
            <span aria-hidden="true">{kindOf(g.kind).icon}</span>
            <span className="truncate">{g.name}</span>
          </h1>
          <p className="truncate text-xs text-muted">{headerSub}</p>
        </div>
        <GroupMenu
          g={g}
          canStartRounds={!g.tab && active.length > 1}
          canRemind={owesMe.length > 0}
          deletedCount={deleted}
          showDeleted={showDeleted}
          onAction={(action) => {
            if (action === "settings") setOpen({ kind: "settings" });
            else if (action === "trip") {
              if (g.trip) setTab("trip");
              else setOpen({ kind: "trip-edit" });
            }
            else if (action === "rounds") setOpen({ kind: "rounds" });
            else if (action === "settle") setOpen({ kind: "settle" });
            else if (action === "remind") window.open(`https://wa.me/?text=${encodeURIComponent(formatSettlementWhatsApp(g, nameOf))}`, "_blank");
            else if (action === "deleted") {
              setShowDeleted((v) => !v);
              setTab("expenses");
            } else if (action === "export") window.location.href = `/api/tallyback/groups/${g.id}/export`;
          }}
        />
      </div>

      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: "expenses", label: "Expenses" },
          { id: "balances", label: "Balances" },
          { id: "totals", label: "Totals" },
          { id: "trip", label: "Trip" },
        ]}
      />
      <ErrorNote text={error} />

      {tab === "expenses" && (
        <div className="space-y-3">
          <div className="overflow-hidden rounded-2xl bg-ink p-4 text-white">
            <div className="flex items-start justify-between gap-2">
              <p className="text-xs text-white/70">Your net balance</p>
              <span className="flex shrink-0 -space-x-1.5" aria-label={`${active.length} members`}>
                {active.slice(0, 4).map((m) => (
                  <span
                    key={m.id}
                    className={`flex h-6 w-6 items-center justify-center rounded-full text-[9px] font-bold text-white ring-2 ring-ink ${
                      (g.balances[m.id] ?? 0) > 0 ? "bg-[#15803D]" : "bg-[#35322D]"
                    }`}
                  >
                    {m.name.slice(0, 2).toUpperCase()}
                  </span>
                ))}
                {active.length > 4 && (
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/20 text-[9px] font-bold text-white ring-2 ring-ink">
                    +{active.length - 4}
                  </span>
                )}
              </span>
            </div>

            <p
              className={`mt-1.5 truncate text-2xl font-bold leading-tight tracking-tight tabular-nums ${
                mine > 0 ? "text-[#4ADE80]" : mine < 0 ? "text-[#FB923C]" : "text-white"
              }`}
            >
              {mine > 0 ? `Gets back ${formatMoney(mine, g.currency)}` : mine < 0 ? `You owe ${formatMoney(Math.abs(mine), g.currency)}` : "Settled up"}
            </p>

            <div className="mt-3 flex gap-2">
              <button
                onClick={() => setOpen({ kind: "settle", preset: iOwe ?? owesMe[0] })}
                className="min-h-10 min-w-0 flex-1 truncate rounded-xl bg-white px-3 text-xs font-semibold text-ink active:scale-[.98]"
              >
                {iOwe ? `Pay ${nameOf(iOwe.to)} ${formatMoney(iOwe.amount, g.currency)}` : "Settle up"}
              </button>
              <button
                onClick={() => setTab("trip")}
                className="min-h-10 shrink-0 rounded-xl bg-white/12 px-3.5 text-xs font-semibold text-white active:scale-[.98]"
              >
                ✈️ Trip &amp; FX
              </button>
            </div>

            {!g.tab && active.length > 1 && (
              <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-white/10 pt-2 text-xs text-white/75">
                <span className="min-w-0 truncate">
                  {nextPayer ? (nextPayer === g.meId ? "🫵 Your turn to pay next" : `👉 ${nameOf(nextPayer)}'s turn next`) : ""}
                </span>
                <button onClick={() => setOpen({ kind: "rounds" })} className="shrink-0 font-medium text-white underline underline-offset-4">
                  🍻 Rounds
                </button>
              </div>
            )}
          </div>

          {g.tab && <RoundsCard g={g} nameOf={nameOf} onChanged={reload} />}
          {/* The floating buttons would cover the round buttons, so they sit here while rounds are on. */}
          {g.tab && (
            <div className="flex gap-2">
              {ENABLE_BILL_SCAN && (
                <button onClick={scan.takePhoto} className={`${secondary} flex-1`}>
                  Scan receipt
                </button>
              )}
              <button onClick={() => setOpen({ kind: "add" })} className={`${ENABLE_BILL_SCAN ? secondary : primary} flex-1`}>
                + Add an expense
              </button>
            </div>
          )}

          {g.expenses.length > 5 && (
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search expenses"
              aria-label="Search expenses"
              className={`${fieldBase} h-11 w-full text-base`}
            />
          )}
          {q && shown.length === 0 && <p className="py-6 text-center text-sm text-muted">Nothing matches “{query.trim()}”.</p>}
          {!q && shown.length === 0 && (
            <div className="rounded-3xl border border-dashed border-line p-6 text-center">
              <p className="font-semibold">No expenses yet</p>
              <p className="mt-1 text-sm text-muted">
                {ENABLE_BILL_SCAN
                  ? "Snap the receipt and TallyBack fills in the amount and items, then checks the maths."
                  : "Add a shared expense or split a receipt item by item with the group."}
              </p>
              {ENABLE_BILL_SCAN ? (
                <>
                  <button onClick={scan.takePhoto} className={`${primary} mt-4`}>
                    Scan your first receipt
                  </button>
                  <button onClick={() => setOpen({ kind: "add" })} className="mt-2 min-h-11 text-sm text-muted underline underline-offset-4">
                    or type it in
                  </button>
                </>
              ) : (
                <button onClick={() => setOpen({ kind: "add" })} className={`${primary} mt-4`}>
                  + Add your first expense
                </button>
              )}
            </div>
          )}
          {days(shown).map(([day, items]) => (
            <div key={day}>
              <p className="sticky top-0 z-10 -mx-4 bg-paper/95 px-5 py-2 text-xs font-semibold uppercase tracking-wide text-muted backdrop-blur">{dayLabel(day)}</p>
              <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card">
                {items.map((e) => (
                  <li key={e.id}>
                    <ExpenseRow e={e} g={g} nameOf={nameOf} onClick={() => setOpen({ kind: "detail", id: e.id })} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
          {deleted > 0 && (
            <button onClick={() => setShowDeleted((s) => !s)} className="block w-full pt-2 text-center text-sm text-muted underline underline-offset-4">
              {showDeleted ? "Hide" : "Show"} {deleted} deleted
            </button>
          )}
        </div>
      )}

      {tab === "balances" && <Balances g={g} nameOf={nameOf} onPay={(preset) => setOpen({ kind: "settle", preset })} onChanged={reload} />}
      {tab === "totals" && <Totals g={g} />}
      {tab === "trip" && <TripTab g={g} onEditTrip={() => setOpen({ kind: "trip-edit" })} />}

      {/* Thumb-reach actions above the tab bar: only shown on the Expenses tab so other tabs stay unobstructed. */}
      {ENABLE_BILL_SCAN && scan.inputs}
      {tab === "expenses" && !open && !g.tab && g.expenses.length > 0 && (
        <div className="fixed right-4 z-30 flex items-center gap-3" style={{ bottom: "calc(var(--tabbar-h) + 16px)" }}>
          {ENABLE_BILL_SCAN && (
            <button onClick={scan.takePhoto} aria-label="Scan receipt" className="flex h-12 w-12 items-center justify-center rounded-full border border-line bg-card text-ink shadow-lg active:scale-95">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z" />
                <circle cx="12" cy="13" r="3.5" />
              </svg>
            </button>
          )}
          <button onClick={() => setOpen({ kind: "add" })} aria-label="Add expense" className="flex h-12 w-12 items-center justify-center rounded-full bg-ink text-2xl font-medium leading-none text-white shadow-lg active:scale-95">
            +
          </button>
        </div>
      )}

      {open?.kind === "add" && (
        <ExpenseForm
          group={g}
          initialFile={open.file}
          draft={draft}
          onClose={() => {
            onDraftDone?.();
            setOpen(null);
          }}
          onSaved={saved}
        />
      )}
      {open?.kind === "edit" &&
        (open.expense.kind === "payment" ? (
          <PaymentForm group={g} payment={open.expense} onClose={() => setOpen(null)} onSaved={saved} />
        ) : (
          <ExpenseForm group={g} expense={open.expense} onClose={() => setOpen(null)} onSaved={saved} />
        ))}
      {open?.kind === "settle" && <SettleUp group={g} initial={open.preset} onClose={() => setOpen(null)} onSaved={saved} onOther={() => setOpen({ kind: "pay" })} />}
      {open?.kind === "pay" && <PaymentForm group={g} preset={open.preset} onClose={() => setOpen(null)} onSaved={saved} />}
      {detail && <ExpenseDetail g={g} e={detail} nameOf={nameOf} onClose={() => setOpen(null)} onEdit={() => setOpen({ kind: "edit", expense: detail })} onChanged={reload} />}
      {open?.kind === "rounds" && <StartRounds g={g} onClose={() => setOpen(null)} onStarted={saved} />}
      {open?.kind === "trip-edit" && <TripForm g={g} onClose={() => setOpen(null)} onSaved={saved} />}
      {open?.kind === "settings" && <Settings g={g} onClose={() => setOpen(null)} onChanged={reload} onDeleted={onBack} />}
    </section>
  );
}

// Newest first, one block per day: "Today", "Yesterday", "Sat 8 Nov", and the year once it isn't this one.
function days(items: Expense[]): [string, Expense[]][] {
  const out = new Map<string, Expense[]>();
  for (const e of items) out.set(e.date, [...(out.get(e.date) ?? []), e]);
  return [...out];
}
function dayLabel(iso: string) {
  const d = new Date(`${iso}T00:00:00`);
  const t = new Date();
  const start = new Date(t.getFullYear(), t.getMonth(), t.getDate()).getTime();
  const diff = Math.round((start - d.getTime()) / 86_400_000);
  if (diff === 0) return "Today";
  if (diff === 1) return "Yesterday";
  return d.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short", ...(d.getFullYear() !== t.getFullYear() ? { year: "numeric" } : {}) });
}

function ExpenseRow({ e, g, nameOf, onClick }: { e: Expense; g: GroupDetail; nameOf: (id: string) => string; onClick: () => void }) {
  const share = myShare(e, g.meId);
  const payers = Object.keys(e.paid);
  const isPayment = e.kind === "payment";
  return (
    <button onClick={onClick} className={`flex min-h-16 w-full items-center gap-3 px-3 py-2.5 text-left active:bg-paper ${e.deleted ? "opacity-50" : ""}`}>
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-paper text-lg" aria-hidden="true">
        {isPayment ? "💸" : categoryOf(e.category).icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className={`flex items-center gap-1.5 font-medium ${e.deleted ? "line-through" : ""}`}>
          <span className="truncate">{isPayment ? `${nameOf(payers[0])} paid ${nameOf(Object.keys(e.owed)[0])}` : e.description}</span>
          {e.hasReceipt && (
            <span className="shrink-0 text-xs" role="img" aria-label="Has a receipt">
              🧾
            </span>
          )}
          {e.repeat !== "never" && !e.deleted && (
            <span className="shrink-0 text-xs" role="img" aria-label="Repeats">
              🔁
            </span>
          )}
        </span>
        <span className="block truncate text-xs text-muted">
          {isPayment ? "Payment" : `${payers.length > 1 ? `${payers.length} people` : nameOf(payers[0])} paid`} {formatMoney(e.amount, g.currency)}
          {e.original && ` · ${formatMoney(e.original.amount, e.original.currency)}`}
        </span>
      </span>
      <span className="shrink-0 text-right text-xs">
        {share === 0 ? (
          <span className="text-muted">{e.owed[g.meId] || e.paid[g.meId] ? "settled" : "not involved"}</span>
        ) : (
          <span className={share > 0 ? "text-good" : "text-bad"}>
            {isPayment ? (share > 0 ? "you paid" : "you received") : share > 0 ? "you lent" : "you borrowed"}
            <b className="block text-sm">{formatMoney(Math.abs(share), g.currency)}</b>
          </span>
        )}
      </span>
    </button>
  );
}

function formatSettlementWhatsApp(g: GroupDetail, nameOf: (id: string) => string): string {
  const activeCount = g.expenses.filter((e) => !e.deleted && e.kind === "expense").length;
  const totalSpent = g.expenses
    .filter((e) => !e.deleted && e.kind === "expense")
    .reduce((acc, e) => acc + e.amount, 0);
  const header = `🧾 *${g.name}* — TallyBack Settlement`;
  const sub = activeCount
    ? `${activeCount} shared expense${activeCount === 1 ? "" : "s"} (${formatMoney(totalSpent, g.currency)} total)${g.simplify ? " · simplified to fewest transfers" : ""}`
    : "Group balance summary";
  if (g.debts.length === 0) {
    return `${header}\n${sub}\n\n✅ Everyone is settled up!`;
  }
  const lines = g.debts.map((t, i) => `${i + 1}. *${nameOf(t.from)}* → *${nameOf(t.to)}*: ${formatMoney(t.amount, g.currency)}`);
  return `${header}\n${sub}\n\n*Who pays whom:*\n${lines.join("\n")}\n\n— Verified & split with TallyBack`;
}

function Balances({
  g,
  nameOf,
  onPay,
  onChanged,
}: {
  g: GroupDetail;
  nameOf: (id: string) => string;
  onPay: (preset: { from: string; to: string; amount: number }) => void;
  onChanged: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const people = g.members.filter((m) => !m.removed).sort((a, b) => (g.balances[b.id] ?? 0) - (g.balances[a.id] ?? 0));
  const summaryText = useMemo(() => formatSettlementWhatsApp(g, nameOf), [g, nameOf]);

  async function toggle() {
    setBusy(true);
    await api(`/groups/${g.id}`, "PATCH", { simplify: !g.simplify }).catch(() => {});
    await onChanged();
    setBusy(false);
  }

  function shareWhatsApp() {
    const url = `https://wa.me/?text=${encodeURIComponent(summaryText)}`;
    window.open(url, "_blank");
  }

  async function copySummary() {
    try {
      await navigator.clipboard.writeText(summaryText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  }

  return (
    <div className="space-y-3.5">
      {/* Net Standings */}
      <div className="rounded-2xl border border-line bg-card p-4">
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <h3 className="text-base font-bold">Net standings</h3>
          <span className="rounded-full bg-good-soft px-2.5 py-1 text-[10px] font-semibold text-good">Zero-sum verified</span>
        </div>
        <ul className="divide-y divide-line">
          {people.map((m) => {
            const bal = g.balances[m.id] ?? 0;
            const balColor = bal > 0 ? "text-good" : bal < 0 ? "text-bad" : "text-muted";
            return (
              <li key={m.id} className="flex items-center justify-between gap-3 py-2.5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <Avatar name={m.name} size={34} />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{m.id === g.meId ? `${m.name} (you)` : m.name}</p>
                    <p className="text-xs text-muted">{bal > 0 ? "gets back" : bal < 0 ? "owes" : "settled up"}</p>
                  </div>
                </div>
                <span className={`shrink-0 font-mono text-xs font-bold tabular-nums ${balColor}`}>
                  {bal > 0 ? "+" : bal < 0 ? "−" : ""}
                  {formatMoney(Math.abs(bal), g.currency)}
                </span>
              </li>
            );
          })}
        </ul>
      </div>

      {/* Simplify Debts Toggle */}
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-card p-4">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">Simplify debts</p>
          <p className="text-xs text-muted">
            {g.simplify ? `Fewest payments (${g.debts.length} transfers)` : `Pairwise debts (${g.debts.length} transfers)`}
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={g.simplify}
          aria-label="Simplify debts"
          disabled={busy}
          onClick={toggle}
          className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-colors disabled:opacity-50 ${
            g.simplify ? "bg-good" : "bg-line"
          }`}
        >
          <span
            className={`h-6 w-6 rounded-full bg-white shadow transition-transform ${
              g.simplify ? "translate-x-5" : "translate-x-0"
            }`}
          />
        </button>
      </div>

      {/* Suggested Transfers */}
      <div className="rounded-2xl border border-line bg-card p-4">
        <h3 className="mb-2.5 text-base font-bold">How to settle</h3>
        {g.debts.length === 0 ? (
          <p className="text-sm font-medium text-good">Everyone is settled up!</p>
        ) : (
          <ul className="divide-y divide-line">
            {g.debts.map((t) => (
              <li key={`${t.from}-${t.to}`} className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">
                    {nameOf(t.from)} → {nameOf(t.to)}
                  </p>
                  <p className={`font-mono text-base font-bold tabular-nums ${t.from === g.meId ? "text-bad" : "text-ink"}`}>
                    {formatMoney(t.amount, g.currency)}
                  </p>
                </div>
                <button
                  onClick={() => onPay(t)}
                  className="min-h-9 shrink-0 rounded-xl bg-ink px-3.5 text-xs font-semibold text-white active:scale-[.98]"
                >
                  Settle up
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* 1-Tap WhatsApp Tally */}
      {g.debts.length > 0 && (
        <div className="space-y-2.5 rounded-2xl border border-line bg-card p-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-bold">Send settlement summary</h3>
            <span className="rounded-full bg-good-soft px-2.5 py-1 text-[10px] font-semibold text-good">1-tap</span>
          </div>
          <pre className="whitespace-pre-wrap rounded-xl bg-paper p-3 font-mono text-[11px] leading-relaxed text-muted">
            {summaryText}
          </pre>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={shareWhatsApp}
              className="flex min-h-12 flex-[1.4] items-center justify-center gap-1.5 rounded-xl bg-wa px-3 text-xs font-semibold text-[#072613] active:scale-[.99]"
            >
              💬 Share on WhatsApp
            </button>
            <button
              type="button"
              onClick={copySummary}
              className="min-h-12 flex-1 rounded-xl border border-line bg-paper px-4 text-xs font-semibold text-ink active:scale-[.99]"
            >
              {copied ? "Copied ✓" : "Copy"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function Totals({ g }: { g: GroupDetail }) {
  const stats = useMemo(() => {
    const live = g.expenses.filter((e) => !e.deleted && e.kind === "expense");
    return {
      total: live.reduce((a, e) => a + e.amount, 0),
      myShare: live.reduce((a, e) => a + (e.owed[g.meId] ?? 0), 0),
      iPaid: live.reduce((a, e) => a + (e.paid[g.meId] ?? 0), 0),
      categories: categoryBreakdown(g.expenses),
      members: memberComparison(g.expenses, g.members),
    };
  }, [g]);
  const tile = (label: string, cents: number) => (
    <div className="min-w-0 rounded-2xl border border-line bg-card p-3">
      <p className="truncate text-xs text-muted">{label}</p>
      <p className="mt-1 truncate text-sm font-bold tabular-nums sm:text-base">{formatMoney(cents, g.currency)}</p>
    </div>
  );
  return (
    <div className="space-y-3.5">
      <div className="grid grid-cols-3 gap-2">
        {tile("Group total", stats.total)}
        {tile("Your share", stats.myShare)}
        {tile("You paid", stats.iPaid)}
      </div>
      {stats.categories.length > 0 ? (
        <>
          <CategoryDonutChart data={stats.categories} total={stats.total} currency={g.currency} />
          <MemberPaidVsShareChart rows={stats.members} currency={g.currency} meId={g.meId} />
        </>
      ) : (
        <p className="rounded-2xl border border-dashed border-line p-6 text-center text-sm text-muted">
          Add an expense to see category and member spending charts.
        </p>
      )}
      <p className="text-xs text-muted">Payments between members aren&apos;t spending, so they&apos;re left out here.</p>
    </div>
  );
}

function TripTab({ g, onEditTrip }: { g: GroupDetail; onEditTrip: () => void }) {
  const tripData = g.trip;
  const stats = useMemo(() => {
    const live = g.expenses.filter((e) => !e.deleted && e.kind === "expense");
    return {
      total: live.reduce((a, e) => a + e.amount, 0),
      daily: dailySpending(g.expenses),
      currencies: currencyBreakdown(g.expenses, g.currency),
    };
  }, [g]);
  const activeMembers = g.members.filter((m) => !m.removed);
  const tSummary = tripData ? tripSummary(tripData, g.expenses) : null;
  const tDays = tripData ? Math.max(1, tripLength(tripData)) : 1;
  const totalCents = tSummary?.total ?? stats.total;
  const perPersonCents = Math.round(totalCents / Math.max(1, activeMembers.length));
  const dailyAvgCents = tSummary?.perDay ?? (stats.daily.days.length ? stats.daily.averagePerDay : totalCents);
  const tripFxRate = tripData
    ? stats.currencies.find((c) => c.currency === tripData.currency)?.avgRate ?? null
    : null;

  function shareTripWrap() {
    const msg = tripData
      ? TripSummaryText(g)
      : `✈️ ${g.name} Summary\nTotal: ${formatMoney(totalCents, g.currency)}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, "_blank");
  }

  return (
    <div className="space-y-3.5">
      <div className="rounded-2xl bg-ink p-4 text-white">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-white/70">TRIP OVERVIEW</p>
        <p className="mt-0.5 truncate text-lg font-bold">✈️ {tripData?.destination ?? g.name}</p>
        <p className="mt-0.5 text-xs text-white/70">
          {tripData
            ? `${tripData.start} to ${tripData.end} · ${tDays} days · ${activeMembers.length} friends`
            : `${activeMembers.length} friends · All-time group`}
        </p>

        <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-white/15 pt-3">
          <p className="truncate text-2xl font-bold tabular-nums text-white">{formatMoney(totalCents, g.currency)}</p>
          {tripData && tripData.currency !== g.currency && tripFxRate !== null && (
            <span className="shrink-0 rounded-full bg-good-soft px-2.5 py-1 font-mono text-[11px] font-bold text-good">
              {formatRate(tripFxRate, tripData.currency, g.currency)}
            </span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="min-w-0 rounded-2xl border border-line bg-card p-3">
          <p className="truncate text-xs text-muted">Per-person avg</p>
          <p className="mt-1 truncate text-base font-bold tabular-nums">{formatMoney(perPersonCents, g.currency)}</p>
        </div>
        <div className="min-w-0 rounded-2xl border border-line bg-card p-3">
          <p className="truncate text-xs text-muted">Daily avg</p>
          <p className="mt-1 truncate text-base font-bold tabular-nums">{formatMoney(dailyAvgCents, g.currency)}</p>
        </div>
      </div>

      <CurrencyExposureCard rows={stats.currencies} groupCurrency={g.currency} />
      <DailySpendChart series={stats.daily} currency={g.currency} />

      <div className="flex gap-2">
        <button
          type="button"
          onClick={shareTripWrap}
          className="min-h-12 flex-1 rounded-xl border border-line bg-card px-4 text-xs font-semibold text-ink active:scale-[.99]"
        >
          💬 Share Trip Wrap
        </button>
        <button
          type="button"
          onClick={onEditTrip}
          className="min-h-12 rounded-xl border border-line bg-paper px-4 text-xs font-semibold text-ink active:scale-[.99]"
        >
          {tripData ? "Edit trip" : "Set up trip"}
        </button>
      </div>
    </div>
  );
}

function ExpenseDetail({
  g,
  e,
  nameOf,
  onClose,
  onEdit,
  onChanged,
}: {
  g: GroupDetail;
  e: Expense;
  nameOf: (id: string) => string;
  onClose: () => void;
  onEdit: () => void;
  onChanged: () => Promise<unknown> | void;
}) {
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const comments = g.comments.filter((c) => c.expenseId === e.id);
  const history = g.activity.filter((a) => a.expenseId === e.id && /^(changed|updated|attached|removed|deleted|restored)\b/.test(a.text));
  const isPayment = e.kind === "payment";
  const [viewing, setViewing] = useState(false);
  const receipt = e.hasReceipt ? receiptUrl(g.id, e.id) : null;

  async function act(fn: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
      await onChanged();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }
  const url = `/groups/${g.id}/expenses/${e.id}`;

  return (
    <Sheet title={isPayment ? "Payment" : e.description} onClose={onClose}>
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-card text-2xl" aria-hidden="true">
            {isPayment ? "💸" : categoryOf(e.category).icon}
          </span>
          <div>
            <p className="text-3xl font-semibold">{formatMoney(e.amount, g.currency)}</p>
            <p className="text-sm text-muted">
              {new Date(`${e.date}T00:00:00`).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "long", year: "numeric" })}
              {!isPayment && ` · ${categoryOf(e.category).label}`}
            </p>
          </div>
        </div>
        {e.original && (
          <p className="rounded-2xl bg-card p-3 text-sm">
            Spent as <b>{formatMoney(e.original.amount, e.original.currency)}</b>
            <span className="block text-xs text-muted">{formatRate(e.original.rate, e.original.currency, g.currency)}</span>
          </p>
        )}
        {e.deleted && <p className="rounded-xl bg-warn-soft p-3 text-sm text-warn">This was deleted. Restore it to count it again.</p>}
        {receipt && (
          <button onClick={() => setViewing(true)} className="flex w-full items-center gap-3 rounded-2xl border border-line bg-card p-2.5 text-left active:bg-paper">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={receipt} alt="" className="h-14 w-14 shrink-0 rounded-xl border border-line bg-paper object-cover" onError={(ev) => (ev.currentTarget.style.visibility = "hidden")} />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">Receipt</span>
              <span className="block text-xs text-muted">Tap to see it full size</span>
            </span>
            <span className="pr-2 text-muted" aria-hidden="true">
              ›
            </span>
          </button>
        )}
        {viewing && receipt && <ReceiptViewer src={receipt} title={e.description} onClose={() => setViewing(false)} />}

        <ul className="space-y-1.5 rounded-2xl border border-line bg-card p-3 text-sm">
          {Object.entries(e.paid).map(([id, c]) => (
            <li key={`p${id}`} className="flex justify-between">
              <span>
                <b className="font-medium">{nameOf(id)}</b> paid
              </span>
              <span className="font-mono">{formatMoney(c, g.currency)}</span>
            </li>
          ))}
          {Object.entries(e.owed).map(([id, c]) => (
            <li key={`o${id}`} className="flex justify-between text-muted">
              <span>
                {nameOf(id)} {isPayment ? "received" : id === g.meId ? "owe" : "owes"}
              </span>
              <span className="font-mono">{formatMoney(c, g.currency)}</span>
            </li>
          ))}
        </ul>
        {e.split && e.split.method !== "equal" && (
          <p className="text-xs text-muted">
            Split by{" "}
            {e.split.method === "itemized"
              ? `receipt items (${e.split.itemized?.items.length ?? e.split.members.length} items)`
              : e.split.method === "exact"
                ? "exact amounts"
                : e.split.method === "percent"
                  ? "percentages"
                  : "shares"}
            .
          </p>
        )}
        {e.repeat !== "never" && !e.deleted && (
          <p className="rounded-2xl bg-card p-3 text-sm">
            🔁 {REPEATS.find((r) => r.id === e.repeat)?.label}
            {e.nextRepeat && <span className="text-muted"> · next copy {new Date(`${e.nextRepeat}T00:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short" })}</span>}
          </p>
        )}
        {e.notes && <p className="whitespace-pre-wrap rounded-2xl bg-card p-3 text-sm">{e.notes}</p>}
        <p className="text-xs text-muted">
          Added by {e.createdBy} on {when(e.createdAt)}
        </p>
        {history.length > 0 && (
          <div>
            <h3 className="mb-1 font-semibold">History</h3>
            <ul className="space-y-1.5 text-sm">
              {history.map((a) => (
                <li key={a.id}>
                  <b className="font-medium">{a.actor}</b> {a.text}
                  <span className="block text-xs text-muted">{when(a.createdAt)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="flex gap-2">
          {!e.deleted && (
            <button onClick={onEdit} className={secondary}>
              Edit
            </button>
          )}
          {e.deleted ? (
            <button disabled={busy} onClick={() => act(() => api(url, "PATCH", { restore: true }))} className={secondary}>
              Restore
            </button>
          ) : (
            <button disabled={busy} onClick={() => confirm("Delete this? You can restore it later.") && act(() => api(url, "DELETE"))} className={`${secondary} text-bad`}>
              Delete
            </button>
          )}
        </div>

        <div>
          <h3 className="mb-2 font-semibold">Comments</h3>
          {comments.length === 0 && <p className="text-sm text-muted">No comments yet.</p>}
          <ul className="space-y-2">
            {comments.map((c) => (
              <li key={c.id} className="flex gap-2 text-sm">
                <Avatar name={c.author} size={26} />
                <span className="min-w-0 rounded-2xl bg-card px-3 py-2">
                  <b className="font-medium">{c.author}</b> <span className="text-xs text-muted">{when(c.createdAt)}</span>
                  <span className="block whitespace-pre-wrap">{c.body}</span>
                  {c.mine && (
                    <button
                      disabled={busy}
                      onClick={() => confirm("Delete your comment?") && act(() => api(`${url}/comments?commentId=${c.id}`, "DELETE"))}
                      className="mt-1 text-xs text-muted underline"
                    >
                      Delete
                    </button>
                  )}
                </span>
              </li>
            ))}
          </ul>
          <form
            onSubmit={(ev) => {
              ev.preventDefault();
              const text = comment.trim();
              if (!text) return;
              act(async () => {
                await api(`${url}/comments`, "POST", { text });
                setComment("");
              });
            }}
            className="mt-3 flex gap-2"
          >
            <input value={comment} onChange={(ev) => setComment(ev.target.value)} placeholder="Add a comment" className={`${fieldBase} min-w-0 flex-1`} />
            <button type="submit" disabled={busy || !comment.trim()} className="rounded-xl bg-ink px-4 text-sm font-medium text-white disabled:opacity-40">
              Post
            </button>
          </form>
        </div>
        <ErrorNote text={error} />
      </div>
    </Sheet>
  );
}

// The "⋯" in a group's header: everything you can do to the group as a whole, as a HeroUI dropdown menu
// (keyboard, screen-reader and touch handling come from React Aria underneath it).
type GroupAction = "settings" | "trip" | "rounds" | "settle" | "remind" | "deleted" | "export";
function GroupMenu({ g, canStartRounds, canRemind, deletedCount, showDeleted, onAction }: { g: GroupDetail; canStartRounds: boolean; canRemind: boolean; deletedCount: number; showDeleted: boolean; onAction: (a: GroupAction) => void }) {
  const hasTrip = !!g.trip || g.kind === "trip";
  return (
    <Dropdown>
      <Dropdown.Trigger aria-label="Group menu" className={`${iconButton} text-xl text-muted`}>
        ⋯
      </Dropdown.Trigger>
      <Dropdown.Popover placement="bottom end" className="min-w-64">
        <Dropdown.Menu aria-label={`${g.name} actions`} onAction={(key) => onAction(key as GroupAction)}>
          <Dropdown.Section>
            <Header>Group</Header>
            <Dropdown.Item id="settings" textValue="Group settings">
              <span aria-hidden="true">⚙️</span>
              <div className="flex flex-col">
                <Label>Group settings</Label>
                <Description>Name, people, currency</Description>
              </div>
            </Dropdown.Item>
            {hasTrip && (
              <Dropdown.Item id="trip" textValue={g.trip ? "Trip summary" : "Set up the trip"}>
                <span aria-hidden="true">✈️</span>
                <div className="flex flex-col">
                  <Label>{g.trip ? "Trip summary" : "Set up the trip"}</Label>
                  <Description>{g.trip ? g.trip.destination : "Place, dates, local currency"}</Description>
                </div>
              </Dropdown.Item>
            )}
            {canStartRounds ? (
              <Dropdown.Item id="rounds" textValue="Start rounds">
                <span aria-hidden="true">🍻</span>
                <Label>Start rounds</Label>
              </Dropdown.Item>
            ) : null}
          </Dropdown.Section>
          <Separator />
          <Dropdown.Section>
            <Header>Money</Header>
            <Dropdown.Item id="settle" textValue="Settle up">
              <span aria-hidden="true">🤝</span>
              <Label>Settle up</Label>
            </Dropdown.Item>
            {canRemind ? (
              <Dropdown.Item id="remind" textValue="Remind on WhatsApp">
                <span aria-hidden="true">💬</span>
                <Label>Remind on WhatsApp</Label>
              </Dropdown.Item>
            ) : null}
            <Dropdown.Item id="export" textValue="Export CSV">
              <span aria-hidden="true">⬇️</span>
              <Label>Export CSV</Label>
            </Dropdown.Item>
            {deletedCount > 0 ? (
              <Dropdown.Item id="deleted" textValue={showDeleted ? "Hide deleted" : "Show deleted"}>
                <span aria-hidden="true">🗑️</span>
                <Label>
                  {showDeleted ? "Hide" : "Show"} {deletedCount} deleted
                </Label>
              </Dropdown.Item>
            ) : null}
          </Dropdown.Section>
        </Dropdown.Menu>
      </Dropdown.Popover>
    </Dropdown>
  );
}

function Settings({ g, onClose, onChanged, onDeleted }: { g: GroupDetail; onClose: () => void; onChanged: () => Promise<unknown> | void; onDeleted: () => void }) {
  const [name, setName] = useState(g.name);
  const [kind, setKind] = useState<GroupKind>(g.kind);
  const [currency, setCurrency] = useState(g.currency);
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const hasExpenses = g.expenses.length > 0;

  async function act(fn: () => Promise<unknown>, done?: string) {
    setBusy(true);
    setError(null);
    setNote(null);
    try {
      await fn();
      await onChanged();
      if (done) setNote(done);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet title="Group settings" onClose={onClose}>
      <div className="space-y-6">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            act(() => api(`/groups/${g.id}`, "PATCH", { name, kind, currency }), "Saved.");
          }}
          className="space-y-3"
        >
          <input value={name} onChange={(e) => setName(e.target.value)} aria-label="Group name" className={field} />
          <div className="flex flex-wrap gap-2">
            {GROUP_KINDS.map((k) => (
              <button
                type="button"
                key={k.id}
                onClick={() => setKind(k.id)}
                aria-pressed={kind === k.id}
                className={`rounded-full border px-3 py-1.5 text-sm ${kind === k.id ? "border-ink bg-ink text-white" : "border-line bg-card"}`}
              >
                {k.icon} {k.label}
              </button>
            ))}
          </div>
          <label className="block text-sm">
            <span className="mb-1 block font-medium">Currency</span>
            <select value={currency} disabled={hasExpenses} onChange={(e) => setCurrency(e.target.value)} className={field}>
              {CURRENCIES.map((c) => (
                <option key={c} value={c}>
                  {c} · {CURRENCY_NAMES[c]}
                </option>
              ))}
            </select>
            {hasExpenses && <span className="mt-1 block text-xs text-muted">Fixed once the group has expenses.</span>}
          </label>
          <button type="submit" disabled={busy || !name.trim()} className={primary}>
            Save changes
          </button>
        </form>

        <div>
          <h3 className="mb-2 font-semibold">Members</h3>
          <ul className="space-y-2">
            {g.members
              .filter((m) => !m.removed)
              .map((m) => (
                <li key={m.id} className="flex items-center gap-3 rounded-2xl border border-line bg-card p-3 text-sm">
                  <Avatar name={m.name} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">
                      {m.name}
                      {m.id === g.meId && " (you)"}
                    </span>
                    <span className="block truncate text-xs text-muted">{m.email ? `${m.email}${m.joined ? "" : " · invited"}` : "no email · tracked only"}</span>
                  </span>
                  <button
                    disabled={busy}
                    onClick={() => {
                      const n = prompt("Name", m.name);
                      if (n && n.trim() && n.trim() !== m.name) act(() => api(`/groups/${g.id}/members/${m.id}`, "PATCH", { name: n.trim(), email: m.email ?? "" }));
                    }}
                    className="min-h-11 px-2.5 py-2 text-xs text-muted underline"
                  >
                    Rename
                  </button>
                  <button
                    disabled={busy}
                    onClick={() =>
                      confirm(m.id === g.meId ? "Leave this group?" : `Remove ${m.name}?`) &&
                      act(async () => {
                        await api(`/groups/${g.id}/members/${m.id}`, "DELETE");
                        if (m.id === g.meId) onDeleted();
                      })
                    }
                    className="min-h-11 px-2.5 py-2 text-xs text-bad underline"
                  >
                    {m.id === g.meId ? "Leave" : "Remove"}
                  </button>
                </li>
              ))}
          </ul>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              act(async () => {
                await api(`/groups/${g.id}/members`, "POST", { name: newName.trim() || newEmail.split("@")[0], email: newEmail.trim() });
                setNewName("");
                setNewEmail("");
              }, "Added.");
            }}
            className="mt-3 flex gap-2"
          >
            <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Name" className={`${fieldBase} w-2/5`} />
            <input value={newEmail} onChange={(e) => setNewEmail(e.target.value)} type="email" placeholder="Email (optional)" className={`${fieldBase} min-w-0 flex-1`} />
            <button type="submit" disabled={busy || !(newName.trim() || newEmail.trim())} className="rounded-xl bg-ink px-4 text-sm font-medium text-white disabled:opacity-40">
              Add
            </button>
          </form>
          <p className="mt-2 text-xs text-muted">Sign-in on Tinkeryard is invite-only, so a new person&apos;s email must also be on the allow-list before they can open the group.</p>
        </div>

        {note && <p className="rounded-xl bg-good-soft p-3 text-sm text-good">{note}</p>}
        <ErrorNote text={error} />

        {g.activity.length > 0 && (
          <details className="rounded-2xl border border-line bg-card p-3 text-sm">
            <summary className="cursor-pointer font-semibold">Group activity ({g.activity.length})</summary>
            <div className="mt-3">
              <ActivityList items={g.activity} />
            </div>
          </details>
        )}

        <div className="flex flex-wrap gap-2 border-t border-line pt-4">
          <a href={`/api/tallyback/groups/${g.id}/export`} className={secondary}>
            Export CSV
          </a>
          <button
            disabled={busy}
            onClick={() => confirm(`Delete “${g.name}” for everyone? This can't be undone here.`) && act(async () => {
              await api(`/groups/${g.id}`, "DELETE");
              onDeleted();
            })}
            className={`${secondary} text-bad`}
          >
            Delete group
          </button>
        </div>
      </div>
    </Sheet>
  );
}
