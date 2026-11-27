"use client";

import { Bar, BarChart, ResponsiveContainer, XAxis, YAxis } from "recharts";

export function AgingChart({
  rows,
}: {
  rows: { label: string; relative: number; amount: string }[];
}) {
  return (
    <figure className="mt-6">
      <figcaption className="mb-2 font-semibold">Balance by age</figcaption>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center">
        <div aria-hidden="true" className="min-w-0">
          <ResponsiveContainer width="100%" height={160}>
            <BarChart
              data={rows}
              layout="vertical"
              margin={{ top: 0, bottom: 0, left: 0, right: 12 }}
              accessibilityLayer={false}
            >
              <XAxis type="number" hide domain={[0, 10000]} />
              <YAxis
                type="category"
                dataKey="label"
                width={104}
                interval={0}
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 12, fill: "#334155" }}
              />
              <Bar
                dataKey="relative"
                fill="#19634e"
                radius={[0, 3, 3, 0]}
                barSize={14}
                isAnimationActive={false}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <ul className="text-right text-sm tabular-nums">
          {rows.map((row) => (
            <li className="flex h-8 items-center justify-end" key={row.label}>
              <span className="sr-only">{row.label} </span>
              {row.amount}
            </li>
          ))}
        </ul>
      </div>
    </figure>
  );
}
