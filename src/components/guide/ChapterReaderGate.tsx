'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, BookOpen, CheckCircle2 } from 'lucide-react';

interface ChapterReaderGateProps {
  slug: string;
  chapterNumber: number; // 1..6
  accent: string;
  nextSceneLabel: string;
  nextHref: string;
}

const STORAGE_KEY = 'kitta:completed-chapters';

function readCompleted(): string[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

function persistCompletion(slug: string) {
  try {
    const existing = readCompleted();
    if (!existing.includes(slug)) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify([...existing, slug]));
    }
  } catch {
    // Ignore storage access restrictions
  }
}

export default function ChapterReaderGate({
  slug,
  chapterNumber,
  nextSceneLabel,
  nextHref,
}: ChapterReaderGateProps) {
  const [readPct, setReadPct] = useState(0);
  const [completed, setCompleted] = useState(false);

  useEffect(() => {
    if (readCompleted().includes(slug)) {
      setCompleted(true);
      setReadPct(100);
    }

    const checkScroll = () => {
      const vh = window.innerHeight || 1;
      const max = Math.max(document.documentElement.scrollHeight - vh, 0);
      if (max <= 40) {
        setReadPct(100);
        setCompleted(true);
        persistCompletion(slug);
        return;
      }
      const pct = Math.min(100, Math.round((window.scrollY / max) * 100));
      setReadPct((prev) => (pct > prev ? pct : prev));
      if (pct >= 85) {
        setCompleted(true);
        persistCompletion(slug);
      }
    };

    checkScroll();
    window.addEventListener('scroll', checkScroll, { passive: true });
    window.addEventListener('resize', checkScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', checkScroll);
      window.removeEventListener('resize', checkScroll);
    };
  }, [slug]);

  return (
    <div className="mt-10 rounded-sm border border-[#0e2418]/25 dark:border-[#f5f0e6]/20 bg-[#faf7f0] dark:bg-[#0d1d16] p-5 sm:p-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 font-mono text-[11px] font-bold tracking-[0.18em] uppercase text-[#a83228] dark:text-[#e6b35a]">
            {completed ? <CheckCircle2 size={14} /> : <BookOpen size={13} />}
            <span>
              {completed ? `Chapter 0${chapterNumber} read` : `Reading progress (${readPct}%)`}
            </span>
          </div>
          <div className="mt-2.5 h-1.5 w-full max-w-sm rounded-sm bg-[#0e2418]/15 dark:bg-[#f5f0e6]/15 overflow-hidden">
            <div
              className="h-full bg-[#a83228] dark:bg-[#e6b35a] transition-all duration-150"
              style={{ width: `${completed ? 100 : Math.max(4, readPct)}%` }}
            />
          </div>
        </div>

        <Link
          href={nextHref}
          className="inline-flex items-center justify-center gap-2 rounded-sm bg-[#0e2418] dark:bg-[#f5f0e6] px-5 py-2.5 font-mono text-xs font-bold uppercase tracking-wider text-[#f4efe4] dark:text-[#08130e] hover:bg-[#193d29] dark:hover:bg-[#e6b35a] transition-colors whitespace-nowrap"
        >
          {nextSceneLabel}
          <ArrowRight size={14} />
        </Link>
      </div>
    </div>
  );
}
