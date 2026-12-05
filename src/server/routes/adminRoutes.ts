import { Router } from 'express';
import { asc, desc, eq, sql } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  bookings,
  businessCategories,
  businesses,
  destinations,
  profiles,
  reviews,
} from '../../db/schema.ts';
import { type AuthRequest, requireAuth, requireRole } from '../../middleware/auth.ts';
import { createNotification } from '../services/notificationService.ts';
import { recalculateBusinessRating } from './engagementRoutes.ts';
import { cleanString, slugify } from '../utils/sanitize.ts';

const router = Router();

router.use('/admin', requireAuth, requireRole('admin'));

// GET /api/admin/overview
router.get('/admin/overview', async (_req: AuthRequest, res) => {
  try {
    const [userCounts, businessCounts, bookingRows, reportedReviews] = await Promise.all([
      db.select({ role: profiles.role, count: sql<number>`count(*)::int` }).from(profiles).groupBy(profiles.role),
      db
        .select({ status: businesses.approvalStatus, count: sql<number>`count(*)::int` })
        .from(businesses)
        .groupBy(businesses.approvalStatus),
      db
        .select({
          status: bookings.status,
          totalPrice: bookings.totalPrice,
          touristUid: bookings.touristUid,
        })
        .from(bookings),
      db
        .select({
          id: reviews.id,
          rating: reviews.rating,
          title: reviews.title,
          comment: reviews.comment,
          reportReason: reviews.reportReason,
          moderationStatus: reviews.moderationStatus,
          createdAt: reviews.createdAt,
          businessName: businesses.name,
          touristName: profiles.fullName,
        })
        .from(reviews)
        .innerJoin(businesses, eq(reviews.businessId, businesses.id))
        .innerJoin(profiles, eq(reviews.touristUid, profiles.uid))
        .where(eq(reviews.isReported, true))
        .orderBy(desc(reviews.createdAt)),
    ]);

    const totalRevenue = bookingRows
      .filter((b) => ['Confirmed', 'Completed'].includes(b.status))
      .reduce((sum, b) => sum + b.totalPrice, 0);

    // Simple anomaly signal: users with >= 3 cancelled bookings
    const cancellationsByUser = new Map<string, number>();
    for (const b of bookingRows) {
      if (b.status === 'Cancelled') {
        cancellationsByUser.set(b.touristUid, (cancellationsByUser.get(b.touristUid) || 0) + 1);
      }
    }
    const anomalyFlags = Array.from(cancellationsByUser.entries())
      .filter(([, count]) => count >= 3)
      .map(([uid, count]) => ({ uid, reason: `${count} cancelled bookings recorded` }));

    return res.json({
      userCounts,
      businessCounts,
      totalBookings: bookingRows.length,
      totalRevenue,
      reportedReviews,
      anomalyFlags,
    });
  } catch (error) {
    console.error('Admin overview failed:', error);
    return res.status(500).json({ error: 'Unable to load platform overview.' });
  }
});

// GET /api/admin/users
router.get('/admin/users', async (_req: AuthRequest, res) => {
  try {
    const rows = await db.select().from(profiles).orderBy(desc(profiles.createdAt));
    return res.json({ users: rows });
  } catch (error) {
    console.error('Admin users fetch failed:', error);
    return res.status(500).json({ error: 'Unable to load users.' });
  }
});

// PATCH /api/admin/users/:uid
router.patch('/admin/users/:uid', async (req: AuthRequest, res) => {
  try {
    const uid = cleanString(req.params.uid, 128);
    const [existing] = await db.select().from(profiles).where(eq(profiles.uid, uid)).limit(1);
    if (!existing) return res.status(404).json({ error: 'User not found.' });

    const nextRole = ['tourist', 'business_owner', 'admin'].includes(req.body.role)
      ? req.body.role
      : existing.role;
    const nextActive = typeof req.body.isActive === 'boolean' ? req.body.isActive : existing.isActive;

    const [updated] = await db
      .update(profiles)
      .set({ role: nextRole, isActive: nextActive, updatedAt: new Date() })
      .where(eq(profiles.uid, uid))
      .returning();

    return res.json({ user: updated });
  } catch (error) {
    console.error('Admin update user failed:', error);
    return res.status(500).json({ error: 'Unable to update user account.' });
  }
});

// GET /api/admin/businesses
router.get('/admin/businesses', async (_req: AuthRequest, res) => {
  try {
    const rows = await db
      .select({
        id: businesses.id,
        name: businesses.name,
        slug: businesses.slug,
        ownerUid: businesses.ownerUid,
        ownerName: profiles.fullName,
        ownerEmail: profiles.email,
        destinationName: destinations.name,
        categoryName: businessCategories.name,
        basePrice: businesses.basePrice,
        priceUnit: businesses.priceUnit,
        approvalStatus: businesses.approvalStatus,
        rejectionReason: businesses.rejectionReason,
        isFeatured: businesses.isFeatured,
        averageRating: businesses.averageRating,
        createdAt: businesses.createdAt,
      })
      .from(businesses)
      .innerJoin(profiles, eq(businesses.ownerUid, profiles.uid))
      .innerJoin(destinations, eq(businesses.destinationId, destinations.id))
      .innerJoin(businessCategories, eq(businesses.categoryId, businessCategories.id))
      .orderBy(desc(businesses.createdAt));

    return res.json({ businesses: rows });
  } catch (error) {
    console.error('Admin businesses fetch failed:', error);
    return res.status(500).json({ error: 'Unable to load business listings.' });
  }
});

// PATCH /api/admin/businesses/:id/approval
router.patch('/admin/businesses/:id/approval', async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const status = cleanString(req.body.approvalStatus, 20);
    const rejectionReason = cleanString(req.body.rejectionReason, 300);
    const isFeatured = req.body.isFeatured;

    if (!['approved', 'rejected', 'pending'].includes(status)) {
      return res.status(400).json({ error: 'Invalid approval status.' });
    }

    const [updated] = await db
      .update(businesses)
      .set({
        approvalStatus: status,
        rejectionReason: status === 'rejected' ? rejectionReason || 'Does not meet listing guidelines' : null,
        isFeatured: typeof isFeatured === 'boolean' ? isFeatured : undefined,
        updatedAt: new Date(),
      })
      .where(eq(businesses.id, id))
      .returning();

    if (!updated) return res.status(404).json({ error: 'Business not found.' });

    await createNotification({
      userUid: updated.ownerUid,
      title: `Listing ${status}: ${updated.name}`,
      message:
        status === 'approved'
          ? 'Your business listing is now live to travelers on TourNest.'
          : updated.rejectionReason || 'Your listing requires updates before approval.',
      type: 'approval',
      relatedId: updated.id,
    });

    return res.json({ business: updated });
  } catch (error) {
    console.error('Admin business approval failed:', error);
    return res.status(500).json({ error: 'Unable to update business approval.' });
  }
});

// POST /api/admin/destinations
router.post('/admin/destinations', async (req: AuthRequest, res) => {
  try {
    const name = cleanString(req.body.name, 100);
    const state = cleanString(req.body.state, 80);
    const region = cleanString(req.body.region, 80);
    const tagline = cleanString(req.body.tagline, 180);
    const description = cleanString(req.body.description, 1500);
    const bestSeason = cleanString(req.body.bestSeason, 80) || 'October – March';
    const imageUrl =
      cleanString(req.body.imageUrl, 400) || '/src/assets/images/dest_wayanad_forest_1794922013196.jpg';
    const latitude = Number(req.body.latitude) || 12.3375;
    const longitude = Number(req.body.longitude) || 75.8069;
    const attractions = Array.isArray(req.body.attractions)
      ? req.body.attractions.map((a: unknown) => cleanString(a, 80)).filter(Boolean)
      : [];

    if (!name || !state || !region || !tagline || !description) {
      return res.status(400).json({ error: 'All destination fields are required.' });
    }

    const [created] = await db
      .insert(destinations)
      .values({
        name,
        slug: slugify(name),
        state,
        region,
        tagline,
        description,
        imageUrl,
        bestSeason,
        latitude,
        longitude,
        attractions,
        isFeatured: Boolean(req.body.isFeatured),
      })
      .returning();

    return res.status(201).json({ destination: created });
  } catch (error) {
    console.error('Create destination failed:', error);
    return res.status(500).json({ error: 'Unable to create destination.' });
  }
});

// POST /api/admin/categories
router.post('/admin/categories', async (req: AuthRequest, res) => {
  try {
    const name = cleanString(req.body.name, 80);
    const description = cleanString(req.body.description, 200);
    const iconName = cleanString(req.body.iconName, 40) || 'Compass';
    if (!name || !description) {
      return res.status(400).json({ error: 'Category name and description are required.' });
    }

    const [created] = await db
      .insert(businessCategories)
      .values({ name, slug: slugify(name), description, iconName })
      .returning();

    return res.status(201).json({ category: created });
  } catch (error) {
    console.error('Create category failed:', error);
    return res.status(500).json({ error: 'Unable to create category.' });
  }
});

// GET /api/admin/bookings
router.get('/admin/bookings', async (_req: AuthRequest, res) => {
  try {
    const rows = await db
      .select({
        id: bookings.id,
        bookingCode: bookings.bookingCode,
        startDate: bookings.startDate,
        endDate: bookings.endDate,
        guests: bookings.guests,
        totalPrice: bookings.totalPrice,
        status: bookings.status,
        contactName: bookings.contactName,
        businessName: businesses.name,
        createdAt: bookings.createdAt,
      })
      .from(bookings)
      .innerJoin(businesses, eq(bookings.businessId, businesses.id))
      .orderBy(desc(bookings.createdAt))
      .limit(100);

    return res.json({ bookings: rows });
  } catch (error) {
    console.error('Admin bookings fetch failed:', error);
    return res.status(500).json({ error: 'Unable to load bookings.' });
  }
});

// PATCH /api/admin/reviews/:id/moderate
router.patch('/admin/reviews/:id/moderate', async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const moderationStatus = req.body.moderationStatus === 'hidden' ? 'hidden' : 'published';

    const [updated] = await db
      .update(reviews)
      .set({
        moderationStatus,
        isReported: false,
        updatedAt: new Date(),
      })
      .where(eq(reviews.id, id))
      .returning();

    if (!updated) return res.status(404).json({ error: 'Review not found.' });
    await recalculateBusinessRating(updated.businessId);
    return res.json({ review: updated });
  } catch (error) {
    console.error('Admin moderate review failed:', error);
    return res.status(500).json({ error: 'Unable to moderate review.' });
  }
});

// GET /api/admin/categories
router.get('/admin/categories', async (_req: AuthRequest, res) => {
  const rows = await db.select().from(businessCategories).orderBy(asc(businessCategories.id));
  return res.json({ categories: rows });
});

export default router;
