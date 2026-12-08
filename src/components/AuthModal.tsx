import React, { useState, useEffect } from 'react';
import { X } from 'lucide-react';

export type AuthModalMode = 'signin' | 'signup' | 'forgot' | 'reset' | 'otp' | 'admin';

interface AuthModalProps {
  isOpen: boolean;
  initialMode?: AuthModalMode;
  onClose: () => void;
  onSignIn: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  onAdminSignIn: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  onSendMagicLink: (email: string) => Promise<{ ok: boolean; message?: string; error?: string }>;
  onSignUp: (payload: {
    email: string;
    password: string;
    fullName: string;
    role: 'tourist' | 'business_owner';
  }) => Promise<{ ok: boolean; message?: string; error?: string }>;
  onForgotPassword: (email: string) => Promise<{ ok: boolean; message?: string; error?: string }>;
  onResetPassword: (newPassword: string) => Promise<{ ok: boolean; message?: string; error?: string }>;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  initialMode = 'signin',
  onClose,
  onSignIn,
  onAdminSignIn,
  onSendMagicLink,
  onSignUp,
  onForgotPassword,
  onResetPassword,
}) => {
  const [mode, setMode] = useState<AuthModalMode>(initialMode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'tourist' | 'business_owner'>('tourist');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setError(null);
      setInfo(null);
    }
  }, [isOpen, initialMode]);

  if (!isOpen) return null;

  const switchMode = (next: AuthModalMode) => {
    setMode(next);
    setError(null);
    setInfo(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setBusy(true);

    try {
      if (mode === 'signin') {
        const res = await onSignIn(email.trim(), password);
        if (res.ok) {
          onClose();
        } else {
          setError(res.error || 'Invalid email or password.');
        }
      } else if (mode === 'admin') {
        const res = await onAdminSignIn(email.trim(), password);
        if (res.ok) {
          onClose();
        } else {
          setError(res.error || 'Administrator verification failed.');
        }
      } else if (mode === 'otp') {
        const res = await onSendMagicLink(email.trim());
        if (res.ok) {
          setInfo(res.message || 'One-time admin sign-in link sent to your email.');
        } else {
          setError(res.error || 'Unable to send one-time sign-in link.');
        }
      } else if (mode === 'signup') {
        if (!fullName.trim()) {
          setError('Full name is required.');
          setBusy(false);
          return;
        }
        if (password.length < 6) {
          setError('Password must be at least 6 characters.');
          setBusy(false);
          return;
        }
        const res = await onSignUp({
          email: email.trim(),
          password,
          fullName: fullName.trim(),
          role,
        });
        if (res.ok) {
          if (res.message) {
            setInfo(res.message);
          } else {
            onClose();
          }
        } else {
          setError(res.error || 'Unable to create account.');
        }
      } else if (mode === 'forgot') {
        const res = await onForgotPassword(email.trim());
        if (res.ok) {
          setInfo(res.message || 'Password reset link sent to your email.');
        } else {
          setError(res.error || 'Unable to send reset email.');
        }
      } else if (mode === 'reset') {
        if (password.length < 6) {
          setError('Password must be at least 6 characters.');
          setBusy(false);
          return;
        }
        const res = await onResetPassword(password);
        if (res.ok) {
          setInfo(res.message || 'Password updated successfully.');
          setTimeout(() => onClose(), 1200);
        } else {
          setError(res.error || 'Unable to update password.');
        }
      }
    } finally {
      setBusy(false);
    }
  };

  const titleMap: Record<AuthModalMode, string> = {
    signin: 'Sign in to TourNest',
    admin: 'Verified Admin Login',
    otp: 'Admin Magic Link Login',
    signup: 'Create your TourNest account',
    forgot: 'Reset your password',
    reset: 'Set a new password',
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="bg-white border border-stone-200 rounded-xl max-w-md w-full p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4 mb-4">
          <div>
            <h3 id="auth-modal-title" className="text-lg font-semibold text-[#17211B]">
              {titleMap[mode]}
            </h3>
            <p className="text-xs text-[#526057] mt-1">
              {mode === 'signin' && 'Access your trips, bookings, and saved local stays.'}
              {mode === 'admin' && 'Sign in with an authorized administrator email and password.'}
              {mode === 'otp' && 'Receive a secure one-time sign-in link at your admin email.'}
              {mode === 'signup' && 'Join as a traveler or list your local homestay or service.'}
              {mode === 'forgot' && 'Enter your email and we will send a password reset link.'}
              {mode === 'reset' && 'Choose a new password for your account.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-[#526057] hover:text-[#17211B] p-1 rounded-lg"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <div className="mb-4 px-3 py-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
            {error}
          </div>
        )}
        {info && (
          <div className="mb-4 px-3 py-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
            {info}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'signup' && (
            <>
              <div>
                <label className="block text-xs font-medium text-[#17211B] mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Aarav Deshmukh"
                  className="w-full px-3 py-2 text-sm bg-[#F7F5F0] border border-stone-200 rounded-lg text-[#17211B] focus:outline-none focus:border-[#163829]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#17211B] mb-1">Account Type</label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as 'tourist' | 'business_owner')}
                  className="w-full px-3 py-2 text-sm bg-[#F7F5F0] border border-stone-200 rounded-lg text-[#17211B] focus:outline-none focus:border-[#163829]"
                >
                  <option value="tourist">Tourist / Traveler</option>
                  <option value="business_owner">Local Business Owner / Host</option>
                </select>
              </div>
            </>
          )}

          {mode !== 'reset' && (
            <div>
              <label className="block text-xs font-medium text-[#17211B] mb-1">Email Address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-3 py-2 text-sm bg-[#F7F5F0] border border-stone-200 rounded-lg text-[#17211B] focus:outline-none focus:border-[#163829]"
              />
            </div>
          )}

          {mode !== 'forgot' && mode !== 'otp' && (
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-medium text-[#17211B]">
                  {mode === 'reset' ? 'New Password' : 'Password'}
                </label>
                {(mode === 'signin' || mode === 'admin') && (
                  <button
                    type="button"
                    onClick={() => switchMode('forgot')}
                    className="text-xs text-[#163829] hover:underline"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full px-3 py-2 text-sm bg-[#F7F5F0] border border-stone-200 rounded-lg text-[#17211B] focus:outline-none focus:border-[#163829]"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full px-4 py-2.5 text-sm font-medium text-white bg-[#163829] hover:bg-[#1E4D3B] rounded-lg transition-colors disabled:opacity-60"
          >
            {busy
              ? 'Please wait...'
              : mode === 'signin'
                ? 'Sign In'
                : mode === 'admin'
                  ? 'Verify & Sign In as Admin'
                  : mode === 'otp'
                    ? 'Send One-Time Login Link'
                    : mode === 'signup'
                      ? 'Create Account'
                      : mode === 'forgot'
                        ? 'Send Reset Link'
                        : 'Update Password'}
          </button>
        </form>

        <div className="mt-4 pt-4 border-t border-stone-100 text-center text-xs text-[#526057]">
          {mode === 'signin' && (
            <span>
              New to TourNest?{' '}
              <button
                type="button"
                onClick={() => switchMode('signup')}
                className="font-medium text-[#163829] hover:underline"
              >
                Create an account
              </button>
            </span>
          )}
          {mode === 'signup' && (
            <span>
              Already have an account?{' '}
              <button
                type="button"
                onClick={() => switchMode('signin')}
                className="font-medium text-[#163829] hover:underline"
              >
                Sign in
              </button>
            </span>
          )}
          {(mode === 'forgot' || mode === 'reset' || mode === 'otp' || mode === 'admin') && (
            <button
              type="button"
              onClick={() => switchMode('signin')}
              className="font-medium text-[#163829] hover:underline"
            >
              Back to Sign In
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
