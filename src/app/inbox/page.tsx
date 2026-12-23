'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, MessageSquare } from 'lucide-react';

type ThreadSummary = {
  id: string;
  plantation: { id: string; title: string; locationName: string; price: number | null; listingStatus: string };
  buyer: { id: string; name: string };
  owner: { id: string; name: string };
  messages: { body: string | null; attachmentKey: string | null; createdAt: string; senderId: string }[];
  updatedAt: string;
};

export default function InboxPage() {
  const router = useRouter();
  const [threads, setThreads] = useState<ThreadSummary[]>([]);
  const [meId, setMeId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const [userRes, res] = await Promise.all([
          fetch('/api/auth/me'),
          fetch('/api/threads', { cache: 'no-store' }),
        ]);
        const userData = await userRes.json();
        if (!userRes.ok || !userData.authenticated) {
          router.replace('/login');
          return;
        }
        setMeId(userData.user.id);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to load inquiries.');
        setThreads(data.threads || []);
      } catch (err: any) {
        setError(err?.message || 'Failed to load inquiries.');
      } finally {
        setLoading(false);
      }
    })();
  }, [router]);

  return (
    <div className="portal-world-root portal-dashboard-root min-h-screen flex flex-col font-sans">
      <header className="portal-header sticky top-0 z-40">
        <div className="max-w-5xl mx-auto px-4 py-3 sm:px-6 flex items-center justify-between gap-4">
          <Link href="/dashboard" className="btn-download py-2 px-3 text-xs font-bold">
            <ArrowLeft className="w-4 h-4" />
            <span>Dashboard</span>
          </Link>
          <h1 className="text-sm font-bold flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-emerald-400" /> Inbox
          </h1>
          <span className="text-xs opacity-60">{threads.length} threads</span>
        </div>
      </header>

      <main className="max-w-5xl w-full mx-auto px-4 py-6 sm:px-6 flex-1 space-y-3">
        {error && <p className="text-sm text-red-300">{error}</p>}
        {loading ? (
          <p className="text-sm opacity-60">Loading inquiries…</p>
        ) : threads.length === 0 ? (
          <div className="clamphook-card p-8 text-center text-sm opacity-70">
            No inquiries yet. Buyers start threads from live parcel listings; owners receive them here.
          </div>
        ) : (
          threads.map((thread) => {
            const isBuyer = thread.buyer.id === meId;
            const otherParty = isBuyer ? thread.owner.name : thread.buyer.name;
            const last = thread.messages[0];
            const preview = last?.body || (last?.attachmentKey ? 'Photo attachment' : 'No messages yet');
            return (
              <Link key={thread.id} href={`/inbox/${thread.id}`} className="block clamphook-card p-4 hover:border-emerald-400/40 transition">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-bold text-sm truncate">{thread.plantation.title}</div>
                    <div className="text-xs opacity-55 truncate">
                      {isBuyer ? 'Seller' : 'Buyer'}: {otherParty} · {thread.plantation.locationName}
                    </div>
                    <p className="text-sm opacity-75 mt-1 truncate">{preview}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-mono text-emerald-400">
                      {thread.plantation.price != null ? `Rs ${thread.plantation.price.toLocaleString()}` : 'On request'}
                    </div>
                    <div className="text-[11px] opacity-45">{new Date(thread.updatedAt).toLocaleDateString()}</div>
                  </div>
                </div>
              </Link>
            );
          })
        )}
      </main>
    </div>
  );
}
