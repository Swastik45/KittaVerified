import React from 'react';

export interface MetricItem {
  label: string;
  value: string | number;
  unit?: string;
}

export default function DashboardMetrics({ items }: { items: MetricItem[] }) {
  return (
    <section className="grid grid-cols-2 lg:grid-cols-4 gap-4" aria-label="Dashboard metrics">
      {items.map((item) => (
        <div
          key={item.label}
          className="p-5 rounded-xl border border-white/[0.08] bg-[#101412]/80"
        >
          <span className="text-neutral-400 text-xs block mb-1">{item.label}</span>
          <span className="text-2xl font-mono font-semibold text-white">
            {item.value}
            {item.unit && (
              <span className="text-xs text-neutral-400 font-normal ml-1">{item.unit}</span>
            )}
          </span>
        </div>
      ))}
    </section>
  );
}
