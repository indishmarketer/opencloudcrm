"use client";

import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

// Chart colours: one blue for single-series data, then orange and aqua only
// when a second/third category is needed (validated categorical order).
export const SERIES = ["#2a78d6", "#eb6834", "#1baf7a"] as const;
export const BLUE = SERIES[0];
const GRID = "#ecebe8";
const AXIS = "#6b6b68";
const TOOLTIP = { borderRadius: 10, border: "1px solid #e2e2e0", fontSize: 13, boxShadow: "0 4px 16px rgba(0,0,0,0.06)" };

function formatDay(day: string) {
  return new Date(`${day}T00:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

/** Tiny trend line for a stat card. No axes, no interaction. */
export function Sparkline({ values }: { values: number[] }) {
  if (values.length < 2) return null;
  const data = values.map((v, i) => ({ i, v }));
  return (
    <ResponsiveContainer width="100%" height={36}>
      <LineChart data={data} margin={{ top: 4, right: 2, bottom: 4, left: 2 }}>
        <Line type="monotoneX" dataKey="v" stroke={BLUE} strokeWidth={2} dot={false} isAnimationActive={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}

/** One metric over time (single axis, by design: pick the metric with the
 * switcher above the chart instead of stacking two scales). */
export function TrendArea({ data, dataKey, label, height = 260 }: { data: Record<string, string | number>[]; dataKey: string; label: string; height?: number }) {
  if (!data.length) return <p className="py-16 text-center text-sm text-ink-soft">No data for this period yet.</p>;
  const xKey = "day" in data[0] ? "day" : "date";
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
        <defs>
          <linearGradient id={`fill-${dataKey}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={BLUE} stopOpacity={0.22} />
            <stop offset="100%" stopColor={BLUE} stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey={xKey} tickFormatter={formatDay} stroke={GRID} tick={{ fill: AXIS, fontSize: 12 }} tickLine={false} minTickGap={28} />
        <YAxis stroke={GRID} tick={{ fill: AXIS, fontSize: 12 }} tickLine={false} axisLine={false} width={36} allowDecimals={false} />
        <Tooltip labelFormatter={(l) => formatDay(String(l))} formatter={(v) => [Number(v).toLocaleString("en-IN"), label]} contentStyle={TOOLTIP} cursor={{ stroke: AXIS, strokeDasharray: "3 3" }} />
        <Area type="monotoneX" dataKey={dataKey} stroke={BLUE} strokeWidth={2} fill={`url(#fill-${dataKey})`} activeDot={{ r: 5, strokeWidth: 2, stroke: "#fff" }} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function HourlyBars({ data }: { data: { hour: number; sessions: number }[] }) {
  if (data.every((d) => d.sessions === 0)) return <p className="py-10 text-center text-sm text-ink-soft">No visits in this period.</p>;
  const label = (h: number) => `${h % 12 === 0 ? 12 : h % 12}${h < 12 ? "am" : "pm"}`;
  return (
    <ResponsiveContainer width="100%" height={180}>
      <BarChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: 0 }}>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey="hour" tickFormatter={label} stroke={GRID} tick={{ fill: AXIS, fontSize: 11 }} tickLine={false} interval={3} />
        <YAxis stroke={GRID} tick={{ fill: AXIS, fontSize: 12 }} tickLine={false} axisLine={false} width={28} allowDecimals={false} />
        <Tooltip labelFormatter={(h) => `${label(Number(h))} India time`} formatter={(v) => [v, "Visits"]} contentStyle={TOOLTIP} cursor={{ fill: "#f5f5f4" }} />
        <Bar dataKey="sessions" fill={BLUE} radius={[4, 4, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

/** Share of a whole for up to three parts (more fold into "Other"). */
export function Donut({ data }: { data: { name: string; value: number }[] }) {
  const total = data.reduce((s, d) => s + d.value, 0);
  if (!total) return <p className="py-10 text-center text-sm text-ink-soft">No data yet.</p>;
  const top = data.slice(0, 2);
  const rest = data.slice(2).reduce((s, d) => s + d.value, 0);
  const parts = rest ? [...top, { name: data.length === 3 ? data[2].name : "Other", value: rest }] : top;
  return (
    <div className="flex items-center gap-5">
      <div className="h-32 w-32 shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={parts} dataKey="value" nameKey="name" innerRadius="62%" outerRadius="100%" paddingAngle={2} stroke="#fff" strokeWidth={2} isAnimationActive={false}>
              {parts.map((_, i) => <Cell key={i} fill={SERIES[i]} />)}
            </Pie>
            <Tooltip formatter={(v, n) => [`${v} (${Math.round((Number(v) / total) * 100)}%)`, n]} contentStyle={TOOLTIP} />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <ul className="space-y-2 text-sm">
        {parts.map((p, i) => (
          <li key={p.name} className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: SERIES[i] }} />
            <span className="capitalize">{p.name}</span>
            <span className="text-ink-soft">{Math.round((p.value / total) * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
