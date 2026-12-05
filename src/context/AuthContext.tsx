import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { User, onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase';
import { api, setAuthTokenProvider, extractApiError } from '../services/api';
import { UserProfile } from '../types/tourism';

interface AuthContextValue {
  firebaseUser: User | null;
  profile: UserProfile | null;
  loading: boolean;
  authError: string | null;
  favouriteIds: Set<number>;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  toggleFavourite: (businessId: number) => Promise<boolean>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [favouriteIds, setFavouriteIds] = useState<Set<number>>(new Set());
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const fetchBackendSession = useCallback(async (user: User | null) => {
    if (!user) {
      setProfile(null);
      setFavouriteIds(new Set());
      return;
    }
    try {
      const token = await user.getIdToken();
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
      if (!auth.currentUser) return null;
      return auth.currentUser.getIdToken();
    });

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      await fetchBackendSession(user);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [fetchBackendSession]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      const cred = await signInWithPopup(auth, googleAuthProvider);
      await fetchBackendSession(cred.user);
    } catch (err) {
      setAuthError(extractApiError(err, 'Sign-in was cancelled or failed.'));
    }
  }, [fetchBackendSession]);

  const logout = useCallback(async () => {
    await signOut(auth);
    setProfile(null);
    setFavouriteIds(new Set());
  }, []);

  const refreshProfile = useCallback(async () => {
    await fetchBackendSession(auth.currentUser);
  }, [fetchBackendSession]);

  const toggleFavourite = useCallback(
    async (businessId: number): Promise<boolean> => {
      if (!auth.currentUser) {
        await signInWithGoogle();
        if (!auth.currentUser) return false;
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
        firebaseUser,
        profile,
        loading,
        authError,
        favouriteIds,
        signInWithGoogle,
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
