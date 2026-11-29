import { test } from "node:test";
import assert from "node:assert/strict";
import { allocate, allocateItemized, checkPaid, splitAmount } from "../src/split/lib/split";
import { netBalances, pairwiseDebts, simplifiedDebts, type Entry, type Transfer } from "../src/split/lib/balances";
import { formatMoney, matchesConversion, toCents } from "../src/split/lib/money";
import { runChecks } from "../src/lib/checks";
import { DEMO_RECEIPTS, buildBangkokDemoEntries } from "../src/split/lib/demoData";
import { PALAWAN_ITINERARY, PALAWAN_RECEIPTS, PALAWAN_ROUNDS, PALAWAN_TRIP, buildPalawanDemoEntries, itineraryText } from "../src/split/lib/demoPalawanData";
import { buildDonutArcs, categoryBreakdown, currencyBreakdown, dailySpending, memberComparison, type CategorySlice } from "../src/split/lib/analytics";
import { DEMO_TTL_DAYS, DEMO_TTL_MS, demoDaysLeft, demoDaysLeftFromExpiry, demoExpiresAt, isDemoExpired, isDemoGroupName } from "../src/split/lib/demoPolicy";
import { groupIn, groupPatch } from "../src/split/lib/groupSchema";
import type { Expense, Member } from "../src/split/lib/types";

const sum = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0);

test("money: typed amounts become whole cents; nonsense is refused", () => {
  assert.equal(toCents("12.5"), 1250);
  assert.equal(toCents("1,234.56"), 123456);
  assert.equal(toCents(".5"), 50);
  for (const bad of ["", "0", "-3", "1.234", "abc", "1e3"]) assert.equal(toCents(bad), null, bad);
  assert.equal(formatMoney(123456, "SGD"), "S$1,234.56");
  assert.equal(formatMoney(-500, "INR"), "−₹5.00");
});

test("allocate: parts always add up, leftover cents go to the largest remainders", () => {
  assert.deepEqual(allocate(1000, [1, 1, 1]), [334, 333, 333]);
  assert.deepEqual(allocate(100, [1, 2]), [33, 67]);
  for (let total = 1; total < 200; total += 7) assert.equal(allocate(total, [3, 1, 4, 1, 5]).reduce((a, b) => a + b, 0), total);
});

test("split equally: S$100 three ways is 33.34 + 33.33 + 33.33", () => {
  const r = splitAmount(10000, { method: "equal", members: ["a", "b", "c"] });
  assert.ok(r.ok);
  assert.deepEqual(r.owed, { a: 3334, b: 3333, c: 3333 });
});

test("split by exact amounts must add up to the total", () => {
  assert.deepEqual(splitAmount(5000, { method: "exact", members: ["a", "b"], values: { a: 2000, b: 3000 } }), { ok: true, owed: { a: 2000, b: 3000 } });
  const short = splitAmount(5000, { method: "exact", members: ["a", "b"], values: { a: 2000, b: 2000 } });
  assert.ok(!short.ok && /10\.00 still to assign/.test(short.error));
});

test("split by percent must reach 100; split by shares is proportional", () => {
  const p = splitAmount(9000, { method: "percent", members: ["a", "b"], values: { a: 50, b: 40 } });
  assert.ok(!p.ok && /90%/.test(p.error));
  const ok = splitAmount(9999, { method: "percent", members: ["a", "b", "c"], values: { a: 50, b: 25, c: 25 } });
  assert.ok(ok.ok && sum(ok.owed) === 9999);
  const s = splitAmount(5000, { method: "shares", members: ["a", "b"], values: { a: 2, b: 3 } });
  assert.deepEqual(s, { ok: true, owed: { a: 2000, b: 3000 } });
  // A zero share leaves that person out entirely.
  const z = splitAmount(5000, { method: "shares", members: ["a", "b"], values: { a: 0, b: 1 } });
  assert.deepEqual(z, { ok: true, owed: { b: 5000 } });
});

test("payers must cover exactly the total", () => {
  assert.equal(checkPaid(5000, { a: 5000 }), null);
  assert.equal(checkPaid(5000, { a: 3000, b: 2000 }), null);
  assert.match(checkPaid(5000, { a: 3000 })!, /less/);
  assert.match(checkPaid(5000, {})!, /who paid/);
});

// Alice pays 90 dinner for three; Bob pays 30 taxi for Bob and Cara; Cara pays Alice back 20.
const trip: Entry[] = [
  { paid: { alice: 9000 }, owed: { alice: 3000, bob: 3000, cara: 3000 } },
  { paid: { bob: 3000 }, owed: { bob: 1500, cara: 1500 } },
  { paid: { cara: 2000 }, owed: { alice: 2000 } },
];

const settles = (net: Record<string, number>, ts: Transfer[]) => {
  const after = { ...net };
  for (const t of ts) {
    after[t.from] += t.amount;
    after[t.to] -= t.amount;
  }
  return Object.values(after).every((c) => c === 0);
};

test("balances: a payment moves both people, and the group always sums to zero", () => {
  const net = netBalances(trip);
  assert.deepEqual(net, { alice: 4000, bob: -1500, cara: -2500 });
  assert.equal(sum(net), 0);
});

test("simplified debts settle the group in at most n−1 payments", () => {
  const ts = simplifiedDebts(trip);
  assert.ok(settles(netBalances(trip), ts));
  assert.ok(ts.length <= 2);
  assert.deepEqual(ts, [
    { from: "cara", to: "alice", amount: 2500 },
    { from: "bob", to: "alice", amount: 1500 },
  ]);
});

test("pairwise debts keep who-owes-whom from shared expenses, netting opposite debts", () => {
  const ts = pairwiseDebts(trip);
  assert.ok(settles(netBalances(trip), ts));
  // Cara owed Alice 30 for dinner and paid back 20; she owes Bob 15 for the taxi.
  assert.deepEqual(ts, [
    { from: "bob", to: "alice", amount: 3000 },
    { from: "cara", to: "bob", amount: 1500 },
    { from: "cara", to: "alice", amount: 1000 },
  ]);
});

test("simplify beats pairwise on a debt chain: A→B→C becomes A→C", () => {
  const chain: Entry[] = [
    { paid: { b: 1000 }, owed: { a: 1000 } },
    { paid: { c: 1000 }, owed: { b: 1000 } },
  ];
  assert.equal(pairwiseDebts(chain).length, 2);
  assert.deepEqual(simplifiedDebts(chain), [{ from: "a", to: "c", amount: 1000 }]);
});

test("split this bill: a checked bill becomes a pre-filled expense", async () => {
  const { billToDraft } = await import("../src/split/lib/fromBill");
  const bill = {
    is_bill: true, merchant_name: "FairPrice Finest", merchant_country: "SG", merchant_whatsapp: null,
    bill_type: "supermarket receipt", bill_number: "FP2026", bill_date: "2026-10-12", due_date: null,
    period_start: null, period_end: null, currency: "SGD", tax_mode: "included" as const,
    printed_subtotal: null, printed_tax_total: null, printed_tax_rate_pct: null, printed_total: 56.95, lines: [],
  };
  assert.deepEqual(billToDraft(bill), { description: "FairPrice Finest", amount: 5695, date: "2026-10-12", category: "groceries", currency: "SGD", notes: "Bill FP2026" });
  // No total, no name, odd date: the form opens with what we know and asks for the rest.
  const sparse = billToDraft({ ...bill, merchant_name: null, bill_type: null, printed_total: null, bill_date: "12/10/2026", bill_number: null });
  assert.deepEqual(sparse, { description: "Bill", amount: null, date: null, category: "general", currency: "SGD", notes: "" });
  // 0.1 + 0.2 style floats still land on whole cents
  assert.equal(billToDraft({ ...bill, printed_total: 0.1 + 0.2 }).amount, 30);
});

test("itemized receipt split: distributes tax and service charge proportionally to item subtotals", () => {
  // Dinner receipt: Alice orders $20 item, Bob orders $40 item, shared appetizer $12 (Alice + Bob).
  // Items sum = $72.00 (7200c): Alice = 2000 + 600 = 2600c, Bob = 4000 + 600 = 4600c.
  // Total with 10% service charge ($7.20) + 9% GST ($7.13) = $86.33 (8633c).
  const res = allocateItemized(
    8633,
    [
      { amountCents: 2000, members: ["alice"] },
      { amountCents: 4000, members: ["bob"] },
      { amountCents: 1200, members: ["alice", "bob"] },
    ],
    ["alice", "bob", "cara"],
  );
  assert.ok(res.ok);
  assert.equal(res.itemsSumCents, 7200);
  assert.equal(res.extrasCents, 1433);
  assert.deepEqual(res.itemSubtotals, { alice: 2600, bob: 4600 });
  // Total owed must sum to exact receipt total (8633c) and Cara (who had 0 items) owes 0.
  assert.equal(sum(res.owed), 8633);
  assert.equal(res.owed.cara, undefined);
  assert.ok(res.owed.alice! < res.owed.bob!);
});

test("verify first, split fairly: billToDraft excludes disputed overcharge by default and extracts claimable lines", async () => {
  const { billToDraft } = await import("../src/split/lib/fromBill");
  const overchargedReceipt = {
    is_bill: true,
    merchant_name: "ion Orchard Bistro",
    merchant_country: "SG",
    merchant_whatsapp: null,
    bill_type: "restaurant receipt",
    bill_number: "INV-88",
    bill_date: "2026-10-15",
    due_date: null,
    period_start: null,
    period_end: null,
    currency: "SGD",
    tax_mode: "added" as const,
    printed_subtotal: 68.0,
    printed_tax_total: 6.12,
    printed_tax_rate_pct: 9,
    printed_total: 81.53,
    lines: [
      { description: "Truffle Pasta", plain_words: "Main course", qty: 1, unit_price: 28, amount: 28, kind: "item" as const, tax_rate_pct: null, box_2d: null },
      { description: "Grilled Seabass", plain_words: "Charged 2x instead of 1x", qty: 1, unit_price: 32, amount: 40, kind: "item" as const, tax_rate_pct: null, box_2d: null },
      { description: "Subtotal", plain_words: "Subtotal", qty: null, unit_price: null, amount: 68, kind: "subtotal" as const, tax_rate_pct: null, box_2d: null },
      { description: "Service Charge 10%", plain_words: "Service charge", qty: null, unit_price: null, amount: 7.41, kind: "service_charge" as const, tax_rate_pct: null, box_2d: null },
      { description: "GST 9%", plain_words: "Tax", qty: null, unit_price: null, amount: 6.12, kind: "tax" as const, tax_rate_pct: 9, box_2d: null },
      { description: "Total", plain_words: "Total", qty: null, unit_price: null, amount: 81.53, kind: "total" as const, tax_rate_pct: null, box_2d: null },
    ],
  };
  const check = runChecks(overchargedReceipt, { expectedTotal: null, pricesIncludeTax: null, paidOn: null, lineExpected: {}, unrecognised: [] });
  assert.equal(check.outcome, "dispute");
  assert.equal(check.primary?.diff, 8);

  const draft = billToDraft(overchargedReceipt, check, "bill-123");
  assert.equal(draft.printedAmountCents, 8153);
  assert.equal(draft.verifiedAmountCents, 7353);
  assert.equal(draft.amount, 7353); // defaults to verified fair total!
  assert.equal(draft.atStakeCents, 800);
  assert.equal(draft.claimableLines?.length, 2);
  assert.equal(draft.claimableLines?.[1].flagged, true);
  assert.equal(draft.claimableLines?.[1].printedCents, 4000);
  assert.equal(draft.claimableLines?.[1].verifiedCents, 3200);
});

test("itemized split method persists receipt line claims and validates exact totals", () => {
  const res = splitAmount(8633, {
    method: "itemized",
    members: ["alice", "bob"],
    values: { alice: 3117, bob: 5516 },
    itemized: {
      useVerifiedTotal: true,
      nonDrinkers: ["bob"],
      items: [
        { lineIndex: 0, description: "Laksa", printedCents: 2000, verifiedCents: 2000, members: ["alice"] },
        { lineIndex: 1, description: "Steak", printedCents: 4000, verifiedCents: 4000, members: ["bob"] },
      ],
    },
  });
  assert.deepEqual(res, { ok: true, owed: { alice: 3117, bob: 5516 } });
});

test("bangkok demo: 5-member SGD <-> THB math, mock receipts, and zero-sum settlements all verify", () => {
  const ids = { you: "m1", aisha: "m2", liam: "m3", priya: "m4", kenji: "m5" };
  const specs = buildBangkokDemoEntries(ids);
  assert.equal(specs.length, 8);
  assert.equal(DEMO_RECEIPTS.length, 3);
  for (const r of DEMO_RECEIPTS) {
    assert.ok(r.dataUrl.startsWith("data:image/svg+xml;base64,"));
    const decoded = Buffer.from(r.dataUrl.slice("data:image/svg+xml;base64,".length), "base64").toString("utf8");
    assert.ok(decoded.includes("<svg") && decoded.includes("THB") && decoded.includes("SGD"));
  }

  const resolvedEntries: Entry[] = [];
  for (const s of specs) {
    if (s.kind === "payment") {
      resolvedEntries.push({ paid: { [s.from]: s.amount }, owed: { [s.to]: s.amount } });
      continue;
    }
    if (s.original) {
      assert.ok(matchesConversion(s.amount, s.original.amount, s.original.rate), s.description);
    }
    assert.equal(checkPaid(s.amount, s.paid), null, s.description);
    const splitRes = splitAmount(s.amount, s.split);
    assert.ok(splitRes.ok, s.description);
    resolvedEntries.push({ paid: s.paid, owed: splitRes.owed });
  }

  const net = netBalances(resolvedEntries, Object.values(ids));
  assert.equal(sum(net), 0);
  const transfers = simplifiedDebts(resolvedEntries);
  assert.ok(transfers.length >= 1 && transfers.length <= 4);
});

test("analytics: category, member comparison, daily cumulative, and currency exposure match expenses", () => {
  const ids = { you: "m1", aisha: "m2", liam: "m3", priya: "m4", kenji: "m5" };
  const members: Member[] = [
    { id: ids.you, name: "You", email: "you@test.dev", joined: true, removed: false },
    { id: ids.aisha, name: "Aisha", email: "aisha@test.dev", joined: false, removed: false },
    { id: ids.liam, name: "Liam", email: "liam@test.dev", joined: false, removed: false },
    { id: ids.priya, name: "Priya", email: "priya@test.dev", joined: false, removed: false },
    { id: ids.kenji, name: "Kenji", email: "kenji@test.dev", joined: false, removed: false },
  ];
  const expenses: Expense[] = buildBangkokDemoEntries(ids).map((s, idx) => {
    if (s.kind === "payment") {
      return {
        id: `e-${idx}`,
        kind: "payment",
        description: "Payment",
        amount: s.amount,
        category: "general",
        date: s.date,
        paid: { [s.from]: s.amount },
        owed: { [s.to]: s.amount },
        split: null,
        notes: s.notes,
        hasReceipt: false,
        original: null,
        repeat: "never",
        nextRepeat: null,
        createdBy: "Priya",
        createdAt: "2026-11-15T10:00:00.000Z",
        deleted: false,
      };
    }
    const splitRes = splitAmount(s.amount, s.split);
    assert.ok(splitRes.ok);
    return {
      id: `e-${idx}`,
      kind: "expense",
      description: s.description,
      amount: s.amount,
      category: s.category,
      date: s.date,
      paid: s.paid,
      owed: splitRes.owed,
      split: s.split,
      notes: s.notes,
      hasReceipt: !!s.receiptKey,
      original: s.original,
      repeat: "never",
      nextRepeat: null,
      createdBy: "You",
      createdAt: `${s.date}T12:00:00.000Z`,
      deleted: false,
    };
  });

  const cats = categoryBreakdown(expenses);
  assert.equal(cats[0].category, "travel");
  assert.equal(cats.reduce((n, c) => n + c.count, 0), 7);

  const daily = dailySpending(expenses);
  assert.equal(daily.days.length, 3); // 7 spending expenses fall on 12, 13, 14 Nov (15 Nov is payment)
  assert.equal(daily.days[daily.days.length - 1].cumulative, daily.total);

  const cur = currencyBreakdown(expenses, "SGD");
  assert.deepEqual(
    cur.map((c) => c.currency),
    ["SGD", "THB"],
  );
  assert.equal(cur.reduce((s, c) => s + c.groupCents, 0), daily.total);

  const comp = memberComparison(expenses, members);
  assert.equal(comp.length, 5);
  assert.equal(
    comp.reduce((s, r) => s + r.net, 0),
    0,
  );
});

test("palawan demo: 8D7N itinerary, SGD <-> PHP math, VAT-inclusive receipts, and zero-sum balances all verify", () => {
  const ids = { you: "m1", marcus: "m2", weiLing: "m3", arjun: "m4", sofia: "m5", daniel: "m6" };
  const specs = buildPalawanDemoEntries(ids);
  assert.equal(specs.filter((s) => s.kind === "expense").length, 22);
  assert.equal(specs.filter((s) => s.kind === "payment").length, 2);

  // 8 days, 7 nights, one itinerary day per trip day, and every expense falls on one of them (payments after).
  assert.equal(PALAWAN_ITINERARY.length, 8);
  assert.equal(PALAWAN_ITINERARY[0].date, PALAWAN_TRIP.start);
  assert.equal(PALAWAN_ITINERARY[7].date, PALAWAN_TRIP.end);
  assert.ok(itineraryText().length <= 1000);
  const tripDays = new Set(PALAWAN_ITINERARY.map((d) => d.date));
  for (const s of specs) if (s.kind === "expense") assert.ok(tripDays.has(s.date), s.description);

  // Mock receipts render, and the app's own bill checks find nothing wrong with them.
  assert.equal(PALAWAN_RECEIPTS.length, 3);
  for (const r of PALAWAN_RECEIPTS) {
    const decoded = Buffer.from(r.dataUrl.slice("data:image/svg+xml;base64,".length), "base64").toString("utf8");
    assert.ok(decoded.includes("<svg") && decoded.includes("PHP") && decoded.includes("₱"), r.key);
    const res = runChecks(r.extraction, { expectedTotal: null, pricesIncludeTax: null, paidOn: null, lineExpected: {}, unrecognised: [] });
    assert.deepEqual(res.findings, [], r.key);
    assert.ok(res.checks.every((c) => c.ok !== false), r.key);
  }

  const entries: Entry[] = [];
  const methods = new Set<string>();
  for (const s of specs) {
    if (s.kind === "payment") {
      entries.push({ paid: { [s.from]: s.amount }, owed: { [s.to]: s.amount } });
      continue;
    }
    if (s.original) assert.ok(matchesConversion(s.amount, s.original.amount, s.original.rate), s.description);
    assert.ok(s.description.length <= 120, s.description);
    assert.equal(checkPaid(s.amount, s.paid), null, s.description);
    const res = splitAmount(s.amount, s.split);
    assert.ok(res.ok, s.description);
    methods.add(s.split.method);
    entries.push({ paid: s.paid, owed: res.owed });
  }
  assert.deepEqual([...methods].sort(), ["equal", "exact", "itemized", "percent", "shares"]);
  for (const a of PALAWAN_ROUNDS.amounts) {
    const round = splitAmount(a, { method: "equal", members: [ids.you, ids.marcus, ids.weiLing, ids.arjun, ids.daniel] });
    assert.ok(round.ok);
    entries.push({ paid: { [ids.arjun]: a }, owed: round.owed });
  }

  const net = netBalances(entries, Object.values(ids));
  assert.equal(sum(net), 0);
  assert.ok(simplifiedDebts(entries).length <= 5);
});

test("buildDonutArcs: single full circle and strictly non-overlapping multi-slice arcs", () => {
  const single: CategorySlice[] = [{ category: "food", label: "Food & drink", icon: "🍽️", amount: 5000, count: 1, pct: 100 }];
  const singleArcs = buildDonutArcs(single, 94, 94, 74);
  assert.equal(singleArcs.length, 1);
  assert.equal(singleArcs[0].isFullCircle, true);

  const multi: CategorySlice[] = [
    { category: "travel", label: "Travel & stays", icon: "🏨", amount: 7000, count: 2, pct: 70 },
    { category: "food", label: "Food & drink", icon: "🍽️", amount: 2900, count: 3, pct: 29 },
    { category: "other", label: "Other", icon: "📦", amount: 100, count: 1, pct: 1 },
  ];
  const arcs = buildDonutArcs(multi, 94, 94, 74);
  assert.equal(arcs.length, 3);
  for (let i = 0; i < arcs.length; i++) {
    assert.equal(arcs[i].isFullCircle, false);
    assert.ok(arcs[i].endAngle > arcs[i].startAngle);
    assert.match(arcs[i].d, /^M .+ A .+/);
    if (i < arcs.length - 1) {
      assert.ok(arcs[i].endAngle < arcs[i + 1].startAngle, `arc ${i} must end before arc ${i + 1} starts`);
    }
  }
});

test("demoPolicy: demo groups expire automatically after 14 days", () => {
  assert.equal(DEMO_TTL_DAYS, 14);
  assert.equal(isDemoGroupName("Bangkok Long Weekend 🇹🇭"), true);
  assert.equal(isDemoGroupName("Palawan 8D7N · Puerto Princesa → El Nido → Coron 🇵🇭"), true);
  assert.equal(isDemoGroupName("Flat 12B"), false);

  const createdIso = "2026-11-01T00:00:00.000Z";
  const createdMs = Date.parse(createdIso);
  const expIso = demoExpiresAt(createdIso);
  assert.equal(expIso, "2026-11-15T00:00:00.000Z");

  assert.equal(isDemoExpired(createdIso, createdMs), false);
  assert.equal(demoDaysLeft(createdIso, createdMs), 14);
  assert.equal(isDemoExpired(createdIso, createdMs + 13 * 864e5), false);
  assert.equal(demoDaysLeft(createdIso, createdMs + 13 * 864e5), 1);
  assert.equal(isDemoExpired(createdIso, createdMs + DEMO_TTL_MS), true);
  assert.equal(demoDaysLeft(createdIso, createdMs + DEMO_TTL_MS), 0);
  assert.equal(isDemoExpired(createdIso, createdMs + 15 * 864e5), true);
  assert.equal(demoDaysLeftFromExpiry(expIso!, createdMs + 10 * 864e5), 4);
});

test("groupIn: accepts members with optional emails and optional trip metadata", () => {
  const withTrip = groupIn.parse({
    name: "Tokyo Ski Week",
    kind: "trip",
    currency: "SGD",
    members: [
      { name: "Sam", email: "Sam@Example.COM" },
      { name: "Alex" },
    ],
    trip: {
      destination: "Niseko",
      start: "2026-12-10",
      end: "2026-12-15",
      currency: "JPY",
    },
  });
  assert.equal(withTrip.members[0].email, "sam@example.com");
  assert.equal(withTrip.trip?.destination, "Niseko");

  const withoutTrip = groupIn.parse({
    name: "Flat 12B",
    kind: "home",
    currency: "SGD",
    members: [{ name: "Maya", email: "" }],
  });
  assert.equal(withoutTrip.trip, undefined);

  assert.equal(groupIn.safeParse({ name: "Bad", kind: "trip", currency: "SGD", members: ["Sam"] }).success, false);
  assert.equal(groupPatch.safeParse({ simplify: false, trip: null }).success, true);
});
