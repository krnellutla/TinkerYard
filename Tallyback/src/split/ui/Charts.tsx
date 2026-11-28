"use client";

import { useState } from "react";
import { formatMoney, formatRate } from "../lib/money";
import { buildDonutArcs, type CategorySlice, type CurrencySlice, type DailySpendSeries, type MemberSpendRow } from "../lib/analytics";

const PALETTE = ["#1C1B19", "#C2410C", "#15803D", "#A16207", "#0F766E", "#4F46E5", "#6B675F"];

/**
 * Interactive SVG Donut Chart breaking down group expenses by category.
 */
export function CategoryDonutChart({ data, total, currency }: { data: CategorySlice[]; total: number; currency: string }) {
  const [active, setActive] = useState<string | null>(null);
  if (!data.length || total <= 0) return null;

  const size = 188;
  const cx = size / 2;
  const cy = size / 2;
  const radius = 74;
  const strokeWidth = 20;
  const arcs = buildDonutArcs(data, cx, cy, radius);
  const focused = data.find((s) => s.category === active) ?? null;

  return (
    <div className="rounded-2xl border border-line bg-card p-4">
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h3 className="text-base font-bold">Spending by category</h3>
        <span className="text-xs text-muted">{data.reduce((n, d) => n + d.count, 0)} expenses</span>
      </div>
      <div className="flex flex-col items-center gap-3">
        <div className="relative h-[188px] w-[188px] shrink-0">
          <svg viewBox={`0 0 ${size} ${size}`} className="h-full w-full" role="img" aria-label="Category spending donut chart">
            <circle cx={cx} cy={cy} r={radius} fill="none" stroke="var(--color-paper, #f6f4ef)" strokeWidth={strokeWidth} />
            {arcs.map((arc) => {
              const { slice, index } = arc;
              const color = PALETTE[index % PALETTE.length];
              const isSel = active === slice.category;
              const dim = active !== null && !isSel;
              const sw = isSel ? strokeWidth + 4 : strokeWidth;
              const toggle = () => setActive((cur) => (cur === slice.category ? null : slice.category));
              if (arc.isFullCircle) {
                return (
                  <circle
                    key={slice.category}
                    cx={cx}
                    cy={cy}
                    r={radius}
                    fill="none"
                    stroke={color}
                    strokeWidth={sw}
                    opacity={dim ? 0.32 : 1}
                    className="cursor-pointer transition-all duration-150"
                    onClick={toggle}
                  />
                );
              }
              return (
                <path
                  key={slice.category}
                  d={arc.d}
                  fill="none"
                  stroke={color}
                  strokeWidth={sw}
                  strokeLinecap="butt"
                  opacity={dim ? 0.32 : 1}
                  className="cursor-pointer transition-all duration-150"
                  onClick={toggle}
                />
              );
            })}
          </svg>
          <div className="pointer-events-none absolute left-1/2 top-1/2 flex w-[96px] -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center text-center">
            <span className="w-full truncate text-[10px] font-semibold uppercase tracking-wide text-muted">
              {focused ? focused.label : "TOTAL"}
            </span>
            <span className="mt-0.5 w-full truncate text-[14px] font-bold leading-tight tabular-nums text-ink">
              {formatMoney(focused ? focused.amount : total, currency)}
            </span>
            {focused && <span className="text-[11px] font-semibold text-good">{focused.pct}%</span>}
          </div>
        </div>

        <ul className="w-full min-w-0 space-y-1 text-sm">
          {data.map((slice, idx) => {
            const color = PALETTE[idx % PALETTE.length];
            const isSelected = active === slice.category;
            return (
              <li key={slice.category}>
                <button
                  type="button"
                  onClick={() => setActive((cur) => (cur === slice.category ? null : slice.category))}
                  className={`flex min-h-10 w-full items-center justify-between gap-2 rounded-xl px-2 py-1.5 text-left transition-colors ${isSelected ? "bg-paper" : "hover:bg-paper/60"}`}
                >
                  <span className="flex min-w-0 flex-1 items-center gap-2">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: color }} aria-hidden="true" />
                    <span className="truncate font-medium">
                      {slice.icon} {slice.label}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-1.5">
                    <span className="font-mono text-xs font-bold tabular-nums text-ink">
                      {formatMoney(slice.amount, currency)}
                    </span>
                    <span className="w-11 text-right text-xs text-muted">{slice.pct}%</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

/**
 * Dual-bar chart comparing what each member paid out of pocket vs. their consumed share.
 */
export function MemberPaidVsShareChart({ rows, currency, meId }: { rows: MemberSpendRow[]; currency: string; meId: string }) {
  if (!rows.length) return null;
  const maxVal = Math.max(1, ...rows.flatMap((r) => [r.paid, r.share]));

  return (
    <div className="rounded-2xl border border-line bg-card p-4">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-base font-bold">Paid vs. fair share</h3>
        <div className="flex items-center gap-3 text-[11px] text-muted">
          <span className="flex items-center gap-1">
            <span className="inline-block h-2 w-2 rounded-sm bg-good" /> Paid
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block h-2 w-2 rounded-sm bg-warn" /> Fair share
          </span>
        </div>
      </div>

      <ul className="space-y-3">
        {rows.map((r) => {
          const paidPct = (r.paid / maxVal) * 100;
          const sharePct = (r.share / maxVal) * 100;
          const label = r.id === meId ? "You" : r.name;
          return (
            <li key={r.id} className="space-y-1">
              <div className="flex items-baseline justify-between gap-2 text-sm">
                <span className="font-medium text-ink">{label}</span>
                <span className={`font-mono text-xs font-semibold tabular-nums ${r.net > 0 ? "text-good" : r.net < 0 ? "text-bad" : "text-muted"}`}>
                  {r.net === 0 ? "Even" : `${r.net > 0 ? "+" : "−"}${formatMoney(Math.abs(r.net), currency)}`}
                </span>
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-paper">
                    <div className="h-full rounded-full bg-good transition-all duration-300" style={{ width: `${Math.max(paidPct, r.paid > 0 ? 3 : 0)}%` }} />
                  </div>
                  <span className="w-20 text-right font-mono text-[11px] tabular-nums text-muted">{formatMoney(r.paid, currency)}</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-paper">
                    <div className="h-full rounded-full bg-warn transition-all duration-300" style={{ width: `${Math.max(sharePct, r.share > 0 ? 3 : 0)}%` }} />
                  </div>
                  <span className="w-20 text-right font-mono text-[11px] tabular-nums text-muted">{formatMoney(r.share, currency)}</span>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function shortDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
  return d.toLocaleDateString("en", { day: "numeric", month: "short" });
}

/**
 * Daily expenditure bar chart + cumulative trend polyline with interactive day inspector.
 */
export function DailySpendChart({ series, currency }: { series: DailySpendSeries; currency: string }) {
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  if (series.days.length === 0) return null;

  const w = 340;
  const h = 156;
  const padX = 18;
  const padTop = 26;
  const baseY = 124;
  const plotW = w - padX * 2;
  const plotH = baseY - padTop;
  const n = series.days.length;
  const maxY = Math.max(1, series.maxDayCents);
  const slotW = plotW / n;
  const barW = Math.min(44, Math.max(16, slotW * 0.56));
  const avgY = baseY - (series.averagePerDay / maxY) * plotH;

  const linePts = series.days
    .map((d, idx) => {
      const x = padX + slotW * idx + slotW / 2;
      const y = baseY - (d.cumulative / Math.max(1, series.total)) * plotH;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  const focusedDay = series.days.find((d) => d.date === selectedDate) ?? series.days[series.days.length - 1];

  return (
    <div className="rounded-2xl border border-line bg-card p-4">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-base font-bold">Daily &amp; cumulative spend</h3>
        <span className="text-xs text-muted">Avg {formatMoney(series.averagePerDay, currency)}/d</span>
      </div>

      <svg viewBox={`0 0 ${w} ${h}`} className="w-full overflow-visible" role="img" aria-label="Daily spending bar and cumulative trend chart">
        <line x1={padX} y1={avgY} x2={w - padX} y2={avgY} stroke="var(--color-muted, #6b675f)" strokeDasharray="4 4" strokeOpacity="0.55" />

        {series.days.map((d, idx) => {
          const barH = Math.max(6, (d.amount / maxY) * plotH);
          const x = padX + slotW * idx + (slotW - barW) / 2;
          const y = baseY - barH;
          const centerX = x + barW / 2;
          const isSel = focusedDay.date === d.date;
          const showTopAmount = n <= 5 || slotW >= 52 || isSel;
          const showAxisDate = n <= 5 || idx === 0 || idx === n - 1 || isSel || idx % 2 === 0;
          return (
            <g key={d.date} className="cursor-pointer" onClick={() => setSelectedDate(d.date)}>
              <rect x={x} y={y} width={barW} height={barH} rx={6} fill="var(--color-ink, #1c1b19)" fillOpacity={isSel ? 1 : 0.72} />
              {showTopAmount && (
                <text x={centerX} y={Math.max(12, y - 6)} fontSize="9" fontWeight="700" textAnchor="middle" fill="var(--color-ink, #1c1b19)">
                  {formatMoney(d.amount, currency).replace(/\.00$/, "")}
                </text>
              )}
              {showAxisDate && (
                <text x={centerX} y={baseY + 16} fontSize="10" fontWeight={isSel ? "700" : "500"} textAnchor="middle" fill={isSel ? "var(--color-ink, #1c1b19)" : "var(--color-muted, #6b675f)"}>
                  {shortDate(d.date)}
                </text>
              )}
            </g>
          );
        })}

        {n > 1 && (
          <polyline fill="none" stroke="var(--color-good, #15803d)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" points={linePts} />
        )}
        {series.days.map((d, idx) => {
          const cx = padX + slotW * idx + slotW / 2;
          const cy = baseY - (d.cumulative / Math.max(1, series.total)) * plotH;
          return (
            <circle
              key={`pt-${d.date}`}
              cx={cx}
              cy={cy}
              r="4"
              fill="var(--color-good, #15803d)"
              stroke="var(--color-card, #ffffff)"
              strokeWidth="1.5"
              className="cursor-pointer"
              onClick={() => setSelectedDate(d.date)}
            />
          );
        })}
      </svg>

      <div className="mt-2 rounded-xl border border-line bg-paper px-3 py-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-ink">
            {shortDate(focusedDay.date)} · {focusedDay.count} {focusedDay.count === 1 ? "bill" : "bills"}
          </span>
          <span className="font-mono text-xs font-bold tabular-nums text-ink">
            {formatMoney(focusedDay.amount, currency)} (Σ {formatMoney(focusedDay.cumulative, currency)})
          </span>
        </div>
        {Object.keys(focusedDay.foreignTotals).length > 0 && (
          <p className="mt-0.5 font-mono text-[11px] text-good">
            Local paid:{" "}
            {Object.entries(focusedDay.foreignTotals)
              .map(([cur, c]) => formatMoney(c, cur))
              .join(" + ")}
          </p>
        )}
      </div>
    </div>
  );
}

/**
 * Currency exposure stacked bar comparing native group currency vs converted foreign spend (e.g. SGD vs THB).
 */
export function CurrencyExposureCard({ rows, groupCurrency }: { rows: CurrencySlice[]; groupCurrency: string }) {
  if (!rows.length) return null;
  const barColors = ["#1C1B19", "#15803D", "#B45309", "#4F46E5"];

  return (
    <div className="rounded-2xl border border-line bg-card p-4">
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h3 className="text-base font-bold">Currency exposure</h3>
        <span className="text-xs text-muted">Settled in {groupCurrency}</span>
      </div>

      <div className="flex h-3 w-full overflow-hidden rounded-full bg-paper">
        {rows.map((r, idx) => (
          <div
            key={r.currency}
            style={{ width: `${Math.max(3, r.pct)}%`, backgroundColor: barColors[idx % barColors.length] }}
            title={`${r.currency}: ${r.pct}%`}
          />
        ))}
      </div>

      <ul className="mt-3 space-y-2.5 text-sm">
        {rows.map((r, idx) => (
          <li key={r.currency} className="flex items-center justify-between gap-2">
            <span className="flex min-w-0 items-center gap-2">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: barColors[idx % barColors.length] }} aria-hidden="true" />
              <span className="font-bold">{r.currency}</span>
              <span className="truncate text-xs text-muted">
                {r.count} {r.count === 1 ? "bill" : "bills"} · {r.pct}%
              </span>
            </span>
            <span className="shrink-0 text-right font-mono text-xs tabular-nums">
              <b className="text-ink">{formatMoney(r.groupCents, groupCurrency)}</b>
              {r.avgRate !== null && (
                <span className="block text-[11px] text-good">
                  {formatMoney(r.originalCents, r.currency)} · {formatRate(r.avgRate, r.currency, groupCurrency)}
                </span>
              )}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

