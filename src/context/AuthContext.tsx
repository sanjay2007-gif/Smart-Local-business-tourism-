import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import type { User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { api, setAuthTokenProvider, extractApiError } from '../services/api';
import { UserProfile } from '../types/tourism';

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
    } = supabase.auth.onAuthStateChange(async (_event, session) => {
      if (!mounted) return;
      setAuthUser(session?.user ?? null);
      await fetchBackendSession(session?.user ?? null, session?.access_token ?? null);
      if (mounted) setLoading(false);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [fetchBackendSession]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: typeof window !== 'undefined' ? window.location.origin : undefined,
      },
    });
    if (error) {
      setAuthError(error.message || 'Sign-in failed.');
    }
  }, []);

  const signInWithEmail = useCallback(
    async (email: string, password: string): Promise<boolean> => {
      setAuthError(null);
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        setAuthError(error.message || 'Invalid email or password.');
        return false;
      }
      await fetchBackendSession(data.user, data.session?.access_token ?? null);
      return true;
    },
    [fetchBackendSession],
  );

  const signUpWithEmail = useCallback(
    async ({ email, password, fullName, role = 'tourist' }: SignUpPayload): Promise<boolean> => {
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
        setAuthError(error.message || 'Unable to register account.');
        return false;
      }
      if (data.session && data.user) {
        await fetchBackendSession(data.user, data.session.access_token);
      }
      return true;
    },
    [fetchBackendSession],
  );

  const sendPasswordReset = useCallback(async (email: string): Promise<boolean> => {
    setAuthError(null);
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: typeof window !== 'undefined' ? `${window.location.origin}/tourist-dashboard` : undefined,
    });
    if (error) {
      setAuthError(error.message || 'Unable to send password reset email.');
      return false;
    }
    return true;
  }, []);

  const updatePassword = useCallback(async (newPassword: string): Promise<boolean> => {
    setAuthError(null);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      setAuthError(error.message || 'Unable to update password.');
      return false;
    }
    return true;
  }, []);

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
        await signInWithGoogle();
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
    [signInWithGoogle],
  );

  return (
    <AuthContext.Provider
      value={{
        authUser,
        profile,
        loading,
        authError,
        favouriteIds,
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
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
