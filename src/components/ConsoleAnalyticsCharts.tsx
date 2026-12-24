"use client";

import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const INK = "#0a0a0a";
const SOFT = "#9a9a96";
const GRID = "#e2e2e0";
const AXIS = "#4b4b4b";

function formatDay(day: string) {
  return new Date(`${day}T00:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function TrafficDailyChart({ data }: { data: { day: string; sessions: number; visitors: number; leads: number }[] }) {
  if (!data.length) return <p className="py-10 text-center text-sm text-ink-soft">No visits recorded in this period yet.</p>;
  return (
    <ResponsiveContainer width="100%" height={260}>
      <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey="day" tickFormatter={formatDay} stroke={GRID} tick={{ fill: AXIS, fontSize: 12 }} tickLine={false} minTickGap={24} />
        <YAxis yAxisId="l" stroke={GRID} tick={{ fill: AXIS, fontSize: 12 }} tickLine={false} width={40} allowDecimals={false} />
        <YAxis yAxisId="r" orientation="right" stroke={GRID} tick={{ fill: AXIS, fontSize: 12 }} tickLine={false} width={32} allowDecimals={false} />
        <Tooltip labelFormatter={(l) => formatDay(String(l))} contentStyle={{ borderRadius: 8, border: `1px solid ${GRID}`, fontSize: 13 }} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        <Line yAxisId="l" type="monotone" dataKey="sessions" name="Visits" stroke={INK} strokeWidth={2} dot={false} />
        <Line yAxisId="l" type="monotone" dataKey="visitors" name="Visitors" stroke={SOFT} strokeWidth={2} dot={false} />
        <Line yAxisId="r" type="monotone" dataKey="leads" name="New contacts" stroke={INK} strokeWidth={2} strokeDasharray="5 4" dot={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}

export function HourlyChart({ data }: { data: { hour: number; sessions: number }[] }) {
  if (data.every((d) => d.sessions === 0)) return <p className="py-10 text-center text-sm text-ink-soft">No visits in this period.</p>;
  const label = (h: number) => `${h % 12 === 0 ? 12 : h % 12}${h < 12 ? "am" : "pm"}`;
  return (
    <ResponsiveContainer width="100%" height={200}>
      <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey="hour" tickFormatter={label} stroke={GRID} tick={{ fill: AXIS, fontSize: 11 }} tickLine={false} interval={2} />
        <YAxis stroke={GRID} tick={{ fill: AXIS, fontSize: 12 }} tickLine={false} width={32} allowDecimals={false} />
        <Tooltip labelFormatter={(h) => `${label(Number(h))} India time`} formatter={(v) => [v, "Visits"]} contentStyle={{ borderRadius: 8, border: `1px solid ${GRID}`, fontSize: 13 }} />
        <Bar dataKey="sessions" fill={INK} radius={[3, 3, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function SearchDailyChart({ data }: { data: { date: string; clicks: number; impressions: number }[] }) {
  if (!data.length) return null;
  return (
    <ResponsiveContainer width="100%" height={220}>
      <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey="date" tickFormatter={formatDay} stroke={GRID} tick={{ fill: AXIS, fontSize: 12 }} tickLine={false} minTickGap={24} />
        <YAxis yAxisId="l" stroke={GRID} tick={{ fill: AXIS, fontSize: 12 }} tickLine={false} width={40} allowDecimals={false} />
        <YAxis yAxisId="r" orientation="right" stroke={GRID} tick={{ fill: AXIS, fontSize: 12 }} tickLine={false} width={48} allowDecimals={false} />
        <Tooltip labelFormatter={(l) => formatDay(String(l))} contentStyle={{ borderRadius: 8, border: `1px solid ${GRID}`, fontSize: 13 }} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        <Line yAxisId="l" type="monotone" dataKey="clicks" name="Clicks" stroke={INK} strokeWidth={2} dot={false} />
        <Line yAxisId="r" type="monotone" dataKey="impressions" name="Impressions" stroke={SOFT} strokeWidth={2} dot={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}
