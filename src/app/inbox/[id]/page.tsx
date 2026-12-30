'use client';

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { ArrowUpRight, ImagePlus } from 'lucide-react';
import AppHeader from '@/components/layout/AppHeader';
import {
  clearSessionCache,
  readSessionCache,
  SESSION_USER_CACHE_KEY,
  threadDetailCacheKey,
  writeSessionCache,
} from '@/hooks/useSession';
import type { ThreadDetail, UserProfile } from '@/types/parcel';

export default function ThreadPage() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [thread, setThread] = useState<ThreadDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [pendingPhoto, setPendingPhoto] = useState<File | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const cachedUser = readSessionCache<UserProfile>(SESSION_USER_CACHE_KEY);
    if (cachedUser) setUser(cachedUser);
    const cachedThread = readSessionCache<ThreadDetail>(threadDetailCacheKey(params.id));
    if (cachedThread) setThread(cachedThread);
  }, [params.id]);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/threads/${params.id}`, { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load thread.');
      const nextThread = data.thread as ThreadDetail;
      setThread(nextThread);
      writeSessionCache(threadDetailCacheKey(params.id), nextThread);
    } catch (err: any) {
      setError(err?.message || 'Failed to load thread.');
    }
  }, [params.id]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [userRes] = await Promise.all([
        fetch('/api/auth/me', { cache: 'no-store' }),
        load(),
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
    })();
    return () => {
      cancelled = true;
    };
  }, [router, load]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [thread?.messages.length]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sending) return;
    setSending(true);
    setError(null);
    try {
      let attachmentKey: string | null = null;
      if (pendingPhoto) {
        const form = new FormData();
        form.append('file', pendingPhoto);
        const upRes = await fetch('/api/uploads/listing-photo', { method: 'POST', body: form });
        const upData = await upRes.json();
        if (!upRes.ok) throw new Error(upData.error || 'Photo upload failed.');
        attachmentKey = upData.fileKey;
      }
      const res = await fetch(`/api/threads/${params.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: text, attachmentKey }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to send.');
      setText('');
      setPendingPhoto(null);
      await load();
    } catch (err: any) {
      setError(err?.message || 'Failed to send.');
    } finally {
      setSending(false);
    }
  };

  const otherParty =
    thread && user ? (thread.buyerId === user.id ? thread.owner.name : thread.buyer.name) : '';
  const otherPartyRole =
    thread && user ? (thread.buyerId === user.id ? 'Owner' : 'Buyer') : '';

  return (
    <div className="min-h-screen flex flex-col bg-[#f4efe4] dark:bg-[#08130e] text-[#0e2418] dark:text-[#f5f0e6] font-sans relative overflow-x-clip transition-colors duration-200">
      <div className="relative z-10 flex flex-col flex-1">
        <AppHeader
          user={user}
          backHref="/inbox"
          backLabel="Inbox"
          subtitle={thread?.listing.title || 'Thread'}
        />

        <main className="max-w-4xl w-full mx-auto px-5 sm:px-8 py-8 flex-1 flex flex-col gap-6">
          {/* Parcel Thread Header */}
          <div className="border-b border-[#0e2418]/20 dark:border-[#f5f0e6]/15 pb-5 flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-1.5">
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#a83228] dark:text-[#e6b35a]">
                Parcel Inquiry Record
              </p>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0e2418] dark:text-[#f5f0e6]">
                {thread?.listing.title || 'Parcel inquiry'}
              </h1>
              <p className="text-xs text-[#0e2418]/75 dark:text-[#d5cec0]">
                {otherParty ? (
                  <>
                    <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#a83228] dark:text-[#e6b35a] mr-1.5">
                      [{otherPartyRole}]
                    </span>
                    {otherParty}
                  </>
                ) : (
                  ''
                )}{' '}
                {thread?.listing.price != null
                  ? `· Rs ${thread.listing.price.toLocaleString()} NPR`
                  : thread
                    ? '· Price on request'
                    : ''}
              </p>
            </div>
            <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#0e2418]/60 dark:text-[#b8b09f]">
              Append-only log
            </span>
          </div>

          {error && (
            <p className="border-l-2 border-[#a83228] dark:border-red-400 pl-4 py-2 text-xs font-semibold text-[#a83228] dark:text-red-200 bg-[#a83228]/10">
              {error}
            </p>
          )}

          {/* Messages */}
          <div className="space-y-3.5 flex-1">
            {thread?.messages.map((message) => {
              const mine = message.senderId === user?.id;
              const senderRole = thread.buyerId === message.senderId ? 'Buyer' : 'Owner';
              return (
                <div
                  key={message.id}
                  className={`rounded-sm border p-4 sm:p-5 ${
                    mine
                      ? 'ml-auto max-w-[88%] border-[#a83228]/40 dark:border-[#e6b35a]/45 bg-[#faf7f0] dark:bg-[#0d1d16] border-l-4 border-l-[#a83228] dark:border-l-[#e6b35a]'
                      : 'mr-auto max-w-[88%] border-[#0e2418]/20 dark:border-[#f5f0e6]/15 bg-white dark:bg-[#0b1913]'
                  }`}
                >
                  <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#0e2418]/60 dark:text-[#b8b09f] mb-2 flex flex-wrap items-center justify-between gap-2">
                    <span>
                      <span
                        className={`font-bold ${
                          mine
                            ? 'text-[#a83228] dark:text-[#e6b35a]'
                            : 'text-[#0e2418] dark:text-[#f5f0e6]'
                        }`}
                      >
                        {message.sender.name}
                      </span>{' '}
                      <span>[{senderRole}]</span> ·{' '}
                      {new Date(message.createdAt).toLocaleString()}
                    </span>
                    <span className="text-[9px] font-bold text-[#0e2418]/50 dark:text-[#b8b09f]">
                      Recorded
                    </span>
                  </div>
                  {message.body && (
                    <p className="text-sm text-[#0e2418] dark:text-[#f5f0e6] leading-relaxed whitespace-pre-wrap">
                      {message.body}
                    </p>
                  )}
                  {message.attachmentUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={message.attachmentUrl}
                      alt="Parcel photo"
                      className="mt-3 max-h-72 rounded-sm object-cover border border-[#0e2418]/20 dark:border-[#f5f0e6]/15"
                    />
                  )}
                </div>
              );
            })}
            <div ref={bottomRef} />
          </div>

          {/* Sticky Composer */}
          <form
            onSubmit={handleSend}
            className="border-t border-[#0e2418]/20 dark:border-[#f5f0e6]/15 bg-[#f4efe4]/95 dark:bg-[#08130e]/95 backdrop-blur-sm pt-4 pb-3 flex items-end gap-3 sticky bottom-0"
          >
            <label
              className="shrink-0 inline-flex items-center justify-center w-10 h-10 rounded-sm border border-[#0e2418]/25 dark:border-[#f5f0e6]/25 bg-[#faf7f0] dark:bg-[#0d1d16] hover:border-[#a83228] dark:hover:border-[#e6b35a] text-[#0e2418] dark:text-[#f5f0e6] cursor-pointer transition-colors"
              title="Attach parcel photo"
            >
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => setPendingPhoto(e.target.files?.[0] || null)}
              />
              <ImagePlus className="w-4 h-4" />
            </label>
            <div className="flex-1 min-w-0">
              <textarea
                rows={2}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={
                  pendingPhoto
                    ? `Photo attached: ${pendingPhoto.name} — add note or send photo`
                    : 'Write a message about this parcel…'
                }
                className="w-full rounded-sm border border-[#0e2418]/25 dark:border-[#f5f0e6]/20 bg-white dark:bg-[#0d1d16] px-3 py-2 text-sm text-[#0e2418] dark:text-[#f5f0e6] placeholder:text-[#0e2418]/45 dark:placeholder:text-[#b8b09f] focus:border-[#a83228] dark:focus:border-[#e6b35a] focus:outline-none resize-none"
              />
              {pendingPhoto && (
                <button
                  type="button"
                  onClick={() => setPendingPhoto(null)}
                  className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#a83228] dark:text-red-300 mt-1"
                >
                  Remove {pendingPhoto.name}
                </button>
              )}
            </div>
            <button
              type="submit"
              disabled={sending || (!text.trim() && !pendingPhoto)}
              className="inline-flex items-center gap-1.5 rounded-sm bg-[#0e2418] dark:bg-[#e6b35a] text-[#f4efe4] dark:text-[#08130e] font-bold px-5 py-2.5 text-xs uppercase tracking-[0.12em] hover:bg-[#193d29] dark:hover:bg-[#f5f0e6] transition-colors shrink-0 disabled:opacity-40"
            >
              <span>{sending ? 'Sending…' : 'Send'}</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </form>
        </main>
      </div>
    </div>
  );
}
