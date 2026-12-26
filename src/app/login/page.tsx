'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
} from 'lucide-react';
import KittaLogo from '@/components/ui/KittaLogo';
import { LandingThemeToggle } from '@/components/landing/LandingClient';
import {
  clearSessionCache,
  SESSION_USER_CACHE_KEY,
  writeSessionCache,
} from '@/hooks/useSession';

export default function LoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [showOtpModal, setShowOtpModal] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [otpEmail, setOtpEmail] = useState('');

  const [showForgotModal, setShowForgotModal] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotOtp, setForgotOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [forgotStep, setForgotStep] = useState<'request' | 'reset'>('request');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setLoading(true);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();

      if (!res.ok) {
        if (data.requiresOtp) {
          setOtpEmail(data.email || email);
          setShowOtpModal(true);
          setError(data.error);
        } else {
          setError(data.error || 'Failed to sign in.');
        }
        setLoading(false);
        return;
      }

      clearSessionCache();
      if (data.user) writeSessionCache(SESSION_USER_CACHE_KEY, data.user);
      setSuccess('Successfully signed in! Redirecting to dashboard...');
      setTimeout(() => {
        router.replace('/dashboard');
      }, 600);
    } catch (err: any) {
      setError(err?.message || 'An unexpected error occurred.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch('/api/auth/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: otpEmail, otp: otpCode }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || 'Verification failed.');
        setLoading(false);
        return;
      }

      clearSessionCache();
      if (data.user) writeSessionCache(SESSION_USER_CACHE_KEY, data.user);
      setSuccess('Account verified! Redirecting to dashboard...');
      setShowOtpModal(false);
      setTimeout(() => {
        router.replace('/dashboard');
      }, 600);
    } catch (err: any) {
      setError(err?.message || 'An unexpected error occurred.');
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch('/api/auth/resend-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: otpEmail }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setSuccess('A new verification code was sent to your email.');
    } catch (err: any) {
      setError(err?.message || 'Failed to resend verification code.');
    }
  };

  const handleForgotRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: forgotEmail }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setSuccess('If an account exists, a reset code was dispatched.');
      setForgotStep('reset');
    } catch (err: any) {
      setError(err?.message || 'Failed to process request.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: forgotEmail, otp: forgotOtp, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setSuccess('Password updated successfully! You can now sign in.');
      setShowForgotModal(false);
      setForgotStep('request');
    } catch (err: any) {
      setError(err?.message || 'Password reset failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative z-10 min-h-[100svh] bg-[#f4efe4] dark:bg-[#08130e] text-[#0e2418] dark:text-[#f5f0e6] flex flex-col justify-between font-sans transition-colors duration-200 selection:bg-[#0e2418] selection:text-[#f4efe4] dark:selection:bg-[#e6b35a] dark:selection:text-[#08130e]">
      {/* Sticky archival header */}
      <header className="w-full bg-[#f4efe4]/95 dark:bg-[#08130e]/95 border-b border-[#0e2418]/20 dark:border-[#f5f0e6]/15">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
          <div className="flex items-center gap-4 min-w-0">
            <Link href="/" className="shrink-0">
              <KittaLogo
                size={22}
                markClassName="text-[#0e2418] dark:text-[#f5f0e6] shrink-0"
                kittaClassName="font-extrabold text-[#0e2418] dark:text-[#f5f0e6]"
                accentClassName="font-semibold text-[#a83228] dark:text-[#e6b35a]"
                accentColor="#a83228"
                textClassName="text-xs sm:text-sm uppercase tracking-[0.14em] whitespace-nowrap leading-none"
              />
            </Link>
            <span className="hidden sm:block h-4 w-px bg-[#0e2418]/20 dark:bg-[#f5f0e6]/20" />
            <Link
              href="/"
              className="hidden sm:inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#0e2418]/75 dark:text-[#d5cec0] hover:text-[#a83228] dark:hover:text-[#e6b35a] transition-colors"
            >
              <ArrowLeft size={13} />
              Back to home
            </Link>
          </div>

          <div className="flex items-center gap-3">
            <LandingThemeToggle />
            <Link
              href="/signup"
              className="inline-flex items-center gap-1.5 border border-[#0e2418] dark:border-[#f5f0e6]/45 px-3 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-[#0e2418] dark:text-[#f5f0e6] hover:bg-[#0e2418] hover:text-[#f4efe4] dark:hover:bg-[#f5f0e6] dark:hover:text-[#08130e] transition-colors rounded-sm whitespace-nowrap"
            >
              Create account
            </Link>
          </div>
        </div>
      </header>

      {/* Sign In Card */}
      <main className="flex-1 flex items-center justify-center px-5 py-12">
        <div className="w-full max-w-md border border-[#0e2418]/25 dark:border-[#f5f0e6]/20 bg-[#faf7f0] dark:bg-[#0d1d16] rounded-sm p-7 sm:p-9">
          <div className="mb-8 border-b border-[#0e2418]/15 dark:border-[#f5f0e6]/15 pb-5">
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-[#a83228] dark:text-[#e6b35a]">
              Account Access
            </p>
            <h1 className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0e2418] dark:text-[#f5f0e6]">
              Sign in
            </h1>
            <p className="text-xs text-[#0e2418]/75 dark:text-[#d5cec0] mt-1">
              Verified land parcel listings for Nepal
            </p>
          </div>

          {error && (
            <div className="mb-5 p-3.5 rounded-sm bg-[#a83228]/10 border border-[#a83228]/45 text-[#a83228] dark:text-[#fca5a5] text-xs flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="mb-5 p-3.5 rounded-sm bg-emerald-600/10 border border-emerald-600/40 text-emerald-900 dark:text-emerald-200 text-xs flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{success}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-5">
            <div>
              <label className="block font-mono text-[10px] font-bold text-[#0e2418]/75 dark:text-[#d5cec0] uppercase tracking-[0.14em] mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#0e2418]/45 dark:text-[#b8b09f] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 rounded-sm border border-[#0e2418]/30 dark:border-[#f5f0e6]/25 bg-white dark:bg-[#08130e] text-sm font-medium text-[#0e2418] dark:text-[#f5f0e6] focus:outline-none focus:border-[#a83228] dark:focus:border-[#e6b35a]"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block font-mono text-[10px] font-bold text-[#0e2418]/75 dark:text-[#d5cec0] uppercase tracking-[0.14em]">
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setForgotEmail(email);
                    setShowForgotModal(true);
                  }}
                  className="font-mono text-[10px] uppercase tracking-wider text-[#a83228] dark:text-[#e6b35a] hover:underline font-bold"
                >
                  Forgot password?
                </button>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#0e2418]/45 dark:text-[#b8b09f] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 pr-10 py-2.5 rounded-sm border border-[#0e2418]/30 dark:border-[#f5f0e6]/25 bg-white dark:bg-[#08130e] text-sm font-medium text-[#0e2418] dark:text-[#f5f0e6] focus:outline-none focus:border-[#a83228] dark:focus:border-[#e6b35a]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label="Toggle password visibility"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#0e2418]/50 dark:text-[#b8b09f] hover:text-[#0e2418] dark:hover:text-[#f5f0e6]"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 px-4 rounded-sm font-bold bg-[#0e2418] dark:bg-[#e6b35a] text-[#f4efe4] dark:text-[#08130e] text-sm hover:bg-[#193d29] dark:hover:bg-[#f5f0e6] flex items-center justify-center gap-2 disabled:opacity-50 transition-colors"
            >
              {loading ? (
                <span>Authenticating…</span>
              ) : (
                <>
                  <span>Sign In to Dashboard</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          <div className="mt-7 pt-5 border-t border-[#0e2418]/15 dark:border-[#f5f0e6]/15 text-center text-xs text-[#0e2418]/75 dark:text-[#d5cec0]">
            Don&apos;t have an account?{' '}
            <Link
              href="/signup"
              className="text-[#a83228] dark:text-[#e6b35a] font-bold hover:underline"
            >
              Create an account
            </Link>
          </div>
        </div>
      </main>

      <footer className="py-5 border-t border-[#0e2418]/15 dark:border-[#f5f0e6]/15 text-center font-mono text-[10px] uppercase tracking-[0.14em] text-[#0e2418]/60 dark:text-[#b8b09f]">
        <Link href="/" className="hover:text-[#a83228] dark:hover:text-[#e6b35a]">
          KittaVerified Home
        </Link>
        {' · '}
        <Link href="/legal" className="hover:text-[#a83228] dark:hover:text-[#e6b35a]">
          Legal &amp; Privacy
        </Link>
      </footer>

      {/* OTP Verification Modal */}
      {showOtpModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-sm w-full p-6 rounded-sm border border-[#0e2418]/30 dark:border-[#f5f0e6]/25 bg-[#faf7f0] dark:bg-[#0d1d16] relative">
            <div className="text-center mb-6">
              <div className="w-11 h-11 rounded-sm border border-[#a83228]/40 dark:border-[#e6b35a]/40 bg-[#a83228]/10 dark:bg-[#e6b35a]/10 mx-auto flex items-center justify-center text-[#a83228] dark:text-[#e6b35a] mb-3">
                <KeyRound className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-bold text-[#0e2418] dark:text-[#f5f0e6]">
                Enter Verification Code
              </h3>
              <p className="text-xs text-[#0e2418]/75 dark:text-[#d5cec0] mt-1">
                We sent a 6-digit code to{' '}
                <span className="text-[#a83228] dark:text-[#e6b35a] font-bold">{otpEmail}</span>
              </p>
            </div>

            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <input
                type="text"
                maxLength={6}
                required
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value)}
                className="w-full tracking-widest text-center text-xl py-3 rounded-sm border border-[#0e2418]/30 dark:border-[#f5f0e6]/25 bg-white dark:bg-[#08130e] text-[#0e2418] dark:text-[#f5f0e6] font-mono font-bold focus:outline-none focus:border-[#a83228] dark:focus:border-[#e6b35a]"
              />

              <button
                type="submit"
                disabled={loading || otpCode.length < 6}
                className="w-full py-3 rounded-sm font-bold bg-[#0e2418] dark:bg-[#e6b35a] text-[#f4efe4] dark:text-[#08130e] text-sm disabled:opacity-50"
              >
                {loading ? 'Verifying…' : 'Verify & Continue'}
              </button>

              <div className="flex items-center justify-between text-xs pt-2">
                <button
                  type="button"
                  onClick={handleResendOtp}
                  className="text-[#a83228] dark:text-[#e6b35a] hover:underline font-bold"
                >
                  Resend Code
                </button>
                <button
                  type="button"
                  onClick={() => setShowOtpModal(false)}
                  className="text-[#0e2418]/65 dark:text-[#b8b09f] hover:text-[#0e2418] dark:hover:text-[#f5f0e6]"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Forgot Password Modal */}
      {showForgotModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-sm w-full p-6 rounded-sm border border-[#0e2418]/30 dark:border-[#f5f0e6]/25 bg-[#faf7f0] dark:bg-[#0d1d16] relative">
            <h3 className="text-lg font-bold text-[#0e2418] dark:text-[#f5f0e6] mb-2">
              Reset Password
            </h3>
            {forgotStep === 'request' ? (
              <form onSubmit={handleForgotRequest} className="space-y-4">
                <p className="text-xs text-[#0e2418]/75 dark:text-[#d5cec0]">
                  Enter your email address to receive a 6-digit password reset code.
                </p>
                <input
                  type="email"
                  required
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-sm border border-[#0e2418]/30 dark:border-[#f5f0e6]/25 bg-white dark:bg-[#08130e] text-[#0e2418] dark:text-[#f5f0e6] text-sm font-medium focus:outline-none focus:border-[#a83228] dark:focus:border-[#e6b35a]"
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 rounded-sm font-bold bg-[#0e2418] dark:bg-[#e6b35a] text-[#f4efe4] dark:text-[#08130e] text-sm"
                >
                  {loading ? 'Sending Code…' : 'Send Reset Code'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleResetPassword} className="space-y-4">
                <p className="text-xs text-[#0e2418]/75 dark:text-[#d5cec0]">
                  Enter the code sent to{' '}
                  <span className="text-[#a83228] dark:text-[#e6b35a] font-bold">{forgotEmail}</span>{' '}
                  and choose a new password.
                </p>
                <input
                  type="text"
                  maxLength={6}
                  required
                  value={forgotOtp}
                  onChange={(e) => setForgotOtp(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-sm border border-[#0e2418]/30 dark:border-[#f5f0e6]/25 bg-white dark:bg-[#08130e] text-[#0e2418] dark:text-[#f5f0e6] text-sm tracking-wider text-center font-mono font-bold"
                />
                <input
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-sm border border-[#0e2418]/30 dark:border-[#f5f0e6]/25 bg-white dark:bg-[#08130e] text-[#0e2418] dark:text-[#f5f0e6] text-sm font-medium"
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 rounded-sm font-bold bg-[#0e2418] dark:bg-[#e6b35a] text-[#f4efe4] dark:text-[#08130e] text-sm"
                >
                  {loading ? 'Updating…' : 'Update Password'}
                </button>
              </form>
            )}

            <button
              type="button"
              onClick={() => {
                setShowForgotModal(false);
                setForgotStep('request');
              }}
              className="mt-4 text-xs text-[#0e2418]/65 dark:text-[#b8b09f] hover:text-[#0e2418] dark:hover:text-[#f5f0e6] block mx-auto font-medium"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
