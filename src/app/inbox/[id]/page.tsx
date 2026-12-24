'use client';

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { ImagePlus, ArrowUpRight } from 'lucide-react';
import AppHeader from '@/components/layout/AppHeader';
import {
  clearSessionCache,
  readSessionCache,
  SESSION_USER_CACHE_KEY,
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
  }, []);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/threads/${params.id}`, { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load thread.');
      setThread(data.thread as ThreadDetail);
    } catch (err: any) {
      setError(err?.message || 'Failed to load thread.');
    }
  }, [params.id]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      // Fetch session and thread in parallel to avoid a 2x cross-region waterfall
      const [userRes] = await Promise.all([
        fetch('/api/auth/me', { cache: 'no-store' }),
        load(),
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
    <div className="min-h-screen flex flex-col bg-transparent text-white font-sans relative overflow-x-clip">
      <div className="relative z-10 flex flex-col flex-1">
      <AppHeader
        user={user}
        backHref="/inbox"
        backLabel="Inbox"
        subtitle={thread?.listing.title || 'Thread'}
      />

      <main className="max-w-4xl w-full mx-auto px-5 sm:px-8 py-8 flex-1 flex flex-col gap-6">
        <div className="border-b border-white/[0.12] pb-5 flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1.5">
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-emerald-300">
              [ PARCEL RECORD ]
            </p>
            <h1 className="text-2xl font-extrabold tracking-tight text-white">
              {thread?.listing.title || 'Parcel inquiry'}
            </h1>
            <p className="text-xs text-neutral-300">
              {otherParty ? (
                <>
                  <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-emerald-300 mr-1.5">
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
          <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-neutral-500">
            Append-only log
          </span>
        </div>

        {error && (
          <p className="border-l-2 border-red-400 pl-4 py-2 text-xs text-red-200 bg-red-500/[0.05]">
            {error}
          </p>
        )}

        <div className="space-y-4 flex-1">
          {thread?.messages.map((message) => {
            const mine = message.senderId === user?.id;
            const senderRole = thread.buyerId === message.senderId ? 'Buyer' : 'Owner';
            return (
              <div
                key={message.id}
                className={`border-l-2 pl-4 py-2.5 backdrop-blur-sm ${
                  mine
                    ? 'border-emerald-400 bg-[#060a08]/72'
                    : 'border-white/[0.25] bg-[#060a08]/64'
                }`}
              >
                <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-neutral-400 mb-1.5 flex flex-wrap items-center justify-between gap-2">
                  <span>
                    <span className={mine ? 'text-emerald-300' : 'text-neutral-200'}>
                      {message.sender.name}
                    </span>{' '}
                    <span className="text-neutral-500">[{senderRole}]</span> ·{' '}
                    {new Date(message.createdAt).toLocaleString()}
                  </span>
                  <span className="text-[9px] text-emerald-300/75">Recorded</span>
                </div>
                {message.body && (
                  <p className="text-sm text-neutral-100 leading-relaxed whitespace-pre-wrap">
                    {message.body}
                  </p>
                )}
                {message.attachmentUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={message.attachmentUrl}
                    alt="Parcel photo"
                    className="mt-3 max-h-72 object-cover border border-white/[0.12]"
                  />
                )}
              </div>
            );
          })}
          <div ref={bottomRef} />
        </div>

        <form
          onSubmit={handleSend}
          className="border-t border-white/[0.16] bg-[#080b0a]/95 backdrop-blur pt-4 pb-3 flex items-end gap-3 sticky bottom-0"
        >
          <label
            className="shrink-0 inline-flex items-center justify-center w-10 h-10 border border-white/[0.15] hover:border-emerald-400 text-neutral-300 hover:text-emerald-300 cursor-pointer transition-colors"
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
              className="w-full bg-transparent border-b border-white/[0.2] py-2 text-sm text-white placeholder-neutral-500 focus:border-emerald-400 focus:outline-none resize-none"
            />
            {pendingPhoto && (
              <button
                type="button"
                onClick={() => setPendingPhoto(null)}
                className="font-mono text-[10px] uppercase tracking-wider text-red-300 mt-1"
              >
                Remove {pendingPhoto.name}
              </button>
            )}
          </div>
          <button
            type="submit"
            disabled={sending || (!text.trim() && !pendingPhoto)}
            className="inline-flex items-center gap-1.5 bg-emerald-400 text-black font-bold px-5 py-2.5 text-xs uppercase tracking-[0.12em] hover:bg-emerald-300 transition-colors shrink-0 disabled:opacity-35"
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
