import { Router } from 'express';
import { eq } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import { profiles } from '../../db/schema.ts';
import { type AuthRequest, requireAuth } from '../../middleware/auth.ts';
import { cleanString } from '../utils/sanitize.ts';

const router = Router();

router.get('/auth/me', requireAuth, async (req: AuthRequest, res) => {
  return res.json({ profile: req.profile });
});

router.put('/users/profile', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.profile!.uid;
    const fullName = cleanString(req.body.fullName, 100);
    const phone = cleanString(req.body.phone, 30);
    const bio = cleanString(req.body.bio, 400);
    const preferredRegion = cleanString(req.body.preferredRegion, 80);

    if (!fullName) {
      return res.status(400).json({ error: 'Full name is required.' });
    }

    const updated = await db
      .update(profiles)
      .set({
        fullName,
        phone: phone || null,
        bio: bio || null,
        preferredRegion: preferredRegion || null,
        updatedAt: new Date(),
      })
      .where(eq(profiles.uid, uid))
      .returning();

    return res.json({ profile: updated[0] });
  } catch (error) {
    console.error('Profile update failed:', error);
    return res.status(500).json({ error: 'Unable to update profile.' });
  }
});

router.post('/users/become-owner', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.profile!.uid;
    const currentRole = req.profile!.role;

    if (currentRole === 'admin') {
      return res.json({ profile: req.profile, message: 'Admin accounts already have full access.' });
    }

    const phone = cleanString(req.body.phone, 30);
    const updated = await db
      .update(profiles)
      .set({
        role: 'business_owner',
        phone: phone || req.profile!.phone,
        updatedAt: new Date(),
      })
      .where(eq(profiles.uid, uid))
      .returning();

    return res.json({
      profile: updated[0],
      message: 'Business owner workspace enabled. Submit your listing for verification.',
    });
  } catch (error) {
    console.error('Role upgrade failed:', error);
    return res.status(500).json({ error: 'Unable to activate business owner profile.' });
  }
});

export default router;
