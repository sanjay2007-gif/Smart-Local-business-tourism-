import type { Request, Response, NextFunction } from 'express';
import type { User as SupabaseUser } from '@supabase/supabase-js';
import { eq } from 'drizzle-orm';
import { supabaseAdmin } from '../lib/supabase-admin.ts';
import { db } from '../db/index.ts';
import { profiles } from '../db/schema.ts';

export interface AuthUserProfile {
  uid: string;
  email: string;
  fullName: string;
  avatarUrl: string | null;
  phone: string | null;
  bio: string | null;
  preferredRegion: string | null;
  role: string;
  isActive: boolean;
}

export interface AuthRequest extends Request {
  authUser?: SupabaseUser;
  profile?: AuthUserProfile;
}

function getAdminAllowlist(): string[] {
  const combined = [
    process.env.ADMIN_EMAILS || 'j11002179@gmail.com',
    process.env.ADMIN_2_EMAIL || '',
    process.env.ADMIN_3_EMAIL || '',
  ]
    .join(',')
    .split(',')
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);

  return Array.from(new Set(combined));
}

function getDefaultRoleForEmail(email: string, metadataRole?: unknown): string {
  const adminAllowlist = getAdminAllowlist();
  if (adminAllowlist.includes(email.toLowerCase())) {
    return 'admin';
  }
  return metadataRole === 'business_owner' ? 'business_owner' : 'tourist';
}

export async function syncProfileFromSupabaseUser(user: SupabaseUser): Promise<AuthUserProfile> {
  const email = user.email || `${user.id}@user.local`;
  const meta = user.user_metadata || {};
  const fullName =
    (typeof meta.full_name === 'string' && meta.full_name.trim()) ||
    (typeof meta.name === 'string' && meta.name.trim()) ||
    email.split('@')[0] ||
    'Traveler';
  const avatarUrl =
    (typeof meta.avatar_url === 'string' && meta.avatar_url) ||
    (typeof meta.picture === 'string' && meta.picture) ||
    null;
  const defaultRole = getDefaultRoleForEmail(email, meta.role);

  const existing = await db.select().from(profiles).where(eq(profiles.uid, user.id)).limit(1);

  if (existing.length > 0) {
    const current = existing[0];
    if (defaultRole === 'admin' && current.role !== 'admin') {
      const updated = await db
        .update(profiles)
        .set({ role: 'admin', email, updatedAt: new Date() })
        .where(eq(profiles.uid, user.id))
        .returning();
      return updated[0];
    }
    return current;
  }

  const inserted = await db
    .insert(profiles)
    .values({
      uid: user.id,
      email,
      fullName,
      avatarUrl,
      role: defaultRole,
      isActive: true,
    })
    .onConflictDoUpdate({
      target: profiles.uid,
      set: {
        email,
        updatedAt: new Date(),
      },
    })
    .returning();

  return inserted[0];
}

export const optionalAuth = async (req: AuthRequest, _res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ') || !supabaseAdmin) {
    return next();
  }
  const token = authHeader.split('Bearer ')[1];
  if (!token) return next();

  try {
    const { data, error } = await supabaseAdmin.auth.getUser(token);
    if (!error && data.user) {
      req.authUser = data.user;
      req.profile = await syncProfileFromSupabaseUser(data.user);
    }
  } catch {
    // Non-blocking for optional auth endpoints
  }
  return next();
};

export const requireAuth = async (req: AuthRequest, res: Response, next: NextFunction) => {
  if (!supabaseAdmin) {
    return res.status(500).json({ error: 'Authentication service is not configured on the server.' });
  }

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required. Please sign in.' });
  }

  const token = authHeader.split('Bearer ')[1];
  if (!token) {
    return res.status(401).json({ error: 'Authentication required. Please sign in.' });
  }

  try {
    const { data, error } = await supabaseAdmin.auth.getUser(token);
    if (error || !data.user) {
      return res.status(401).json({ error: 'Invalid or expired authentication session.' });
    }

    req.authUser = data.user;
    const userProfile = await syncProfileFromSupabaseUser(data.user);

    if (!userProfile.isActive) {
      return res.status(403).json({ error: 'This account has been deactivated by an administrator.' });
    }

    req.profile = userProfile;
    return next();
  } catch (error) {
    console.error('Token verification failed:', error);
    return res.status(401).json({ error: 'Invalid or expired authentication session.' });
  }
};

export const requireRole = (...allowedRoles: string[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.profile) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    if (!allowedRoles.includes(req.profile.role)) {
      return res.status(403).json({
        error: `Access denied. Requires one of the following roles: ${allowedRoles.join(', ')}.`,
      });
    }
    return next();
  };
};
