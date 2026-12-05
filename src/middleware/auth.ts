import type { Request, Response, NextFunction } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { eq } from 'drizzle-orm';
import { adminAuth } from '../lib/firebase-admin.ts';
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
  firebaseUser?: DecodedIdToken;
  profile?: AuthUserProfile;
}

function getDefaultRoleForEmail(email: string): string {
  const adminAllowlist = (process.env.ADMIN_EMAILS || 'j11002179@gmail.com')
    .split(',')
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
  return adminAllowlist.includes(email.toLowerCase()) ? 'admin' : 'tourist';
}

export async function syncProfileFromToken(decoded: DecodedIdToken): Promise<AuthUserProfile> {
  const email = decoded.email || `${decoded.uid}@user.local`;
  const fullName = decoded.name || email.split('@')[0] || 'Traveler';
  const avatarUrl = decoded.picture || null;
  const defaultRole = getDefaultRoleForEmail(email);

  const existing = await db.select().from(profiles).where(eq(profiles.uid, decoded.uid)).limit(1);

  if (existing.length > 0) {
    const current = existing[0];
    if (defaultRole === 'admin' && current.role !== 'admin') {
      const updated = await db
        .update(profiles)
        .set({ role: 'admin', email, updatedAt: new Date() })
        .where(eq(profiles.uid, decoded.uid))
        .returning();
      return updated[0];
    }
    return current;
  }

  const inserted = await db
    .insert(profiles)
    .values({
      uid: decoded.uid,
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
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next();
  }
  const token = authHeader.split('Bearer ')[1];
  if (!token) return next();

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.firebaseUser = decoded;
    req.profile = await syncProfileFromToken(decoded);
  } catch {
    // Non-blocking for optional auth endpoints
  }
  return next();
};

export const requireAuth = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required. Please sign in.' });
  }

  const token = authHeader.split('Bearer ')[1];
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.firebaseUser = decoded;
    const userProfile = await syncProfileFromToken(decoded);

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
