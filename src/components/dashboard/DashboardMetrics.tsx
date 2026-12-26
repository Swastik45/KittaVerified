import React from 'react';

export interface MetricItem {
  label: string;
  value: string | number;
  unit?: string;
}

export default function DashboardMetrics({ items }: { items: MetricItem[] }) {
  return (
    <section
      className="grid grid-cols-2 lg:grid-cols-4 bg-[#faf7f0] dark:bg-[#0d1d16] border border-[#0e2418]/20 dark:border-[#f5f0e6]/15 rounded-sm transition-colors duration-200"
      aria-label="Registry metrics"
    >
      {items.map((item, idx) => (
        <div
          key={item.label}
          className={`py-4 px-4 sm:py-6 sm:px-6 ${
            idx === 0 ? '' : 'lg:border-l lg:border-[#0e2418]/15 dark:lg:border-[#f5f0e6]/15'
          } ${idx % 2 === 1 ? 'border-l border-[#0e2418]/15 dark:border-[#f5f0e6]/15' : ''} ${
            idx >= 2 ? 'border-t border-[#0e2418]/15 dark:border-[#f5f0e6]/15 lg:border-t-0' : ''
          }`}
        >
          <div className="flex items-center gap-1.5 sm:gap-2 mb-2 sm:mb-3 min-w-0">
            <span className="font-mono text-[10px] font-bold text-[#a83228] dark:text-[#e6b35a] tracking-[0.14em] sm:tracking-[0.2em] shrink-0">
              0{idx + 1}
            </span>
            <span className="font-mono text-[9px] sm:text-[10px] uppercase tracking-[0.1em] sm:tracking-[0.16em] text-[#0e2418]/65 dark:text-[#b8b09f] truncate">
              {item.label}
            </span>
          </div>
          <div className="flex items-baseline gap-1.5 sm:gap-2">
            <span className="text-2xl sm:text-4xl font-extrabold font-mono text-[#0e2418] dark:text-[#f5f0e6] tracking-tight tabular-nums">
              {item.value}
            </span>
            {item.unit && (
              <span className="font-mono text-[10px] sm:text-xs uppercase tracking-widest text-[#0e2418]/55 dark:text-[#b8b09f]">
                {item.unit}
              </span>
            )}
          </div>
        </div>
      ))}
    </section>
  );
}
