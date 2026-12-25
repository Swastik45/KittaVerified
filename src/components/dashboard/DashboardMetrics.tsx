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
          className={`py-4 px-4 sm:py-6 sm:px-6 ${
            idx === 0 ? '' : 'lg:border-l lg:border-white/[0.12]'
          } ${idx % 2 === 1 ? 'border-l border-white/[0.12]' : ''} ${
            idx >= 2 ? 'border-t border-white/[0.12] lg:border-t-0' : ''
          }`}
        >
          <div className="flex items-center gap-1.5 sm:gap-2 mb-2 sm:mb-3 min-w-0">
            <span className="font-mono text-[10px] text-emerald-300/90 tracking-[0.14em] sm:tracking-[0.2em] shrink-0">
              0{idx + 1}
            </span>
            <span className="font-mono text-[9px] sm:text-[10px] uppercase tracking-[0.1em] sm:tracking-[0.18em] text-neutral-400 truncate">
              {item.label}
            </span>
          </div>
          <div className="flex items-baseline gap-1.5 sm:gap-2">
            <span className="text-2xl sm:text-4xl font-extrabold font-mono text-white tracking-tight tabular-nums">
              {item.value}
            </span>
            {item.unit && (
              <span className="font-mono text-[10px] sm:text-xs uppercase tracking-widest text-neutral-500">
                {item.unit}
              </span>
            )}
          </div>
        </div>
      ))}
    </section>
  );
}
