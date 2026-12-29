"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { isLeakEvent, type DayRecord } from "@/lib/calculations";

/**
 * The one chart in the app, kept dead simple: two bars a day for the last
 * 14 days. Pale bars = milk expected. Lime bars = milk the cows gave.
 * On a P12 day the "got" bar turns red — the shortfall jumps out.
 */
export default function MilkChart({ days }: { days: DayRecord[] }) {
  const data = days.map((d) => ({
    label: d.label,
    paddock: d.paddockId,
    Expected: d.expectedPerCow,
    Got: d.actualPerCow,
    leak: isLeakEvent(d),
  }));

  return (
    <section className="panel" id="milk" aria-label="Milk chart">
      <p className="label-caps">Milk · last 14 days</p>
      <h2>Milk expected vs milk you got</h2>
      <p className="plain">
        Per cow, per day. Pale bar = what the herd should give. Green bar = what it gave. A red
        bar means a big drop that day — every red bar here is a P12 day.
      </p>
      <div style={{ width: "100%", height: 280 }}>
        <ResponsiveContainer>
          <BarChart data={data} margin={{ top: 6, right: 6, bottom: 0, left: -18 }}>
            <CartesianGrid stroke="rgba(211,226,230,0.12)" vertical={false} />
            <XAxis dataKey="label" tick={{ fill: "#8CA094", fontSize: 12 }} tickLine={false} axisLine={false} interval={1} />
            <YAxis
              domain={[0, 2]}
              tick={{ fill: "#8CA094", fontSize: 12 }}
              tickLine={false}
              axisLine={false}
            />
            <Tooltip
              formatter={(value, name) => [`${Number(value ?? 0).toFixed(2)} kg per cow`, name]}
              labelFormatter={(label, payload) =>
                `${String(label)} · grazed ${(payload?.[0]?.payload as { paddock?: string })?.paddock ?? ""}`
              }
              contentStyle={{
                background: "#1B2B24",
                border: "1px solid rgba(211,226,230,0.2)",
                borderRadius: 10,
                color: "#F2F5F2",
              }}
            />
            <Legend wrapperStyle={{ color: "#F2F5F2", fontSize: 14 }} />
            <Bar dataKey="Expected" fill="#5A6E62" radius={[4, 4, 0, 0]} />
            <Bar dataKey="Got" radius={[4, 4, 0, 0]}>
              {data.map((d) => (
                <Cell key={d.label} fill={d.leak ? "#D97B6E" : "#C8F169"} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
