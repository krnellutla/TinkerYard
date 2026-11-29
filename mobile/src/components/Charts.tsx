import React, { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Line, Path, Polyline, Rect, Text as SvgText } from "react-native-svg";
import {
  buildDonutArcs,
  categoryBreakdown,
  currencyBreakdown,
  dailySpending,
  memberComparison,
} from "@tallyback/split/lib/analytics";
import { formatMoney, formatRate } from "@tallyback/split/lib/money";
import type { Expense, Member } from "@tallyback/split/lib/types";
import { useApp } from "@/state/AppContext";
import { haptics } from "@/utils/haptics";

function shortDay(iso: string): string {
  const parts = iso.split("-");
  if (parts.length !== 3) return iso;
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const m = months[Number(parts[1]) - 1] ?? parts[1];
  return `${Number(parts[2])} ${m}`;
}

export function CategoryDonutChart({ expenses, currency }: { expenses: Expense[]; currency: string }) {
  const { theme } = useApp();
  const { colors, charts, typography, radii } = theme;
  const slices = useMemo(() => categoryBreakdown(expenses), [expenses]);
  const [selected, setSelected] = useState<string | null>(null);

  const size = 188;
  const cx = size / 2;
  const cy = size / 2;
  const r = 74;
  const arcs = useMemo(() => buildDonutArcs(slices, cx, cy, r), [slices, cx, cy, r]);

  if (!slices.length) return null;

  const total = slices.reduce((sum, s) => sum + s.amount, 0);
  const expenseCount = slices.reduce((sum, s) => sum + s.count, 0);
  const focused = slices.find((s) => s.category === selected) ?? null;

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.line, borderRadius: radii.lg }]}>
      <View style={[styles.rowBetween, { marginBottom: 12 }]}>
        <Text style={[typography.h2, { color: colors.ink }]}>Spending by category</Text>
        <Text style={[typography.caption, { color: colors.muted }]}>
          {expenseCount} {expenseCount === 1 ? "expense" : "expenses"}
        </Text>
      </View>
      <View style={styles.donutWrap}>
        <View style={styles.donutSvgBox}>
          <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
            <Circle cx={cx} cy={cy} r={r} fill="none" stroke={colors.paper} strokeWidth={20} />
            {arcs.map((arc) => {
              const { slice, index } = arc;
              const color = charts.categories[index % charts.categories.length];
              const isSel = selected === slice.category;
              const dimmed = selected !== null && !isSel;
              const strokeWidth = isSel ? 24 : 20;
              const onPress = () => {
                haptics.selection();
                setSelected((prev) => (prev === slice.category ? null : slice.category));
              };
              if (arc.isFullCircle) {
                return (
                  <Circle
                    key={slice.category}
                    cx={cx}
                    cy={cy}
                    r={r}
                    fill="none"
                    stroke={color}
                    strokeWidth={strokeWidth}
                    opacity={dimmed ? 0.32 : 1}
                    onPress={onPress}
                  />
                );
              }
              return (
                <Path
                  key={slice.category}
                  d={arc.d}
                  fill="none"
                  stroke={color}
                  strokeWidth={strokeWidth}
                  strokeLinecap="butt"
                  opacity={dimmed ? 0.32 : 1}
                  onPress={onPress}
                />
              );
            })}
          </Svg>
          <View style={styles.donutCenter} pointerEvents="none">
            <Text style={[typography.micro, { color: colors.muted, textAlign: "center" }]} numberOfLines={1} ellipsizeMode="tail">
              {focused ? focused.label.toUpperCase() : "TOTAL"}
            </Text>
            <Text
              style={[styles.donutCenterAmount, { color: colors.ink }]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.65}
            >
              {formatMoney(focused ? focused.amount : total, currency)}
            </Text>
            {focused ? (
              <Text style={[typography.caption, { color: colors.good, fontWeight: "600" }]}>{focused.pct}%</Text>
            ) : null}
          </View>
        </View>
      </View>

      <View style={{ marginTop: 10 }}>
        {slices.map((slice, i) => {
          const color = charts.categories[i % charts.categories.length];
          const isSel = selected === slice.category;
          return (
            <Pressable
              key={slice.category}
              onPress={() => {
                haptics.selection();
                setSelected((prev) => (prev === slice.category ? null : slice.category));
              }}
              style={[
                styles.legendRow,
                {
                  backgroundColor: isSel ? colors.paper : "transparent",
                  borderRadius: radii.sm,
                },
              ]}
            >
              <View style={styles.legendLeft}>
                <View style={[styles.dot, { backgroundColor: color }]} />
                <Text
                  style={[typography.bodyMedium, { color: colors.ink, flexShrink: 1 }]}
                  numberOfLines={1}
                  ellipsizeMode="tail"
                >
                  {slice.icon} {slice.label}
                </Text>
              </View>
              <View style={styles.legendRight}>
                <Text style={[typography.monoSm, { color: colors.ink, fontWeight: "700" }]}>
                  {formatMoney(slice.amount, currency)}
                </Text>
                <Text style={[typography.caption, { color: colors.muted, width: 44, textAlign: "right" }]}>
                  {slice.pct}%
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function MemberPaidVsShareChart({
  expenses,
  members,
  currency,
}: {
  expenses: Expense[];
  members: Member[];
  currency: string;
}) {
  const { theme } = useApp();
  const { colors, charts, typography, radii } = theme;
  const rows = useMemo(() => memberComparison(expenses, members), [expenses, members]);
  if (!rows.length) return null;

  const maxCents = Math.max(1, ...rows.flatMap((r) => [r.paid, r.share]));

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.line, borderRadius: radii.lg }]}>
      <View style={[styles.rowBetween, { flexWrap: "wrap" }]}>
        <Text style={[typography.h2, { color: colors.ink }]}>Paid vs. fair share</Text>
        <View style={styles.inlineLegend}>
          <View style={styles.inlineLegendItem}>
            <View style={[styles.miniSwatch, { backgroundColor: charts.paidBar }]} />
            <Text style={[typography.caption, { color: colors.muted }]}>Paid</Text>
          </View>
          <View style={styles.inlineLegendItem}>
            <View style={[styles.miniSwatch, { backgroundColor: charts.shareBar }]} />
            <Text style={[typography.caption, { color: colors.muted }]}>Fair share</Text>
          </View>
        </View>
      </View>

      <View style={{ gap: 14, marginTop: 14 }}>
        {rows.map((r) => {
          const paidPct = r.paid > 0 ? Math.max(3, (r.paid / maxCents) * 100) : 0;
          const sharePct = r.share > 0 ? Math.max(3, (r.share / maxCents) * 100) : 0;
          const netColor = r.net > 0 ? colors.good : r.net < 0 ? colors.bad : colors.muted;
          return (
            <View key={r.id} style={{ gap: 5 }}>
              <View style={styles.rowBetween}>
                <Text style={[typography.bodyMedium, { color: colors.ink, fontWeight: "600" }]}>{r.name}</Text>
                <Text style={[typography.monoSm, { color: netColor, fontWeight: "700" }]}>
                  {r.net > 0 ? "+" : ""}
                  {formatMoney(r.net, currency)}
                </Text>
              </View>

              <View style={styles.barRow}>
                <View style={[styles.barTrack, { backgroundColor: colors.paper }]}>
                  <View style={[styles.barFill, { width: `${paidPct}%`, backgroundColor: charts.paidBar }]} />
                </View>
                <Text style={[typography.monoXs, { color: colors.muted, width: 78, textAlign: "right" }]}>
                  {formatMoney(r.paid, currency)}
                </Text>
              </View>

              <View style={styles.barRow}>
                <View style={[styles.barTrack, { backgroundColor: colors.paper }]}>
                  <View style={[styles.barFill, { width: `${sharePct}%`, backgroundColor: charts.shareBar }]} />
                </View>
                <Text style={[typography.monoXs, { color: colors.muted, width: 78, textAlign: "right" }]}>
                  {formatMoney(r.share, currency)}
                </Text>
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
}

export function CurrencyExposureCard({ expenses, currency }: { expenses: Expense[]; currency: string }) {
  const { theme } = useApp();
  const { colors, charts, typography, radii } = theme;
  const slices = useMemo(() => currencyBreakdown(expenses, currency), [expenses, currency]);
  if (!slices.length) return null;

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.line, borderRadius: radii.lg }]}>
      <View style={styles.rowBetween}>
        <Text style={[typography.h2, { color: colors.ink }]}>Currency exposure</Text>
        <Text style={[typography.caption, { color: colors.muted }]}>Settled in {currency}</Text>
      </View>

      <View style={[styles.stackedTrack, { backgroundColor: colors.paper, marginTop: 12 }]}>
        {slices.map((s, i) => (
          <View
            key={s.currency}
            style={{
              width: `${Math.max(3, s.pct)}%`,
              height: "100%",
              backgroundColor: charts.currencies[i % charts.currencies.length],
            }}
          />
        ))}
      </View>

      <View style={{ gap: 10, marginTop: 14 }}>
        {slices.map((s, i) => {
          const color = charts.currencies[i % charts.currencies.length];
          return (
            <View key={s.currency} style={styles.rowBetween}>
              <View style={styles.legendLeft}>
                <View style={[styles.dot, { backgroundColor: color }]} />
                <Text style={[typography.bodyMedium, { color: colors.ink, fontWeight: "700" }]}>
                  {s.currency}
                </Text>
                <Text style={[typography.caption, { color: colors.muted }]}>
                  {s.count} {s.count === 1 ? "bill" : "bills"} · {s.pct}%
                </Text>
              </View>
              <View style={{ alignItems: "flex-end" }}>
                <Text style={[typography.monoSm, { color: colors.ink, fontWeight: "700" }]}>
                  {formatMoney(s.groupCents, currency)}
                </Text>
                {s.avgRate !== null ? (
                  <Text style={[typography.monoXs, { color: colors.good }]}>
                    {formatMoney(s.originalCents, s.currency)} · {formatRate(s.avgRate, s.currency, currency)}
                  </Text>
                ) : null}
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
}

export function DailySpendChart({ expenses, currency }: { expenses: Expense[]; currency: string }) {
  const { theme } = useApp();
  const { colors, charts, typography, radii } = theme;
  const series = useMemo(() => dailySpending(expenses), [expenses]);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  if (!series.days.length) return null;

  const W = 340;
  const H = 156;
  const padX = 18;
  const topY = 26;
  const baseY = 124;
  const plotH = baseY - topY;
  const n = series.days.length;
  const step = (W - padX * 2) / n;
  const barW = Math.min(44, Math.max(16, step * 0.56));
  const maxDay = Math.max(1, series.maxDayCents);
  const maxCum = Math.max(1, series.total);

  const avgY = baseY - (series.averagePerDay / maxDay) * plotH;
  const polyPoints = series.days
    .map((d, idx) => {
      const cx = padX + idx * step + step / 2;
      const cy = baseY - (d.cumulative / maxCum) * plotH;
      return `${cx.toFixed(1)},${cy.toFixed(1)}`;
    })
    .join(" ");

  const focusedDay = series.days.find((d) => d.date === selectedDate) ?? series.days[series.days.length - 1];

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.line, borderRadius: radii.lg }]}>
      <View style={styles.rowBetween}>
        <Text style={[typography.h2, { color: colors.ink }]}>Daily &amp; cumulative spend</Text>
        <Text style={[typography.caption, { color: colors.muted }]}>
          Avg {formatMoney(series.averagePerDay, currency)}/d
        </Text>
      </View>

      <Svg width="100%" height={164} viewBox={`0 0 ${W} ${H}`} style={{ marginTop: 8 }}>
        <Line
          x1={padX}
          y1={avgY}
          x2={W - padX}
          y2={avgY}
          stroke={colors.muted}
          strokeWidth={1}
          strokeDasharray="4,4"
          opacity={0.55}
        />

        {series.days.map((d, idx) => {
          const h = Math.max(6, (d.amount / maxDay) * plotH);
          const x = padX + idx * step + (step - barW) / 2;
          const y = baseY - h;
          const isSel = focusedDay.date === d.date;
          const showTopAmount = n <= 5 || step >= 52 || isSel;
          const showAxisDate = n <= 5 || idx === 0 || idx === n - 1 || isSel || idx % 2 === 0;
          return (
            <React.Fragment key={d.date}>
              <Rect
                x={x}
                y={y}
                width={barW}
                height={h}
                rx={6}
                fill={charts.dailyBar}
                opacity={isSel ? 1 : 0.72}
                onPress={() => {
                  haptics.selection();
                  setSelectedDate(d.date);
                }}
              />
              {showTopAmount ? (
                <SvgText
                  x={x + barW / 2}
                  y={Math.max(12, y - 6)}
                  fontSize={9}
                  fontWeight="700"
                  fill={colors.ink}
                  textAnchor="middle"
                >
                  {formatMoney(d.amount, currency).replace(/\.00$/, "")}
                </SvgText>
              ) : null}
              {showAxisDate ? (
                <SvgText
                  x={x + barW / 2}
                  y={baseY + 16}
                  fontSize={10}
                  fill={isSel ? colors.ink : colors.muted}
                  fontWeight={isSel ? "700" : "500"}
                  textAnchor="middle"
                >
                  {shortDay(d.date)}
                </SvgText>
              ) : null}
            </React.Fragment>
          );
        })}

        {n > 1 ? (
          <Polyline
            points={polyPoints}
            fill="none"
            stroke={charts.cumulativeLine}
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : null}

        {series.days.map((d, idx) => {
          const cx = padX + idx * step + step / 2;
          const cy = baseY - (d.cumulative / maxCum) * plotH;
          return (
            <Circle
              key={`dot-${d.date}`}
              cx={cx}
              cy={cy}
              r={4}
              fill={charts.cumulativeLine}
              stroke={colors.card}
              strokeWidth={1.5}
              onPress={() => {
                haptics.selection();
                setSelectedDate(d.date);
              }}
            />
          );
        })}
      </Svg>

      <View
        style={[
          styles.inspector,
          { backgroundColor: colors.paper, borderColor: colors.line, borderRadius: radii.md },
        ]}
      >
        <View style={styles.rowBetween}>
          <Text style={[typography.captionMedium, { color: colors.ink }]}>
            {shortDay(focusedDay.date)} · {focusedDay.count} {focusedDay.count === 1 ? "bill" : "bills"}
          </Text>
          <Text style={[typography.monoSm, { color: colors.ink, fontWeight: "700" }]}>
            {formatMoney(focusedDay.amount, currency)} (Σ {formatMoney(focusedDay.cumulative, currency)})
          </Text>
        </View>
        {Object.keys(focusedDay.foreignTotals).length > 0 ? (
          <Text style={[typography.monoXs, { color: colors.good, marginTop: 2 }]}>
            Local paid:{" "}
            {Object.entries(focusedDay.foreignTotals)
              .map(([cur, c]) => formatMoney(c, cur))
              .join(" + ")}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    padding: 16,
  },
  donutWrap: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 4,
  },
  donutSvgBox: {
    width: 188,
    height: 188,
    alignItems: "center",
    justifyContent: "center",
  },
  donutCenter: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
    width: 96,
    paddingHorizontal: 2,
  },
  donutCenterAmount: {
    fontSize: 15,
    lineHeight: 19,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
    marginTop: 2,
    textAlign: "center",
  },
  legendRow: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 8,
  },
  legendLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flex: 1,
    minWidth: 0,
    paddingRight: 8,
  },
  legendRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexShrink: 0,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  inlineLegend: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  inlineLegendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  miniSwatch: {
    width: 8,
    height: 8,
    borderRadius: 2,
  },
  barRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  barTrack: {
    flex: 1,
    height: 9,
    borderRadius: 5,
    overflow: "hidden",
  },
  barFill: {
    height: "100%",
    borderRadius: 5,
  },
  stackedTrack: {
    height: 12,
    borderRadius: 999,
    overflow: "hidden",
    flexDirection: "row",
  },
  inspector: {
    marginTop: 8,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
});
