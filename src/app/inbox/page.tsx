'use client';

import React, { useEffect, useLayoutEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowUpRight, MessageSquare, Search } from 'lucide-react';
import AppHeader from '@/components/layout/AppHeader';
import {
  clearSessionCache,
  readSessionCache,
  SESSION_THREADS_CACHE_KEY,
  SESSION_USER_CACHE_KEY,
  writeSessionCache,
} from '@/hooks/useSession';
import type { ThreadSummary, UserProfile } from '@/types/parcel';

export default function InboxPage() {
  const router = useRouter();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [threads, setThreads] = useState<ThreadSummary[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useLayoutEffect(() => {
    const cachedUser = readSessionCache<UserProfile>(SESSION_USER_CACHE_KEY);
    if (cachedUser) setUser(cachedUser);
    const cachedThreads = readSessionCache<ThreadSummary[]>(SESSION_THREADS_CACHE_KEY);
    if (cachedThreads) {
      setThreads(cachedThreads);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [userRes, res] = await Promise.all([
          fetch('/api/auth/me', { cache: 'no-store' }),
          fetch('/api/threads', { cache: 'no-store' }),
        ]);
        const userData = await userRes.json().catch(() => ({}));
        if (cancelled) return;

        if (userRes.status === 401 || userRes.status === 403) {
          clearSessionCache();
          router.replace('/login');
          return;
        }

        if (userRes.ok && userData?.authenticated && userData?.user) {
          setUser(userData.user as UserProfile);
          writeSessionCache(SESSION_USER_CACHE_KEY, userData.user);
        }

        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Failed to load inquiries.');
        if (!cancelled) {
          const nextThreads = (data.threads || []) as ThreadSummary[];
          setThreads(nextThreads);
          writeSessionCache(SESSION_THREADS_CACHE_KEY, nextThreads);
        }
      } catch (err: any) {
        if (!cancelled) setError(err?.message || 'Failed to load inquiries.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [router]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return threads;
    return threads.filter(
      (t) =>
        t.listing.title.toLowerCase().includes(q) ||
        t.listing.locationName.toLowerCase().includes(q) ||
        t.buyer.name.toLowerCase().includes(q) ||
        t.owner.name.toLowerCase().includes(q)
    );
  }, [threads, query]);

  return (
    <div className="min-h-screen flex flex-col bg-[#f4efe4] dark:bg-[#08130e] text-[#0e2418] dark:text-[#f5f0e6] font-sans relative overflow-x-clip transition-colors duration-200">
      <div className="relative z-10 flex flex-col flex-1">
        <AppHeader user={user} backHref="/dashboard" backLabel="Overview" subtitle="Inbox" />

        <main className="max-w-5xl w-full mx-auto px-5 sm:px-8 py-10 sm:py-14 flex-1 space-y-8">
          {/* Header band */}
          <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 border-b border-[#0e2418]/20 dark:border-[#f5f0e6]/15 pb-7">
            <div className="space-y-2">
              <p className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-[#a83228] dark:text-[#e6b35a]">
                Inquiry Ledger
              </p>
              <h1 className="text-3xl sm:text-4xl font-extrabold tracking-[-0.03em] text-[#0e2418] dark:text-[#f5f0e6]">
                Parcel threads
              </h1>
              <p className="text-sm text-[#0e2418]/75 dark:text-[#d5cec0]">
                One append-only negotiation record per buyer and verified parcel.
              </p>
            </div>

            <div className="flex flex-col sm:items-end gap-2.5 shrink-0 w-full sm:w-auto">
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-[#0e2418]/50 dark:text-[#b8b09f] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search parcel or person…"
                  className="w-full pl-9 pr-3 py-2 rounded-sm border border-[#0e2418]/25 dark:border-[#f5f0e6]/20 bg-[#faf7f0] dark:bg-[#0d1d16] text-xs text-[#0e2418] dark:text-[#f5f0e6] placeholder:text-[#0e2418]/45 dark:placeholder:text-[#b8b09f] focus:border-[#a83228] dark:focus:border-[#e6b35a] focus:outline-none"
                />
              </div>
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#0e2418]/60 dark:text-[#b8b09f]">
                {filtered.length} thread{filtered.length === 1 ? '' : 's'}
              </span>
            </div>
          </section>

          {error && (
            <p className="border-l-2 border-[#a83228] dark:border-red-400 pl-4 py-2.5 text-xs font-semibold text-[#a83228] dark:text-red-200 bg-[#a83228]/10">
              {error}
            </p>
          )}

          {loading ? (
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#0e2418]/60 dark:text-[#b8b09f] py-10">
              Loading inquiries…
            </p>
          ) : filtered.length === 0 ? (
            <div className="border border-[#0e2418]/20 dark:border-[#f5f0e6]/15 bg-[#faf7f0] dark:bg-[#0d1d16] rounded-sm p-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#a83228] dark:text-[#e6b35a]">
                  <MessageSquare className="w-4 h-4" />
                  No threads
                </div>
                <p className="text-lg font-bold text-[#0e2418] dark:text-[#f5f0e6]">
                  {query ? 'No inquiries match your search.' : 'No inquiries yet.'}
                </p>
                <p className="text-sm text-[#0e2418]/75 dark:text-[#d5cec0]">
                  Buyers start threads from live verified parcels; owners reply here.
                </p>
              </div>
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1.5 rounded-sm bg-[#0e2418] dark:bg-[#e6b35a] text-[#f4efe4] dark:text-[#08130e] px-5 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.12em] hover:bg-[#193d29] dark:hover:bg-[#f5f0e6] transition-colors shrink-0"
              >
                Browse parcels <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ) : (
            <div className="border border-[#0e2418]/20 dark:border-[#f5f0e6]/15 bg-[#faf7f0] dark:bg-[#0d1d16] rounded-sm divide-y divide-[#0e2418]/15 dark:divide-[#f5f0e6]/15">
              {filtered.map((thread, idx) => {
                const isBuyer = thread.buyer.id === user?.id;
                const otherParty = isBuyer ? thread.owner.name : thread.buyer.name;
                const last = thread.messages[0];
                const preview =
                  last?.body || (last?.attachmentKey ? 'Photo attachment' : 'No messages yet');
                return (
                  <Link
                    key={thread.id}
                    href={`/inbox/${thread.id}`}
                    className="group grid grid-cols-1 sm:grid-cols-12 gap-4 px-5 sm:px-6 py-5 hover:bg-[#f4efe4]/80 dark:hover:bg-[#08130e]/60 transition-colors items-center"
                  >
                    <div className="sm:col-span-8 flex gap-4 min-w-0">
                      <span className="font-mono text-xs font-bold text-[#a83228] dark:text-[#e6b35a] pt-1 shrink-0 tabular-nums">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-[#0e2418]/60 dark:text-[#b8b09f]">
                          <span className="px-1.5 py-0.5 border border-[#0e2418]/20 dark:border-[#f5f0e6]/20 rounded-sm font-bold text-[#0e2418] dark:text-[#f5f0e6]">
                            {isBuyer ? 'Seller' : 'Buyer'}
                          </span>
                          <span>{otherParty}</span>
                          <span>·</span>
                          <span className="truncate">{thread.listing.locationName}</span>
                        </div>
                        <h2 className="text-base sm:text-lg font-bold text-[#0e2418] dark:text-[#f5f0e6] truncate group-hover:text-[#a83228] dark:group-hover:text-[#e6b35a] transition-colors">
                          {thread.listing.title}
                        </h2>
                        <p className="text-xs text-[#0e2418]/75 dark:text-[#d5cec0] truncate">
                          {preview}
                        </p>
                      </div>
                    </div>

                    <div className="sm:col-span-4 flex sm:flex-col sm:items-end justify-between pl-8 sm:pl-0 gap-1">
                      <span className="font-mono text-xs sm:text-sm font-bold text-[#a83228] dark:text-[#e6b35a] tabular-nums">
                        {thread.listing.price != null
                          ? `Rs ${thread.listing.price.toLocaleString()}`
                          : 'On request'}
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.14em] text-[#0e2418]/60 dark:text-[#b8b09f]">
                        {new Date(thread.updatedAt).toLocaleDateString()}
                        <ArrowUpRight className="w-3.5 h-3.5 group-hover:text-[#a83228] dark:group-hover:text-[#e6b35a] transition-colors" />
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
