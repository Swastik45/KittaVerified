import React from 'react';

export interface MetricItem {
  label: string;
  value: string | number;
  unit?: string;
}

export default function DashboardMetrics({ items }: { items: MetricItem[] }) {
  return (
    <section
      className="grid grid-cols-2 lg:grid-cols-4 border-y border-white/[0.12]"
      aria-label="Registry metrics"
    >
      {items.map((item, idx) => (
        <div
          key={item.label}
          className={`py-6 px-0 lg:px-6 ${
            idx === 0 ? 'lg:pl-0' : 'lg:border-l lg:border-white/[0.1]'
          } ${idx % 2 === 1 ? 'pl-5 border-l border-white/[0.1]' : 'pr-5'} ${
            idx >= 2 ? 'border-t border-white/[0.1] lg:border-t-0' : ''
          }`}
        >
          <div className="flex items-center gap-2 mb-3">
            <span className="font-mono text-[10px] text-emerald-300/90 tracking-[0.2em]">
              0{idx + 1}
            </span>
            <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-neutral-400">
              {item.label}
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl sm:text-4xl font-extrabold font-mono text-white tracking-tight tabular-nums">
              {item.value}
            </span>
            {item.unit && (
              <span className="font-mono text-xs uppercase tracking-widest text-neutral-500">
                {item.unit}
              </span>
            )}
          </div>
        </div>
      ))}
    </section>
  );
}
