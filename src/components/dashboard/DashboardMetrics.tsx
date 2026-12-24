import React from 'react';

export interface MetricItem {
  label: string;
  value: string | number;
  unit?: string;
}

export default function DashboardMetrics({ items }: { items: MetricItem[] }) {
  return (
    <section
      className="grid grid-cols-2 lg:grid-cols-4 bg-[#060a08]/82 backdrop-blur-md border border-white/[0.14]"
      aria-label="Registry metrics"
    >
      {items.map((item, idx) => (
        <div
          key={item.label}
          className={`py-6 px-5 sm:px-6 ${
            idx === 0 ? '' : 'lg:border-l lg:border-white/[0.12]'
          } ${idx % 2 === 1 ? 'border-l border-white/[0.12]' : ''} ${
            idx >= 2 ? 'border-t border-white/[0.12] lg:border-t-0' : ''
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
