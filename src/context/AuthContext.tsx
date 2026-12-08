import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import type { User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { api, setAuthTokenProvider, extractApiError } from '../services/api';
import { UserProfile } from '../types/tourism';
import { AuthModal, type AuthModalMode } from '../components/AuthModal';

interface SignUpPayload {
  email: string;
  password: string;
  fullName: string;
  role?: 'tourist' | 'business_owner';
}

interface AuthContextValue {
  authUser: User | null;
  profile: UserProfile | null;
  loading: boolean;
  authError: string | null;
  favouriteIds: Set<number>;
  openAuthModal: (mode?: AuthModalMode) => void;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<boolean>;
  signUpWithEmail: (payload: SignUpPayload) => Promise<boolean>;
  sendPasswordReset: (email: string) => Promise<boolean>;
  updatePassword: (newPassword: string) => Promise<boolean>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  toggleFavourite: (businessId: number) => Promise<boolean>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [favouriteIds, setFavouriteIds] = useState<Set<number>>(new Set());
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<AuthModalMode>('signin');

  const openAuthModal = useCallback((mode: AuthModalMode = 'signin') => {
    setAuthError(null);
    setModalMode(mode);
    setModalOpen(true);
  }, []);

  const fetchBackendSession = useCallback(async (user: User | null, accessToken?: string | null) => {
    if (!user) {
      setProfile(null);
      setFavouriteIds(new Set());
      return;
    }
    try {
      let token = accessToken;
      if (!token) {
        const { data } = await supabase.auth.getSession();
        token = data.session?.access_token ?? null;
      }
      if (!token) {
        setProfile(null);
        setFavouriteIds(new Set());
        return;
      }

      const [meRes, favRes] = await Promise.all([
        api.get('/auth/me', { headers: { Authorization: `Bearer ${token}` } }),
        api.get('/favourites', { headers: { Authorization: `Bearer ${token}` } }),
      ]);
      setProfile(meRes.data.profile);
      const ids = new Set<number>((favRes.data.favourites || []).map((f: { id: number }) => f.id));
      setFavouriteIds(ids);
      setAuthError(null);
    } catch (err) {
      setAuthError(extractApiError(err, 'Unable to verify your session.'));
    }
  }, []);

  useEffect(() => {
    setAuthTokenProvider(async () => {
      const { data } = await supabase.auth.getSession();
      return data.session?.access_token ?? null;
    });

    let mounted = true;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!mounted) return;
      const session = data.session;
      setAuthUser(session?.user ?? null);
      await fetchBackendSession(session?.user ?? null, session?.access_token ?? null);
      if (mounted) setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (!mounted) return;
      if (event === 'PASSWORD_RECOVERY') {
        setModalMode('reset');
        setModalOpen(true);
      }
      setAuthUser(session?.user ?? null);
      await fetchBackendSession(session?.user ?? null, session?.access_token ?? null);
      if (mounted) setLoading(false);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [fetchBackendSession]);

  // Kept as alias so all existing "Sign In" buttons open the email/password modal
  const signInWithGoogle = useCallback(async () => {
    openAuthModal('signin');
  }, [openAuthModal]);

  const handleModalSignIn = useCallback(
    async (email: string, password: string): Promise<{ ok: boolean; error?: string }> => {
      setAuthError(null);
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        const msg = error.message || 'Invalid email or password.';
        setAuthError(msg);
        return { ok: false, error: msg };
      }
      await fetchBackendSession(data.user, data.session?.access_token ?? null);
      return { ok: true };
    },
    [fetchBackendSession],
  );

  const handleModalAdminSignIn = useCallback(
    async (email: string, password: string): Promise<{ ok: boolean; error?: string }> => {
      setAuthError(null);
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        const msg = error.message || 'Invalid administrator credentials.';
        setAuthError(msg);
        return { ok: false, error: msg };
      }

      const token = data.session?.access_token;
      if (!token) {
        await supabase.auth.signOut();
        return { ok: false, error: 'Unable to verify administrator session.' };
      }

      try {
        const meRes = await api.get('/auth/me', { headers: { Authorization: `Bearer ${token}` } });
        const verifiedProfile = meRes.data?.profile as UserProfile | undefined;
        if (!verifiedProfile || verifiedProfile.role !== 'admin') {
          await supabase.auth.signOut();
          setAuthUser(null);
          setProfile(null);
          setFavouriteIds(new Set());
          return { ok: false, error: 'Access denied. This account does not have administrator privileges.' };
        }
        await fetchBackendSession(data.user, token);
        return { ok: true };
      } catch (err) {
        await supabase.auth.signOut();
        return { ok: false, error: extractApiError(err, 'Administrator verification failed.') };
      }
    },
    [fetchBackendSession],
  );

  const handleModalMagicLink = useCallback(
    async (email: string): Promise<{ ok: boolean; message?: string; error?: string }> => {
      setAuthError(null);
      const { error } = await supabase.auth.signInWithOtp({
        email,
        options: {
          shouldCreateUser: false,
          emailRedirectTo: typeof window !== 'undefined' ? `${window.location.origin}/admin` : undefined,
        },
      });
      if (error) {
        const msg = error.message || 'Unable to send one-time admin login link.';
        setAuthError(msg);
        return { ok: false, error: msg };
      }
      return {
        ok: true,
        message: 'One-time admin sign-in link sent. Check your inbox and open the link to access the Admin Console.',
      };
    },
    [],
  );

  const handleModalSignUp = useCallback(
    async ({
      email,
      password,
      fullName,
      role = 'tourist',
    }: {
      email: string;
      password: string;
      fullName: string;
      role: 'tourist' | 'business_owner';
    }): Promise<{ ok: boolean; message?: string; error?: string }> => {
      setAuthError(null);
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: fullName, role },
          emailRedirectTo: typeof window !== 'undefined' ? window.location.origin : undefined,
        },
      });
      if (error) {
        const msg = error.message || 'Unable to register account.';
        setAuthError(msg);
        return { ok: false, error: msg };
      }
      if (data.session && data.user) {
        await fetchBackendSession(data.user, data.session.access_token);
        return { ok: true };
      }
      return {
        ok: true,
        message: 'Account created! Please check your email to confirm your address, then sign in.',
      };
    },
    [fetchBackendSession],
  );

  const handleModalForgot = useCallback(
    async (email: string): Promise<{ ok: boolean; message?: string; error?: string }> => {
      setAuthError(null);
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: typeof window !== 'undefined' ? `${window.location.origin}/tourist-dashboard` : undefined,
      });
      if (error) {
        const msg = error.message || 'Unable to send password reset email.';
        setAuthError(msg);
        return { ok: false, error: msg };
      }
      return { ok: true, message: 'Password reset link sent. Please check your inbox.' };
    },
    [],
  );

  const handleModalReset = useCallback(
    async (newPassword: string): Promise<{ ok: boolean; message?: string; error?: string }> => {
      setAuthError(null);
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) {
        const msg = error.message || 'Unable to update password.';
        setAuthError(msg);
        return { ok: false, error: msg };
      }
      return { ok: true, message: 'Password updated successfully.' };
    },
    [],
  );

  const signInWithEmail = useCallback(
    async (email: string, password: string): Promise<boolean> => {
      const res = await handleModalSignIn(email, password);
      return res.ok;
    },
    [handleModalSignIn],
  );

  const signUpWithEmail = useCallback(
    async (payload: SignUpPayload): Promise<boolean> => {
      const res = await handleModalSignUp({
        ...payload,
        role: payload.role ?? 'tourist',
      });
      return res.ok;
    },
    [handleModalSignUp],
  );

  const sendPasswordReset = useCallback(
    async (email: string): Promise<boolean> => {
      const res = await handleModalForgot(email);
      return res.ok;
    },
    [handleModalForgot],
  );

  const updatePassword = useCallback(
    async (newPassword: string): Promise<boolean> => {
      const res = await handleModalReset(newPassword);
      return res.ok;
    },
    [handleModalReset],
  );

  const logout = useCallback(async () => {
    await supabase.auth.signOut();
    setAuthUser(null);
    setProfile(null);
    setFavouriteIds(new Set());
  }, []);

  const refreshProfile = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    await fetchBackendSession(data.session?.user ?? null, data.session?.access_token ?? null);
  }, [fetchBackendSession]);

  const toggleFavourite = useCallback(
    async (businessId: number): Promise<boolean> => {
      const { data } = await supabase.auth.getSession();
      if (!data.session?.user) {
        openAuthModal('signin');
        return false;
      }
      const res = await api.post('/favourites/toggle', { businessId });
      const favourited = Boolean(res.data.favourited);
      setFavouriteIds((prev) => {
        const next = new Set(prev);
        if (favourited) next.add(businessId);
        else next.delete(businessId);
        return next;
      });
      return favourited;
    },
    [openAuthModal],
  );

  return (
    <AuthContext.Provider
      value={{
        authUser,
        profile,
        loading,
        authError,
        favouriteIds,
        openAuthModal,
        signInWithGoogle,
        signInWithEmail,
        signUpWithEmail,
        sendPasswordReset,
        updatePassword,
        logout,
        refreshProfile,
        toggleFavourite,
        clearAuthError: () => setAuthError(null),
      }}
    >
      {children}
      <AuthModal
        isOpen={modalOpen}
        initialMode={modalMode}
        onClose={() => setModalOpen(false)}
        onSignIn={handleModalSignIn}
        onAdminSignIn={handleModalAdminSignIn}
        onSendMagicLink={handleModalMagicLink}
        onSignUp={handleModalSignUp}
        onForgotPassword={handleModalForgot}
        onResetPassword={handleModalReset}
      />
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
