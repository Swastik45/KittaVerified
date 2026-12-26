'use client';

import { useState, type FormEvent } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Mail,
  MessageCircle,
  Phone,
  Send,
} from 'lucide-react';
import { CONTACT_TOPICS, type ContactTopic } from '@/lib/contact';

export default function ContactSection() {
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [topic, setTopic] = useState<ContactTopic>(CONTACT_TOPICS[0]);
  const [message, setMessage] = useState('');
  const [website, setWebsite] = useState(''); // Honeypot

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setSubmitting(true);

    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, contact, topic, message, website }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        error?: string;
      };

      if (!res.ok || !data.ok) {
        setError(data.error || 'Could not send message. Please try again.');
        return;
      }

      setSuccessMsg(data.message || 'Message sent successfully.');
      setName('');
      setContact('');
      setMessage('');
      setTopic(CONTACT_TOPICS[0]);
      setWebsite('');
    } catch {
      setError('Network error. Please call +977 9767929476 or email psamarpaudel@gmail.com.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      id="contact"
      className="mx-auto max-w-7xl px-5 sm:px-8 py-16 sm:py-24 border-b border-[#0e2418]/20 dark:border-[#f5f0e6]/15"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
        {/* Left column — Direct contact & one-tap channels */}
        <div className="lg:col-span-5 space-y-6">
          <div className="space-y-3">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-[#a83228] dark:text-[#e6b35a]">
              Section 06 · Contact
            </p>
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-[-0.03em] leading-[1.05] text-[#0e2418] dark:text-[#f5f0e6]">
              Talk directly with the operator.
            </h2>
            <p className="text-sm sm:text-[15px] leading-relaxed text-[#0e2418]/80 dark:text-[#d5cec0]">
              Have a question about document checks, listing a parcel, or removing your data? Send a message here or reach out directly by phone, WhatsApp, or email.
            </p>
          </div>

          <div className="border-t-2 border-[#0e2418] dark:border-[#e6b35a] pt-5 space-y-4">
            <p className="text-lg font-extrabold tracking-tight text-[#0e2418] dark:text-[#f5f0e6]">
              Swastik Paudel
            </p>

            <div className="flex flex-col gap-3">
              <a
                href="tel:+9779767929476"
                className="inline-flex items-center gap-3 text-sm font-mono font-bold text-[#0e2418] dark:text-[#f5f0e6] hover:text-[#a83228] dark:hover:text-[#e6b35a] transition-colors"
              >
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-sm border border-[#0e2418]/25 dark:border-[#f5f0e6]/25">
                  <Phone size={14} />
                </span>
                <span>+977 9767929476</span>
              </a>

              <a
                href="https://wa.me/9779767929476"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-3 text-sm font-mono font-bold text-[#0e2418] dark:text-[#f5f0e6] hover:text-[#a83228] dark:hover:text-[#e6b35a] transition-colors"
              >
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-sm border border-[#0e2418]/25 dark:border-[#f5f0e6]/25">
                  <MessageCircle size={14} />
                </span>
                <span>WhatsApp · +977 9767929476</span>
              </a>

              <a
                href="mailto:psamarpaudel@gmail.com"
                className="inline-flex items-center gap-3 text-sm font-mono text-[#0e2418]/85 dark:text-[#d5cec0] hover:text-[#a83228] dark:hover:text-[#e6b35a] transition-colors break-all"
              >
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-sm border border-[#0e2418]/25 dark:border-[#f5f0e6]/25">
                  <Mail size={14} />
                </span>
                <span>psamarpaudel@gmail.com</span>
              </a>
            </div>
          </div>
        </div>

        {/* Right column — Rate-limited, honeypot-protected contact form */}
        <div className="lg:col-span-7">
          <div className="border border-[#0e2418]/25 dark:border-[#f5f0e6]/20 bg-[#faf7f0] dark:bg-[#0d1d16] rounded-sm p-6 sm:p-8">
            <div className="flex items-center justify-between gap-2 pb-4 border-b border-[#0e2418]/15 dark:border-[#f5f0e6]/15">
              <span className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#a83228] dark:text-[#e6b35a]">
                Send an Inquiry
              </span>
              <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#0e2418]/60 dark:text-[#b8b09f]">
                Rate-limited · Direct email
              </span>
            </div>

            {successMsg ? (
              <div className="py-10 space-y-4">
                <div className="inline-flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-[0.14em] text-[#0e2418] dark:text-[#6ee7b7]">
                  <CheckCircle2 size={16} />
                  Received
                </div>
                <p className="text-base font-bold text-[#0e2418] dark:text-[#f5f0e6]">
                  {successMsg}
                </p>
                <p className="text-sm text-[#0e2418]/75 dark:text-[#d5cec0]">
                  Need an urgent answer? Call or WhatsApp{' '}
                  <a
                    href="tel:+9779767929476"
                    className="font-mono font-bold underline underline-offset-4 text-[#a83228] dark:text-[#e6b35a]"
                  >
                    +977 9767929476
                  </a>
                  .
                </p>
                <button
                  type="button"
                  onClick={() => setSuccessMsg(null)}
                  className="inline-flex items-center gap-1.5 font-mono text-xs font-bold uppercase tracking-[0.12em] text-[#0e2418] dark:text-[#f5f0e6] hover:text-[#a83228] dark:hover:text-[#e6b35a] pt-2"
                >
                  Send another message
                  <ArrowRight size={13} />
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-6 space-y-5" noValidate>
                {/* Hidden honeypot field against bots */}
                <input
                  type="text"
                  name="website"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  tabIndex={-1}
                  autoComplete="off"
                  className="hidden"
                  aria-hidden="true"
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="contact-name"
                      className="block font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#0e2418]/75 dark:text-[#d5cec0]"
                    >
                      Your Name
                    </label>
                    <input
                      id="contact-name"
                      type="text"
                      required
                      maxLength={100}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Full name"
                      className="w-full rounded-sm border border-[#0e2418]/30 dark:border-[#f5f0e6]/25 bg-white dark:bg-[#08130e] px-3.5 py-2.5 text-sm text-[#0e2418] dark:text-[#f5f0e6] placeholder:text-[#0e2418]/40 dark:placeholder:text-[#b8b09f] focus:outline-none focus:border-[#a83228] dark:focus:border-[#e6b35a]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="contact-info"
                      className="block font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#0e2418]/75 dark:text-[#d5cec0]"
                    >
                      Phone or Email
                    </label>
                    <input
                      id="contact-info"
                      type="text"
                      required
                      value={contact}
                      onChange={(e) => setContact(e.target.value)}
                      placeholder="98XXXXXXXX or you@email.com"
                      className="w-full rounded-sm border border-[#0e2418]/30 dark:border-[#f5f0e6]/25 bg-white dark:bg-[#08130e] px-3.5 py-2.5 text-sm text-[#0e2418] dark:text-[#f5f0e6] placeholder:text-[#0e2418]/40 dark:placeholder:text-[#b8b09f] focus:outline-none focus:border-[#a83228] dark:focus:border-[#e6b35a]"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="contact-topic"
                    className="block font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#0e2418]/75 dark:text-[#d5cec0]"
                  >
                    Topic
                  </label>
                  <select
                    id="contact-topic"
                    value={topic}
                    onChange={(e) => setTopic(e.target.value as ContactTopic)}
                    className="w-full rounded-sm border border-[#0e2418]/30 dark:border-[#f5f0e6]/25 bg-white dark:bg-[#08130e] px-3.5 py-2.5 text-sm font-medium text-[#0e2418] dark:text-[#f5f0e6] focus:outline-none focus:border-[#a83228] dark:focus:border-[#e6b35a]"
                  >
                    {CONTACT_TOPICS.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="contact-message"
                      className="block font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#0e2418]/75 dark:text-[#d5cec0]"
                    >
                      Message
                    </label>
                    <span className="font-mono text-[10px] text-[#0e2418]/55 dark:text-[#b8b09f] tabular-nums">
                      {message.length}/2000
                    </span>
                  </div>
                  <textarea
                    id="contact-message"
                    required
                    rows={4}
                    maxLength={2000}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Tell us about your parcel, verification question, or request…"
                    className="w-full rounded-sm border border-[#0e2418]/30 dark:border-[#f5f0e6]/25 bg-white dark:bg-[#08130e] px-3.5 py-2.5 text-sm text-[#0e2418] dark:text-[#f5f0e6] placeholder:text-[#0e2418]/40 dark:placeholder:text-[#b8b09f] focus:outline-none focus:border-[#a83228] dark:focus:border-[#e6b35a] resize-y"
                  />
                </div>

                {error && (
                  <p
                    role="alert"
                    className="rounded-sm border border-[#a83228]/50 bg-[#a83228]/10 px-3.5 py-2.5 text-xs font-semibold text-[#a83228] dark:text-[#fca5a5]"
                  >
                    {error}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <p className="text-[11px] text-[#0e2418]/65 dark:text-[#b8b09f]">
                    Sent straight to <span className="font-mono">psamarpaudel@gmail.com</span>.
                  </p>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center gap-2 bg-[#0e2418] dark:bg-[#e6b35a] px-6 py-3 text-sm font-bold text-[#f4efe4] dark:text-[#08130e] hover:bg-[#193d29] dark:hover:bg-[#f5f0e6] disabled:opacity-60 disabled:cursor-not-allowed transition-colors rounded-sm"
                  >
                    <Send size={14} />
                    <span>{submitting ? 'Sending…' : 'Send message'}</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
