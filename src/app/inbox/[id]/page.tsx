'use client';

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { ImagePlus, Send } from 'lucide-react';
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

  return (
    <div className="min-h-screen flex flex-col bg-[#0c0f0e] text-neutral-200 font-sans">
      <AppHeader
        user={user}
        backHref="/inbox"
        backLabel="Inbox"
        subtitle={thread?.listing.title || 'Parcel inquiry'}
      />

      <main className="max-w-4xl w-full mx-auto px-4 sm:px-6 py-6 flex-1 flex flex-col gap-4">
        <div className="border-b border-white/[0.08] pb-3 flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h1 className="text-lg font-semibold text-white">
              {thread?.listing.title || 'Parcel inquiry'}
            </h1>
            <p className="text-xs text-neutral-400">
              {otherParty ? `with ${otherParty}` : ''}{' '}
              {thread?.listing.price != null
                ? `· Rs ${thread.listing.price.toLocaleString()} NPR`
                : thread
                  ? '· Price on request'
                  : ''}
            </p>
          </div>
          <span className="text-[11px] text-neutral-500">Append-only parcel record</span>
        </div>

        {error && (
          <p className="text-xs text-red-300 border border-red-500/20 bg-red-500/10 rounded-lg px-4 py-3">
            {error}
          </p>
        )}

        <div className="space-y-3 flex-1">
          {thread?.messages.map((message) => {
            const mine = message.senderId === user?.id;
            return (
              <div key={message.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[80%] rounded-xl px-4 py-3 text-sm border ${
                    mine
                      ? 'bg-emerald-500/15 border-emerald-400/30 text-neutral-100'
                      : 'bg-[#101412] border-white/[0.08] text-neutral-200'
                  }`}
                >
                  <div className="text-[11px] text-neutral-400 mb-1">
                    {message.sender.name} · {new Date(message.createdAt).toLocaleString()}
                  </div>
                  {message.body && (
                    <p className="leading-relaxed whitespace-pre-wrap">{message.body}</p>
                  )}
                  {message.attachmentUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={message.attachmentUrl}
                      alt="Parcel photo"
                      className="mt-2 rounded-lg max-h-72 object-cover border border-white/[0.08]"
                    />
                  )}
                </div>
              </div>
            );
          })}
          <div ref={bottomRef} />
        </div>

        <form
          onSubmit={handleSend}
          className="rounded-xl border border-white/[0.08] bg-[#101412] p-3 flex items-end gap-2 sticky bottom-3"
        >
          <label
            className="shrink-0 inline-flex items-center justify-center w-10 h-10 rounded-lg border border-white/[0.1] bg-white/[0.03] hover:border-emerald-400/50 text-neutral-300 cursor-pointer transition"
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
                  ? `Photo attached: ${pendingPhoto.name} — add a message or send photo only`
                  : 'Write a message about this parcel…'
              }
              className="w-full rounded-lg bg-[#0c0f0e] border border-white/[0.08] px-3 py-2 text-sm text-white placeholder-neutral-500 focus:border-white/25 focus:outline-none resize-none"
            />
            {pendingPhoto && (
              <button
                type="button"
                onClick={() => setPendingPhoto(null)}
                className="text-[11px] text-red-300 mt-1"
              >
                Remove photo: {pendingPhoto.name}
              </button>
            )}
          </div>
          <button
            type="submit"
            disabled={sending || (!text.trim() && !pendingPhoto)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-white text-black text-xs font-semibold hover:bg-neutral-200 transition shrink-0 disabled:opacity-40"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{sending ? 'Sending…' : 'Send'}</span>
          </button>
        </form>
      </main>
    </div>
  );
}
