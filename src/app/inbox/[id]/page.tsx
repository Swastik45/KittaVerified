'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, ImagePlus, Send } from 'lucide-react';

type ThreadMessage = {
  id: string;
  senderId: string;
  body: string | null;
  attachmentKey: string | null;
  attachmentUrl: string | null;
  createdAt: string;
  sender: { id: string; name: string };
};

type ThreadDetail = {
  id: string;
  buyerId: string;
  ownerId: string;
  plantation: { id: string; title: string; locationName: string; price: number | null; listingStatus: string };
  buyer: { id: string; name: string };
  owner: { id: string; name: string };
  messages: ThreadMessage[];
};

export default function ThreadPage() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const [thread, setThread] = useState<ThreadDetail | null>(null);
  const [meId, setMeId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [pendingPhoto, setPendingPhoto] = useState<File | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/threads/${params.id}`, { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load thread.');
      setThread(data.thread);
    } catch (err: any) {
      setError(err?.message || 'Failed to load thread.');
    }
  }, [params.id]);

  useEffect(() => {
    (async () => {
      const [userRes] = await Promise.all([fetch('/api/auth/me'), load()]);
      const userData = await userRes.json();
      if (!userRes.ok || !userData.authenticated) {
        router.replace('/login');
        return;
      }
      setMeId(userData.user.id);
    })();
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

  const otherParty = thread && meId ? (thread.buyerId === meId ? thread.owner.name : thread.buyer.name) : '';

  return (
    <div className="portal-world-root portal-dashboard-root min-h-screen flex flex-col font-sans">
      <header className="portal-header sticky top-0 z-40">
        <div className="max-w-4xl mx-auto px-4 py-3 sm:px-6 flex items-center gap-4">
          <Link href="/inbox" className="btn-download py-2 px-3 text-xs font-bold shrink-0">
            <ArrowLeft className="w-4 h-4" />
            <span>Inbox</span>
          </Link>
          <div className="min-w-0">
            <div className="font-bold text-sm truncate">{thread?.plantation.title || 'Parcel inquiry'}</div>
            <div className="text-xs opacity-55 truncate">
              with {otherParty} · {thread?.plantation.price != null ? `Rs ${thread.plantation.price.toLocaleString()} NPR` : 'Price on request'}
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-4xl w-full mx-auto px-4 py-6 sm:px-6 flex-1 flex flex-col gap-4">
        <p className="text-[11px] opacity-45">
          Messages and photos here are stored as the deal record for this parcel. Do not edit or delete — corrections are new messages.
        </p>
        {error && <p className="text-sm text-red-300">{error}</p>}

        <div className="space-y-3 flex-1">
          {thread?.messages.map((message) => {
            const mine = message.senderId === meId;
            return (
              <div key={message.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm ${mine ? 'bg-emerald-500/20 border border-emerald-400/30' : 'bg-white/[0.05] border border-white/10'}`}>
                  <div className="text-[11px] opacity-55 mb-1">
                    {message.sender.name} · {new Date(message.createdAt).toLocaleString()}
                  </div>
                  {message.body && <p className="leading-relaxed whitespace-pre-wrap">{message.body}</p>}
                  {message.attachmentUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={message.attachmentUrl} alt="Parcel photo" className="mt-2 rounded-lg max-h-72 object-cover" />
                  )}
                </div>
              </div>
            );
          })}
          <div ref={bottomRef} />
        </div>

        <form onSubmit={handleSend} className="clamphook-card p-3 flex items-end gap-2 sticky bottom-3">
          <label className="shrink-0 inline-flex items-center justify-center w-11 h-11 rounded-lg border border-white/15 cursor-pointer hover:border-emerald-400/50" title="Attach parcel photo">
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => setPendingPhoto(e.target.files?.[0] || null)}
            />
            <ImagePlus className="w-5 h-5" />
          </label>
          <div className="flex-1 min-w-0">
            <textarea
              rows={2}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={pendingPhoto ? `Photo attached: ${pendingPhoto.name} — add a message or send photo only` : 'Write a message about this parcel…'}
              className="w-full input-field text-sm py-2 resize-none"
            />
            {pendingPhoto && (
              <button type="button" onClick={() => setPendingPhoto(null)} className="text-[11px] text-red-300 mt-1">
                Remove photo: {pendingPhoto.name}
              </button>
            )}
          </div>
          <button type="submit" disabled={sending || (!text.trim() && !pendingPhoto)} className="btn-enroll px-4 py-3 text-xs font-bold shrink-0 disabled:opacity-40 inline-flex items-center gap-1.5">
            <Send className="w-3.5 h-3.5" />
            <span>{sending ? 'Sending…' : 'Send'}</span>
          </button>
        </form>
      </main>
    </div>
  );
}
