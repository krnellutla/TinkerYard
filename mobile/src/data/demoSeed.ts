import { netBalances, debts } from "@tallyback/split/lib/balances";
import { convert } from "@tallyback/split/lib/money";
import { allocate, allocateItemized, splitAmount, type Split } from "@tallyback/split/lib/split";
import type { Activity, Comment, Expense, GroupDetail, Member } from "@tallyback/split/lib/types";

export const DEMO_GROUP_ID = "demo-bkk-2026";
export const DEMO_BALI_GROUP_ID = "demo-bali-2026";
export const DEMO_RATE_THB_TO_SGD = 0.0385;

export interface DemoReceiptSpec {
  expenseId: string;
  merchant: string;
  subtitle: string;
  date: string;
  billNumber: string;
  items: { label: string; qty: number; amountCents: number; isDrink?: boolean }[];
  subtotalCents: number;
  serviceChargeCents: number;
  vatCents: number;
  totalCents: number;
  rate: number;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function thbText(cents: number): string {
  return (cents / 100).toLocaleString("en", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/**
 * Hermes-safe raw SVG XML generator for thermal mock receipts.
 * Uses pure string concatenation (no Node `Buffer`) so `<SvgXml>` renders crisply on iOS and Android.
 */
export function buildReceiptSvgXml(spec: DemoReceiptSpec): string {
  const convertedSgd = (convert(spec.totalCents, spec.rate) / 100).toFixed(2);
  const rowHeight = 26;
  const itemsStartY = 148;
  const summaryStartY = itemsStartY + spec.items.length * rowHeight + 22;
  const height = summaryStartY + 178;

  const itemRows = spec.items
    .map((item, idx) => {
      const y = itemsStartY + idx * rowHeight;
      const prefix = item.qty > 1 ? `${item.qty}x ` : "";
      const drinkTag = item.isDrink ? " [Drink]" : "";
      const label = escapeXml(`${prefix}${item.label}${drinkTag}`.slice(0, 34));
      return `<text x="28" y="${y}" font-size="13" fill="#1c1b19">${label}</text><text x="392" y="${y}" font-size="13" text-anchor="end" fill="#1c1b19">${thbText(item.amountCents)}</text>`;
    })
    .join("");

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="420" height="${height}" viewBox="0 0 420 ${height}">`,
    `<rect width="420" height="${height}" fill="#e9e4d9"/>`,
    `<rect x="16" y="16" width="388" height="${height - 32}" rx="12" fill="#fcfaf5" stroke="#d8d1c2" stroke-width="1.5"/>`,
    `<text x="210" y="54" font-family="monospace" font-size="18" font-weight="700" text-anchor="middle" fill="#1c1b19">${escapeXml(spec.merchant)}</text>`,
    `<text x="210" y="74" font-family="monospace" font-size="11" text-anchor="middle" fill="#6b675f">${escapeXml(spec.subtitle)}</text>`,
    `<text x="28" y="102" font-family="monospace" font-size="11" fill="#6b675f">DATE: ${escapeXml(spec.date)}</text>`,
    `<text x="392" y="102" font-family="monospace" font-size="11" text-anchor="end" fill="#6b675f">BILL #${escapeXml(spec.billNumber)}</text>`,
    `<line x1="28" y1="116" x2="392" y2="116" stroke="#d8d1c2" stroke-dasharray="4 4"/>`,
    `<g font-family="monospace">${itemRows}</g>`,
    `<line x1="28" y1="${summaryStartY - 8}" x2="392" y2="${summaryStartY - 8}" stroke="#d8d1c2" stroke-dasharray="4 4"/>`,
    `<g font-family="monospace" font-size="13" fill="#4f4b44">`,
    `<text x="28" y="${summaryStartY + 14}">Subtotal (THB)</text><text x="392" y="${summaryStartY + 14}" text-anchor="end">฿${thbText(spec.subtotalCents)}</text>`,
    `<text x="28" y="${summaryStartY + 38}">Service Charge (10%)</text><text x="392" y="${summaryStartY + 38}" text-anchor="end">฿${thbText(spec.serviceChargeCents)}</text>`,
    `<text x="28" y="${summaryStartY + 62}">VAT (7%)</text><text x="392" y="${summaryStartY + 62}" text-anchor="end">฿${thbText(spec.vatCents)}</text>`,
    `</g>`,
    `<line x1="28" y1="${summaryStartY + 76}" x2="392" y2="${summaryStartY + 76}" stroke="#1c1b19" stroke-width="1.5"/>`,
    `<text x="28" y="${summaryStartY + 102}" font-family="monospace" font-size="16" font-weight="700" fill="#1c1b19">TOTAL THB</text>`,
    `<text x="392" y="${summaryStartY + 102}" font-family="monospace" font-size="16" font-weight="700" text-anchor="end" fill="#1c1b19">฿${thbText(spec.totalCents)}</text>`,
    `<rect x="28" y="${summaryStartY + 118}" width="364" height="34" rx="6" fill="#eef6f0"/>`,
    `<text x="210" y="${summaryStartY + 139}" font-family="monospace" font-size="11" font-weight="600" text-anchor="middle" fill="#15803d">1 THB = ${spec.rate} SGD · S$${convertedSgd}</text>`,
    `</svg>`,
  ].join("");
}

export const DEMO_RECEIPTS: Record<string, DemoReceiptSpec> = {
  "exp-somboon": {
    expenseId: "exp-somboon",
    merchant: "SOMBOON SEAFOOD",
    subtitle: "Bantadthong Road · Bangkok",
    date: "2026-11-12",
    billNumber: "BKK-4820",
    items: [
      { label: "Signature Curry Crab (L)", qty: 1, amountCents: 140000 },
      { label: "Tom Yum Goong Hotpot", qty: 1, amountCents: 65000 },
      { label: "Stir-Fried Garlic Prawns", qty: 1, amountCents: 85000 },
      { label: "Morning Glory Sambal", qty: 1, amountCents: 32000 },
      { label: "Mango Sticky Rice", qty: 2, amountCents: 48000 },
      { label: "Chang Draft Beer Tower", qty: 1, amountCents: 39000, isDrink: true },
    ],
    subtotalCents: 409000,
    serviceChargeCents: 40900,
    vatCents: 32135,
    totalCents: 482035,
    rate: DEMO_RATE_THB_TO_SGD,
  },
  "exp-spa": {
    expenseId: "exp-spa",
    merchant: "LET'S RELAX SPA",
    subtitle: "Thonglor Branch · Sukhumvit 55",
    date: "2026-11-13",
    billNumber: "LRS-6200",
    items: [
      { label: "Thai Massage + Herbal (90m)", qty: 2, amountCents: 260000 },
      { label: "Aromatherapy Oil (60m)", qty: 2, amountCents: 240000 },
      { label: "Foot Reflexology (60m)", qty: 1, amountCents: 60000 },
      { label: "Therapist Gratuity Pool", qty: 5, amountCents: 60000 },
    ],
    subtotalCents: 620000,
    serviceChargeCents: 0,
    vatCents: 0,
    totalCents: 620000,
    rate: DEMO_RATE_THB_TO_SGD,
  },
  "exp-octave": {
    expenseId: "exp-octave",
    merchant: "OCTAVE ROOFTOP LOUNGE",
    subtitle: "Marriott Sukhumvit · 45F",
    date: "2026-11-14",
    billNumber: "OCT-5350",
    items: [
      { label: "Bangkok Sunset Cocktails", qty: 4, amountCents: 192000, isDrink: true },
      { label: "Lychee Rose Mocktail", qty: 1, amountCents: 32000 },
      { label: "Wagyu Sliders & Truffle Fries", qty: 1, amountCents: 230555 },
    ],
    subtotalCents: 454555,
    serviceChargeCents: 45455,
    vatCents: 34990,
    totalCents: 535000,
    rate: DEMO_RATE_THB_TO_SGD,
  },
};

function makeItemized(
  memberIds: string[],
  nonDrinkers: string[],
  totalGroupCents: number,
  lines: {
    lineIndex: number;
    description: string;
    qty: number;
    centsThb: number;
    isDrink: boolean;
    claimants: string[];
  }[],
): { split: Split; owed: Record<string, number> } {
  const native = allocateItemized(
    lines.reduce((s, l) => s + l.centsThb, 0) + Math.max(0, totalGroupCents),
    lines.map((l) => ({ amountCents: l.centsThb, members: l.claimants })),
    memberIds,
  );
  const weights = memberIds.map((id) => (native.ok ? native.itemSubtotals[id] ?? 0 : 1));
  const parts = allocate(totalGroupCents, weights);
  const values = Object.fromEntries(memberIds.map((id, i) => [id, parts[i]]));
  const split: Split = {
    method: "itemized",
    members: memberIds,
    values,
    itemized: {
      useVerifiedTotal: true,
      nonDrinkers,
      items: lines.map((l) => ({
        lineIndex: l.lineIndex,
        description: l.description,
        qty: l.qty,
        printedCents: l.centsThb,
        verifiedCents: l.centsThb,
        isDrink: l.isDrink,
        members: l.claimants,
      })),
    },
  };
  const res = splitAmount(totalGroupCents, split);
  return { split, owed: res.ok ? res.owed : values };
}

export function buildDemoGroups(): GroupDetail[] {
  const members: Member[] = [
    { id: "m-you", name: "You", email: "krishna@tinkeryard.dev", joined: true, removed: false },
    { id: "m-aisha", name: "Aisha", email: "aisha@example.com", joined: true, removed: false },
    { id: "m-liam", name: "Liam", email: "liam@example.com", joined: true, removed: false },
    { id: "m-priya", name: "Priya", email: "priya@example.com", joined: true, removed: false },
    { id: "m-kenji", name: "Kenji", email: "kenji@example.com", joined: true, removed: false },
  ];
  const all5 = members.map((m) => m.id);
  const drinkers = ["m-you", "m-liam", "m-priya", "m-kenji"];
  const r = DEMO_RATE_THB_TO_SGD;

  const vanSgd = convert(140000, r); // 5390
  const somboonSgd = convert(482035, r); // 18558
  const chatuchakSgd = convert(165000, r); // 6353
  const spaSgd = convert(620000, r); // 23870
  const octaveSgd = convert(535000, r); // 20598
  const bigCSgd = convert(240000, r); // 9240

  const hotelSplit: Split = {
    method: "shares",
    members: all5,
    values: { "m-you": 2, "m-aisha": 2, "m-liam": 2, "m-priya": 2, "m-kenji": 1 },
  };
  const hotelOwed = splitAmount(120000, hotelSplit);

  const equalVan = splitAmount(vanSgd, { method: "equal", members: all5 });
  const somboonItemized = makeItemized(all5, ["m-aisha"], somboonSgd, [
    { lineIndex: 0, description: "Signature Curry Crab (L)", qty: 1, centsThb: 140000, isDrink: false, claimants: all5 },
    { lineIndex: 1, description: "Tom Yum Goong Hotpot", qty: 1, centsThb: 65000, isDrink: false, claimants: all5 },
    { lineIndex: 2, description: "Stir-Fried Garlic Prawns", qty: 1, centsThb: 85000, isDrink: false, claimants: all5 },
    { lineIndex: 3, description: "Morning Glory Sambal", qty: 1, centsThb: 32000, isDrink: false, claimants: all5 },
    { lineIndex: 4, description: "Mango Sticky Rice", qty: 2, centsThb: 48000, isDrink: false, claimants: all5 },
    { lineIndex: 5, description: "Chang Draft Beer Tower", qty: 1, centsThb: 39000, isDrink: true, claimants: drinkers },
  ]);
  const chatuchakEqual = splitAmount(chatuchakSgd, { method: "equal", members: all5 });
  const spaItemized = makeItemized(all5, [], spaSgd, [
    { lineIndex: 0, description: "Thai Massage + Herbal (90m) — You & Liam", qty: 2, centsThb: 260000, isDrink: false, claimants: ["m-you", "m-liam"] },
    { lineIndex: 1, description: "Aromatherapy Oil Massage (60m) — Aisha & Priya", qty: 2, centsThb: 240000, isDrink: false, claimants: ["m-aisha", "m-priya"] },
    { lineIndex: 2, description: "Foot Reflexology (60m) — Kenji", qty: 1, centsThb: 60000, isDrink: false, claimants: ["m-kenji"] },
  ]);
  const octaveItemized = makeItemized(all5, ["m-aisha"], octaveSgd, [
    { lineIndex: 0, description: "Bangkok Sunset Cocktails", qty: 4, centsThb: 192000, isDrink: true, claimants: drinkers },
    { lineIndex: 1, description: "Lychee Rose Zero-Proof Mocktail", qty: 1, centsThb: 32000, isDrink: false, claimants: ["m-aisha"] },
    { lineIndex: 2, description: "Wagyu Sliders & Truffle Fries", qty: 1, centsThb: 230555, isDrink: false, claimants: all5 },
  ]);
  const bigCSplit: Split = {
    method: "percent",
    members: all5,
    values: { "m-you": 25, "m-aisha": 25, "m-liam": 20, "m-priya": 15, "m-kenji": 15 },
  };
  const bigCOwed = splitAmount(bigCSgd, bigCSplit);

  const bkkExpenses: Expense[] = [
    {
      id: "exp-paynow",
      kind: "payment",
      description: "Priya paid Liam",
      amount: 15000,
      category: "general",
      date: "2026-11-15",
      paid: { "m-priya": 15000 },
      owed: { "m-liam": 15000 },
      split: null,
      notes: "PayNow partial transfer towards Mahanakhon hotel room.",
      hasReceipt: false,
      original: null,
      repeat: "never",
      nextRepeat: null,
      createdBy: "Priya",
      createdAt: "2026-11-15T10:15:00Z",
      deleted: false,
    },
    {
      id: "exp-bigc",
      kind: "expense",
      description: "Big C Supercenter Thai Snacks & Souvenir Run",
      amount: bigCSgd,
      category: "groceries",
      date: "2026-11-14",
      paid: { "m-aisha": bigCSgd },
      owed: bigCOwed.ok ? bigCOwed.owed : {},
      split: bigCSplit,
      notes: "Dried mango, Tao Kae Noi seaweed packs & Thai chili paste haul.",
      hasReceipt: false,
      original: { currency: "THB", amount: 240000, rate: r },
      repeat: "never",
      nextRepeat: null,
      createdBy: "Aisha",
      createdAt: "2026-11-14T16:40:00Z",
      deleted: false,
    },
    {
      id: "exp-octave",
      kind: "expense",
      description: "Octave Rooftop Lounge & Bar (Marriott Sukhumvit)",
      amount: octaveSgd,
      category: "food",
      date: "2026-11-14",
      paid: { "m-you": octaveSgd },
      owed: octaveItemized.owed,
      split: octaveItemized.split,
      notes: "Cocktail round split among drinkers only; Aisha had the mocktail + bar bites.",
      hasReceipt: true,
      original: { currency: "THB", amount: 535000, rate: r },
      repeat: "never",
      nextRepeat: null,
      createdBy: "You",
      createdAt: "2026-11-14T22:10:00Z",
      deleted: false,
    },
    {
      id: "exp-spa",
      kind: "expense",
      description: "Let's Relax Spa Thonglor (Massage & Herbal Compress)",
      amount: spaSgd,
      category: "fun",
      date: "2026-11-13",
      paid: { "m-you": 13870, "m-priya": 10000 },
      owed: spaItemized.owed,
      split: spaItemized.split,
      notes: "You & Priya split the card payment at checkout; each person pays their treatment tier.",
      hasReceipt: true,
      original: { currency: "THB", amount: 620000, rate: r },
      repeat: "never",
      nextRepeat: null,
      createdBy: "You",
      createdAt: "2026-11-13T17:30:00Z",
      deleted: false,
    },
    {
      id: "exp-chatuchak",
      kind: "expense",
      description: "Chatuchak Weekend Market & Coconut Ice Cream",
      amount: chatuchakSgd,
      category: "food",
      date: "2026-11-13",
      paid: { "m-priya": chatuchakSgd },
      owed: chatuchakEqual.ok ? chatuchakEqual.owed : {},
      split: { method: "equal", members: all5 },
      notes: "Shared street food stalls, iced Thai milk tea, and mango shakes.",
      hasReceipt: false,
      original: { currency: "THB", amount: 165000, rate: r },
      repeat: "never",
      nextRepeat: null,
      createdBy: "Priya",
      createdAt: "2026-11-13T13:20:00Z",
      deleted: false,
    },
    {
      id: "exp-somboon",
      kind: "expense",
      description: "Somboon Seafood Bantadthong",
      amount: somboonSgd,
      category: "food",
      date: "2026-11-12",
      paid: { "m-kenji": somboonSgd },
      owed: somboonItemized.owed,
      split: somboonItemized.split,
      notes: "Aisha excluded from Chang beer tower; 10% service charge & 7% VAT split proportionally.",
      hasReceipt: true,
      original: { currency: "THB", amount: 482035, rate: r },
      repeat: "never",
      nextRepeat: null,
      createdBy: "Kenji",
      createdAt: "2026-11-12T20:45:00Z",
      deleted: false,
    },
    {
      id: "exp-van",
      kind: "expense",
      description: "Suvarnabhumi Airport SUV Van + Expressway Toll",
      amount: vanSgd,
      category: "transport",
      date: "2026-11-12",
      paid: { "m-you": vanSgd },
      owed: equalVan.ok ? equalVan.owed : {},
      split: { method: "equal", members: all5 },
      notes: "Klook private 6-seater pickup from BKK to Silom.",
      hasReceipt: false,
      original: { currency: "THB", amount: 140000, rate: r },
      repeat: "never",
      nextRepeat: null,
      createdBy: "You",
      createdAt: "2026-11-12T15:10:00Z",
      deleted: false,
    },
    {
      id: "exp-hotel",
      kind: "expense",
      description: "The Standard Mahanakhon Hotel (2 rooms, 3 nights)",
      amount: 120000,
      category: "travel",
      date: "2026-11-12",
      paid: { "m-liam": 120000 },
      owed: hotelOwed.ok ? hotelOwed.owed : {},
      split: hotelSplit,
      notes: "Paid upfront in SGD; Kenji arrived 1 night later (1 share vs 2 shares each).",
      hasReceipt: false,
      original: null,
      repeat: "never",
      nextRepeat: null,
      createdBy: "Liam",
      createdAt: "2026-11-12T14:00:00Z",
      deleted: false,
    },
  ];

  const bkkComments: Comment[] = [
    {
      id: "cmt-1",
      expenseId: "exp-somboon",
      author: "Aisha",
      body: "Thanks for taking the Chang beer tower off my share!",
      createdAt: "2026-11-12T21:15:00Z",
      mine: false,
    },
    {
      id: "cmt-2",
      expenseId: "exp-somboon",
      author: "You",
      body: "All sorted — service charge and 7% VAT followed proportionally too.",
      createdAt: "2026-11-12T21:18:00Z",
      mine: true,
    },
  ];

  const bkkActivity: Activity[] = [
    {
      id: "act-1",
      groupId: DEMO_GROUP_ID,
      groupName: "Bangkok Long Weekend 🇹🇭",
      actor: "Priya",
      text: "Priya paid Liam S$150.00 (PayNow partial transfer)",
      expenseId: "exp-paynow",
      createdAt: "2026-11-15T10:15:00Z",
      mine: false,
    },
    {
      id: "act-2",
      groupId: DEMO_GROUP_ID,
      groupName: "Bangkok Long Weekend 🇹🇭",
      actor: "Aisha",
      text: "Aisha added Big C Supercenter Thai Snacks (฿2,400.00 → S$92.40)",
      expenseId: "exp-bigc",
      createdAt: "2026-11-14T16:40:00Z",
      mine: false,
    },
    {
      id: "act-3",
      groupId: DEMO_GROUP_ID,
      groupName: "Bangkok Long Weekend 🇹🇭",
      actor: "You",
      text: "You added Octave Rooftop Lounge & Bar (฿5,350.00 → S$205.98)",
      expenseId: "exp-octave",
      createdAt: "2026-11-14T22:10:00Z",
      mine: true,
    },
    {
      id: "act-4",
      groupId: DEMO_GROUP_ID,
      groupName: "Bangkok Long Weekend 🇹🇭",
      actor: "You",
      text: "You & Priya split Let's Relax Spa Thonglor (฿6,200.00 → S$238.70)",
      expenseId: "exp-spa",
      createdAt: "2026-11-13T17:30:00Z",
      mine: true,
    },
    {
      id: "act-5",
      groupId: DEMO_GROUP_ID,
      groupName: "Bangkok Long Weekend 🇹🇭",
      actor: "Kenji",
      text: "Kenji added Somboon Seafood Bantadthong (฿4,820.35 → S$185.58)",
      expenseId: "exp-somboon",
      createdAt: "2026-11-12T20:45:00Z",
      mine: false,
    },
  ];

  const bkkBalances = netBalances(bkkExpenses, all5);
  const bkkDebts = debts(bkkExpenses, true);

  const bkkGroup: GroupDetail = {
    id: DEMO_GROUP_ID,
    name: "Bangkok Long Weekend 🇹🇭",
    kind: "trip",
    currency: "SGD",
    simplify: true,
    meId: "m-you",
    members,
    expenses: bkkExpenses,
    comments: bkkComments,
    activity: bkkActivity,
    balances: bkkBalances,
    debts: bkkDebts,
    trip: {
      destination: "Bangkok",
      start: "2026-11-12",
      end: "2026-11-15",
      currency: "THB",
    },
    tab: null,
  };

  // Secondary group so multi-group Dashboard & Friends tabs look authentic out of the box
  const baliMembers: Member[] = [
    { id: "b-you", name: "You", email: "krishna@tinkeryard.dev", joined: true, removed: false },
    { id: "b-sam", name: "Sam", email: "sam@example.com", joined: true, removed: false },
    { id: "b-alex", name: "Alex", email: "alex@example.com", joined: true, removed: false },
    { id: "b-maya", name: "Maya", email: "maya@example.com", joined: true, removed: false },
  ];
  const baliIds = baliMembers.map((m) => m.id);
  const villaSplit = splitAmount(56960, { method: "equal", members: baliIds });
  const baliExpenses: Expense[] = [
    {
      id: "bali-villa",
      kind: "expense",
      description: "Uluwatu Surf Villa Deposit",
      amount: 56960,
      category: "travel",
      date: "2026-10-19",
      paid: { "b-you": 56960 },
      owed: villaSplit.ok ? villaSplit.owed : {},
      split: { method: "equal", members: baliIds },
      notes: "4 nights near Bingin Beach.",
      hasReceipt: false,
      original: null,
      repeat: "never",
      nextRepeat: null,
      createdBy: "You",
      createdAt: "2026-10-19T09:00:00Z",
      deleted: false,
    },
  ];
  const baliGroup: GroupDetail = {
    id: DEMO_BALI_GROUP_ID,
    name: "Bali Surfing Trip",
    kind: "trip",
    currency: "SGD",
    simplify: true,
    meId: "b-you",
    members: baliMembers,
    expenses: baliExpenses,
    comments: [],
    activity: [
      {
        id: "act-bali-1",
        groupId: DEMO_BALI_GROUP_ID,
        groupName: "Bali Surfing Trip",
        actor: "You",
        text: "You added Uluwatu Surf Villa Deposit (S$569.60)",
        expenseId: "bali-villa",
        createdAt: "2026-10-19T09:00:00Z",
        mine: true,
      },
    ],
    balances: netBalances(baliExpenses, baliIds),
    debts: debts(baliExpenses, true),
    trip: null,
    tab: null,
  };

  return [bkkGroup, baliGroup];
}
