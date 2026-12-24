'use client';

import React, { useEffect, useLayoutEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { MessageSquare } from 'lucide-react';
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
    <div className="min-h-screen flex flex-col bg-[#0c0f0e] text-neutral-200 font-sans">
      <AppHeader user={user} backHref="/dashboard" backLabel="Dashboard" subtitle="Inbox" />

      <main className="max-w-5xl w-full mx-auto px-4 sm:px-6 py-8 flex-1 space-y-5">
        <div className="flex items-end justify-between gap-4 border-b border-white/[0.08] pb-3">
          <div>
            <h1 className="text-2xl font-medium text-white tracking-tight flex items-center gap-2">
              <MessageSquare className="w-5 h-5 text-emerald-400" />
              Inquiries
            </h1>
            <p className="text-xs text-neutral-400 mt-1">
              Parcel-bound conversations between verified owners and buyers
            </p>
          </div>
          <span className="text-xs font-mono text-neutral-500">
            {threads.length} thread{threads.length === 1 ? '' : 's'}
          </span>
        </div>

        {error && (
          <p className="text-xs text-red-300 border border-red-500/20 bg-red-500/10 rounded-lg px-4 py-3">
            {error}
          </p>
        )}

        {loading ? (
          <p className="text-sm text-neutral-500">Loading inquiries…</p>
        ) : threads.length === 0 ? (
          <div className="rounded-xl border border-white/[0.08] bg-[#101412]/80 p-10 text-center text-sm text-neutral-400">
            No inquiries yet. Buyers start threads from live parcel listings; owners receive them here.
          </div>
        ) : (
          <div className="space-y-3">
            {threads.map((thread) => {
              const isBuyer = thread.buyer.id === user?.id;
              const otherParty = isBuyer ? thread.owner.name : thread.buyer.name;
              const last = thread.messages[0];
              const preview =
                last?.body || (last?.attachmentKey ? 'Photo attachment' : 'No messages yet');
              return (
                <Link
                  key={thread.id}
                  href={`/inbox/${thread.id}`}
                  className="block rounded-xl border border-white/[0.08] bg-[#101412]/80 p-4 hover:border-emerald-400/40 transition"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0 space-y-1">
                      <div className="font-semibold text-sm text-white truncate">
                        {thread.listing.title}
                      </div>
                      <div className="text-xs text-neutral-400 truncate">
                        {isBuyer ? 'Seller' : 'Buyer'}: {otherParty} · {thread.listing.locationName}
                      </div>
                      <p className="text-sm text-neutral-300 truncate">{preview}</p>
                    </div>
                    <div className="text-right shrink-0 space-y-1">
                      <div className="text-xs font-mono text-emerald-300">
                        {thread.listing.price != null
                          ? `Rs ${thread.listing.price.toLocaleString()}`
                          : 'On request'}
                      </div>
                      <div className="text-[11px] text-neutral-500">
                        {new Date(thread.updatedAt).toLocaleDateString()}
                      </div>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
