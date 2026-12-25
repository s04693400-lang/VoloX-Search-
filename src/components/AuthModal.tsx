import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, Loader2, LogIn, UserCheck, UserPlus, X } from 'lucide-react';
import type { AuthResponse, UserSession } from '../types/search';
import { signInWithGoogleAccount } from '../lib/firebase';
import { VoloXWordmark } from './VoloXWordmark';

function GoogleGIcon() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

interface AuthModalProps {
  isOpen: boolean;
  initialTab?: 'login' | 'register';
  currentSession: UserSession | null;
  authToken: string | null;
  onClose: () => void;
  onAuthSuccess: (data: AuthResponse) => void;
}

export function AuthModal({
  isOpen,
  initialTab = 'login',
  currentSession,
  authToken,
  onClose,
  onAuthSuccess,
}: AuthModalProps) {
  const [tab, setTab] = useState<'login' | 'register'>(initialTab);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [guestLoading, setGuestLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [accountNotFound, setAccountNotFound] = useState(false);

  const handleGoogleSignIn = async () => {
    setError(null);
    setAccountNotFound(false);
    setGoogleLoading(true);
    try {
      const user = await signInWithGoogleAccount();
      onAuthSuccess({
        session: {
          id: user.uid,
          mode: 'user',
          provider: 'google',
          displayName:
            user.displayName || user.email?.split('@')[0] || 'VoloX Member',
          email: user.email || undefined,
          photoURL: user.photoURL || undefined,
          createdAt: Date.now(),
        },
      });
      onClose();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to sign in with Google.';
      if (msg.includes('popup-closed-by-user')) {
        setError('Google sign-in popup was closed before completing.');
      } else if (msg.includes('popup-blocked')) {
        setError(
          'Browser blocked the Google sign-in popup. Allow popups for VoloX and try again.'
        );
      } else {
        setError(msg);
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      setTab(initialTab);
      setError(null);
      setAccountNotFound(false);
      setPassword('');
    }
  }, [isOpen, initialTab]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setAccountNotFound(false);

    const trimmedEmail = email.trim();
    const trimmedName = displayName.trim();

    if (tab === 'register' && trimmedName.length < 2) {
      setError('Please enter your name (at least 2 characters).');
      return;
    }
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    try {
      const endpoint =
        tab === 'login' ? '/api/auth/login' : '/api/auth/register';
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Requested-With': 'VoloX',
      };
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`;
      }

      const res = await fetch(endpoint, {
        method: 'POST',
        credentials: 'same-origin',
        headers,
        body: JSON.stringify(
          tab === 'login'
            ? { email: trimmedEmail, password }
            : { displayName: trimmedName, email: trimmedEmail, password }
        ),
      });

      const data = (await res.json()) as AuthResponse & {
        error?: string;
        code?: string;
      };
      if (!res.ok || !data?.session) {
        if (data?.code === 'ACCOUNT_NOT_FOUND' || res.status === 404) {
          setAccountNotFound(true);
        }
        throw new Error(data?.error || 'Unable to complete sign-in.');
      }

      onAuthSuccess(data);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to sign in right now.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleGuestContinue = async () => {
    if (currentSession?.mode === 'guest' && currentSession.guestId) {
      onClose();
      return;
    }

    setGuestLoading(true);
    setError(null);
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Requested-With': 'VoloX',
      };
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`;
      }

      const res = await fetch('/api/auth/guest', {
        method: 'POST',
        credentials: 'same-origin',
        headers,
      });
      const data = (await res.json()) as AuthResponse & { error?: string };
      if (!res.ok || !data?.session) {
        throw new Error(data?.error || 'Unable to start guest session.');
      }
      onAuthSuccess(data);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to switch to Guest ID.'
      );
    } finally {
      setGuestLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="volox-auth-title"
    >
      <div
        className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131720] p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <VoloXWordmark size="sm" />
            <h2
              id="volox-auth-title"
              className="mt-2 text-lg font-display font-semibold text-slate-900 dark:text-white"
            >
              {tab === 'login' ? 'Log in to VoloX' : 'Create your VoloX account'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {tab === 'login'
                ? 'Access your saved search workspace and personal history.'
                : 'Save searches across sessions or continue anytime with a Guest ID.'}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in dialog"
            className="min-w-[40px] min-h-[40px] -mr-1.5 -mt-1.5 flex items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <button
          type="button"
          disabled={googleLoading}
          onClick={handleGoogleSignIn}
          className="mt-5 w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B0E14] hover:bg-slate-50 dark:hover:bg-slate-800/70 text-sm font-semibold text-slate-900 dark:text-white transition-colors cursor-pointer flex items-center justify-center gap-2.5 px-3"
        >
          {googleLoading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <GoogleGIcon />
          )}
          <span>Continue with Google (Gmail)</span>
        </button>

        <div className="my-4 flex items-center gap-3 text-xs text-slate-400 dark:text-slate-500">
          <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
          <span>or</span>
          <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
        </div>

        {/* Mode Switcher */}
        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80">
          <button
            type="button"
            onClick={() => {
              setTab('login');
              setError(null);
            }}
            className={`min-h-[40px] rounded-lg text-sm font-medium transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
              tab === 'login'
                ? 'bg-white dark:bg-[#131720] text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <LogIn className="w-4 h-4" />
            <span>Log in</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('register');
              setError(null);
            }}
            className={`min-h-[40px] rounded-lg text-sm font-medium transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
              tab === 'register'
                ? 'bg-white dark:bg-[#131720] text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <UserPlus className="w-4 h-4" />
            <span>Create account</span>
          </button>
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300 space-y-2">
            <p>{error}</p>
            {accountNotFound && tab === 'login' && (
              <button
                type="button"
                onClick={() => {
                  setTab('register');
                  setError(null);
                  setAccountNotFound(false);
                }}
                className="font-semibold text-[#0B57D0] dark:text-blue-400 hover:underline cursor-pointer"
              >
                Create VoloX account with this email →
              </button>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          {tab === 'register' && (
            <div>
              <label
                htmlFor="volox-auth-name"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Full name
              </label>
              <input
                id="volox-auth-name"
                type="text"
                autoComplete="name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Alex Morgan"
                className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B0E14] px-3.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-blue-600 dark:focus:border-blue-500"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="volox-auth-email"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
            >
              Email address
            </label>
            <input
              id="volox-auth-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B0E14] px-3.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-blue-600 dark:focus:border-blue-500"
            />
          </div>

          <div>
            <label
              htmlFor="volox-auth-password"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
            >
              Password
            </label>
            <div className="relative">
              <input
                id="volox-auth-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={
                  tab === 'login' ? 'current-password' : 'new-password'
                }
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={
                  tab === 'login' ? 'Enter your password' : 'At least 6 characters'
                }
                className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B0E14] pl-3.5 pr-11 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-blue-600 dark:focus:border-blue-500"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 cursor-pointer"
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[44px] rounded-xl bg-[#0B57D0] hover:bg-[#0842A0] disabled:opacity-60 text-white text-sm font-medium transition-colors cursor-pointer flex items-center justify-center gap-2"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>
                  {tab === 'login' ? 'Logging in...' : 'Creating account...'}
                </span>
              </>
            ) : (
              <span>{tab === 'login' ? 'Log in' : 'Create account'}</span>
            )}
          </button>
        </form>

        <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800">
          <button
            type="button"
            disabled={guestLoading}
            onClick={handleGuestContinue}
            className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/70 text-sm font-medium text-slate-700 dark:text-slate-200 transition-colors cursor-pointer flex items-center justify-center gap-2 px-3"
          >
            {guestLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <UserCheck className="w-4 h-4 text-slate-500 dark:text-slate-400" />
            )}
            <span>
              {currentSession?.mode === 'guest' && currentSession.guestId
                ? `Continue as Guest (${currentSession.guestId})`
                : 'Continue with Guest ID'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
