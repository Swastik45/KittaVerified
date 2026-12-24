'use client';

import React, { useEffect, useLayoutEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowUpRight } from 'lucide-react';
import AppHeader from '@/components/layout/AppHeader';
import {
  clearSessionCache,
  readSessionCache,
  SESSION_USER_CACHE_KEY,
  writeSessionCache,
} from '@/hooks/useSession';
import type { ThreadSummary, UserProfile } from '@/types/parcel';

export default function InboxPage() {
  const router = useRouter();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [threads, setThreads] = useState<ThreadSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useLayoutEffect(() => {
    const cachedUser = readSessionCache<UserProfile>(SESSION_USER_CACHE_KEY);
    if (cachedUser) setUser(cachedUser);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        // Fetch session and threads in parallel to avoid a 2x cross-region waterfall
        const [userRes, res] = await Promise.all([
          fetch('/api/auth/me', { cache: 'no-store' }),
          fetch('/api/threads', { cache: 'no-store' }),
        ]);
        const userData = await userRes.json();
        if (cancelled) return;

        if (!userRes.ok || !userData.authenticated) {
          clearSessionCache();
          router.replace('/login');
          return;
        }

        setUser(userData.user as UserProfile);
        writeSessionCache(SESSION_USER_CACHE_KEY, userData.user);

        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to load inquiries.');
        if (!cancelled) setThreads((data.threads || []) as ThreadSummary[]);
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

  return (
    <div className="min-h-screen flex flex-col bg-transparent text-white font-sans relative overflow-x-clip">
      <div className="relative z-10 flex flex-col flex-1">
      <AppHeader user={user} backHref="/dashboard" backLabel="Overview" subtitle="Inbox" />

      <main className="max-w-5xl w-full mx-auto px-5 sm:px-8 py-10 sm:py-14 flex-1 space-y-8">
        <section className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-2.5">
            <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-emerald-300">
              [ INQUIRIES ]
            </p>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">Parcel threads</h1>
            <p className="text-sm text-neutral-400">
              One append-only negotiation record per buyer and parcel.
            </p>
          </div>
          <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-neutral-500">
            {threads.length} thread{threads.length === 1 ? '' : 's'}
          </span>
        </section>

        {error && (
          <p className="border-l-2 border-red-400 pl-4 py-2 text-xs text-red-200 bg-red-500/[0.05]">
            {error}
          </p>
        )}

        {loading ? (
          <p className="font-mono text-xs uppercase tracking-[0.18em] text-neutral-500 py-8">
            Loading inquiries…
          </p>
        ) : threads.length === 0 ? (
          <div className="border-y border-white/[0.12] py-14 space-y-1">
            <p className="text-lg font-bold text-white">No inquiries yet.</p>
            <p className="text-sm text-neutral-400">
              Buyers start threads from live verified parcels; owners reply here.
            </p>
          </div>
        ) : (
          <div className="border-t border-white/[0.12]">
            {threads.map((thread, idx) => {
              const isBuyer = thread.buyer.id === user?.id;
              const otherParty = isBuyer ? thread.owner.name : thread.buyer.name;
              const last = thread.messages[0];
              const preview =
                last?.body || (last?.attachmentKey ? 'Photo attachment' : 'No messages yet');
              return (
                <Link
                  key={thread.id}
                  href={`/inbox/${thread.id}`}
                  className="group grid grid-cols-1 sm:grid-cols-12 gap-4 py-5 border-b border-white/[0.1] hover:bg-white/[0.025] transition-colors items-center"
                >
                  <div className="sm:col-span-8 flex gap-4 min-w-0">
                    <span className="font-mono text-xs text-emerald-300/80 pt-1 shrink-0 tabular-nums">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <div className="min-w-0 space-y-1">
                      <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-neutral-500">
                        {isBuyer ? 'Seller' : 'Buyer'} · {otherParty} · {thread.listing.locationName}
                      </div>
                      <h2 className="text-base font-bold text-white truncate group-hover:text-emerald-300 transition-colors">
                        {thread.listing.title}
                      </h2>
                      <p className="text-xs text-neutral-400 truncate">{preview}</p>
                    </div>
                  </div>
                  <div className="sm:col-span-4 flex sm:flex-col sm:items-end justify-between pl-8 sm:pl-0 gap-1">
                    <span className="font-mono text-xs font-semibold text-emerald-300 tabular-nums">
                      {thread.listing.price != null
                        ? `Rs ${thread.listing.price.toLocaleString()}`
                        : 'On request'}
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.14em] text-neutral-500">
                      {new Date(thread.updatedAt).toLocaleDateString()}
                      <ArrowUpRight className="w-3 h-3 group-hover:text-emerald-300 transition-colors" />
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
