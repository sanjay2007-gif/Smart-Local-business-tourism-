import { Router } from 'express';
import { and, asc, desc, eq } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  bookings,
  businesses,
  destinations,
  favourites,
  itineraries,
  itineraryItems,
  notifications,
  reviews,
} from '../../db/schema.ts';
import { type AuthRequest, requireAuth, requireRole } from '../../middleware/auth.ts';
import { createNotification } from '../services/notificationService.ts';
import { cleanString, isValidIsoDate } from '../utils/sanitize.ts';

const router = Router();

export async function recalculateBusinessRating(businessId: number) {
  const pubReviews = await db
    .select({ rating: reviews.rating })
    .from(reviews)
    .where(and(eq(reviews.businessId, businessId), eq(reviews.moderationStatus, 'published')));

  const count = pubReviews.length;
  const avg = count > 0 ? pubReviews.reduce((sum, r) => sum + r.rating, 0) / count : 0;

  await db
    .update(businesses)
    .set({
      averageRating: Number(avg.toFixed(2)),
      reviewCount: count,
      updatedAt: new Date(),
    })
    .where(eq(businesses.id, businessId));
}

// POST /api/reviews
router.post('/reviews', requireAuth, async (req: AuthRequest, res) => {
  try {
    const touristUid = req.profile!.uid;
    const bookingId = Number(req.body.bookingId);
    const rating = Math.round(Number(req.body.rating));
    const title = cleanString(req.body.title, 120);
    const comment = cleanString(req.body.comment, 1200);

    if (!bookingId || rating < 1 || rating > 5 || !title || !comment) {
      return res.status(400).json({ error: 'Booking ID, rating (1-5), title, and review comment are required.' });
    }

    const [booking] = await db.select().from(bookings).where(eq(bookings.id, bookingId)).limit(1);
    if (!booking) return res.status(404).json({ error: 'Booking not found.' });
    if (booking.touristUid !== touristUid) {
      return res.status(403).json({ error: 'You can only review your own bookings.' });
    }
    if (booking.status !== 'Completed') {
      return res.status(400).json({ error: 'Reviews are unlocked once your booking is marked Completed.' });
    }

    const existing = await db.select().from(reviews).where(eq(reviews.bookingId, bookingId)).limit(1);
    if (existing.length > 0) {
      return res.status(409).json({ error: 'You have already submitted a review for this booking.' });
    }

    const [created] = await db
      .insert(reviews)
      .values({
        bookingId,
        businessId: booking.businessId,
        touristUid,
        rating,
        title,
        comment,
      })
      .returning();

    await recalculateBusinessRating(booking.businessId);

    const [biz] = await db.select().from(businesses).where(eq(businesses.id, booking.businessId)).limit(1);
    if (biz) {
      await createNotification({
        userUid: biz.ownerUid,
        title: `New ${rating}-star review on ${biz.name}`,
        message: title,
        type: 'review',
        relatedId: created.id,
      });
    }

    return res.status(201).json({ review: created });
  } catch (error) {
    console.error('Create review failed:', error);
    return res.status(500).json({ error: 'Unable to submit review.' });
  }
});

// GET /api/reviews/my
router.get('/reviews/my', requireAuth, async (req: AuthRequest, res) => {
  try {
    const rows = await db
      .select({
        id: reviews.id,
        bookingId: reviews.bookingId,
        businessId: reviews.businessId,
        rating: reviews.rating,
        title: reviews.title,
        comment: reviews.comment,
        ownerReply: reviews.ownerReply,
        createdAt: reviews.createdAt,
        businessName: businesses.name,
        businessSlug: businesses.slug,
      })
      .from(reviews)
      .innerJoin(businesses, eq(reviews.businessId, businesses.id))
      .where(eq(reviews.touristUid, req.profile!.uid))
      .orderBy(desc(reviews.createdAt));

    return res.json({ reviews: rows });
  } catch (error) {
    console.error('Fetch my reviews failed:', error);
    return res.status(500).json({ error: 'Unable to load your reviews.' });
  }
});

// POST /api/reviews/:id/reply
router.post(
  '/reviews/:id/reply',
  requireAuth,
  requireRole('business_owner', 'admin'),
  async (req: AuthRequest, res) => {
    try {
      const reviewId = Number(req.params.id);
      const replyText = cleanString(req.body.ownerReply, 600);
      if (!replyText) return res.status(400).json({ error: 'Reply text cannot be empty.' });

      const [rev] = await db.select().from(reviews).where(eq(reviews.id, reviewId)).limit(1);
      if (!rev) return res.status(404).json({ error: 'Review not found.' });

      const [biz] = await db.select().from(businesses).where(eq(businesses.id, rev.businessId)).limit(1);
      if (!biz || (biz.ownerUid !== req.profile!.uid && req.profile!.role !== 'admin')) {
        return res.status(403).json({ error: 'Forbidden.' });
      }

      const [updated] = await db
        .update(reviews)
        .set({ ownerReply: replyText, updatedAt: new Date() })
        .where(eq(reviews.id, reviewId))
        .returning();

      return res.json({ review: updated });
    } catch (error) {
      console.error('Reply to review failed:', error);
      return res.status(500).json({ error: 'Unable to save reply.' });
    }
  },
);

// POST /api/reviews/:id/report
router.post('/reviews/:id/report', requireAuth, async (req: AuthRequest, res) => {
  try {
    const reviewId = Number(req.params.id);
    const reason = cleanString(req.body.reason, 250) || 'Flagged for administrator review';

    const [updated] = await db
      .update(reviews)
      .set({ isReported: true, reportReason: reason, updatedAt: new Date() })
      .where(eq(reviews.id, reviewId))
      .returning();

    if (!updated) return res.status(404).json({ error: 'Review not found.' });
    return res.json({ review: updated });
  } catch (error) {
    console.error('Report review failed:', error);
    return res.status(500).json({ error: 'Unable to report review.' });
  }
});

// GET /api/favourites
router.get('/favourites', requireAuth, async (req: AuthRequest, res) => {
  try {
    const rows = await db
      .select({
        favouriteId: favourites.id,
        id: businesses.id,
        name: businesses.name,
        slug: businesses.slug,
        shortSummary: businesses.shortSummary,
        coverImageUrl: businesses.coverImageUrl,
        basePrice: businesses.basePrice,
        priceUnit: businesses.priceUnit,
        averageRating: businesses.averageRating,
        reviewCount: businesses.reviewCount,
        destinationName: destinations.name,
        destinationSlug: destinations.slug,
      })
      .from(favourites)
      .innerJoin(businesses, eq(favourites.businessId, businesses.id))
      .innerJoin(destinations, eq(businesses.destinationId, destinations.id))
      .where(eq(favourites.userUid, req.profile!.uid))
      .orderBy(desc(favourites.createdAt));

    return res.json({ favourites: rows });
  } catch (error) {
    console.error('Fetch favourites failed:', error);
    return res.status(500).json({ error: 'Unable to load favourites.' });
  }
});

// POST /api/favourites/toggle
router.post('/favourites/toggle', requireAuth, async (req: AuthRequest, res) => {
  try {
    const businessId = Number(req.body.businessId);
    if (!businessId) return res.status(400).json({ error: 'Valid businessId is required.' });

    const existing = await db
      .select()
      .from(favourites)
      .where(and(eq(favourites.userUid, req.profile!.uid), eq(favourites.businessId, businessId)))
      .limit(1);

    if (existing.length > 0) {
      await db.delete(favourites).where(eq(favourites.id, existing[0].id));
      return res.json({ favourited: false });
    }

    await db.insert(favourites).values({ userUid: req.profile!.uid, businessId });
    return res.json({ favourited: true });
  } catch (error) {
    console.error('Toggle favourite failed:', error);
    return res.status(500).json({ error: 'Unable to update favourites.' });
  }
});

// GET /api/itineraries
router.get('/itineraries', requireAuth, async (req: AuthRequest, res) => {
  try {
    const list = await db
      .select({
        id: itineraries.id,
        title: itineraries.title,
        destinationId: itineraries.destinationId,
        startDate: itineraries.startDate,
        endDate: itineraries.endDate,
        notes: itineraries.notes,
        createdAt: itineraries.createdAt,
        destinationName: destinations.name,
        destinationSlug: destinations.slug,
      })
      .from(itineraries)
      .leftJoin(destinations, eq(itineraries.destinationId, destinations.id))
      .where(eq(itineraries.userUid, req.profile!.uid))
      .orderBy(desc(itineraries.updatedAt));

    const enriched = await Promise.all(
      list.map(async (trip) => {
        const items = await db
          .select({
            id: itineraryItems.id,
            dayNumber: itineraryItems.dayNumber,
            sortOrder: itineraryItems.sortOrder,
            timeSlot: itineraryItems.timeSlot,
            title: itineraryItems.title,
            category: itineraryItems.category,
            businessId: itineraryItems.businessId,
            notes: itineraryItems.notes,
            businessName: businesses.name,
            businessSlug: businesses.slug,
          })
          .from(itineraryItems)
          .leftJoin(businesses, eq(itineraryItems.businessId, businesses.id))
          .where(eq(itineraryItems.itineraryId, trip.id))
          .orderBy(asc(itineraryItems.dayNumber), asc(itineraryItems.sortOrder), asc(itineraryItems.timeSlot));

        return { ...trip, items };
      }),
    );

    return res.json({ itineraries: enriched });
  } catch (error) {
    console.error('Fetch itineraries failed:', error);
    return res.status(500).json({ error: 'Unable to load itineraries.' });
  }
});

// POST /api/itineraries
router.post('/itineraries', requireAuth, async (req: AuthRequest, res) => {
  try {
    const title = cleanString(req.body.title, 140);
    const destinationId = Number(req.body.destinationId) || null;
    const startDate = cleanString(req.body.startDate, 20);
    const endDate = cleanString(req.body.endDate, 20);
    const notes = cleanString(req.body.notes, 500);

    if (!title) return res.status(400).json({ error: 'Itinerary title is required.' });

    const [created] = await db
      .insert(itineraries)
      .values({
        userUid: req.profile!.uid,
        title,
        destinationId,
        startDate: isValidIsoDate(startDate) ? startDate : null,
        endDate: isValidIsoDate(endDate) ? endDate : null,
        notes: notes || null,
      })
      .returning();

    return res.status(201).json({ itinerary: { ...created, items: [] } });
  } catch (error) {
    console.error('Create itinerary failed:', error);
    return res.status(500).json({ error: 'Unable to create itinerary.' });
  }
});

// DELETE /api/itineraries/:id
router.delete('/itineraries/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const [existing] = await db.select().from(itineraries).where(eq(itineraries.id, id)).limit(1);
    if (!existing) return res.status(404).json({ error: 'Itinerary not found.' });
    if (existing.userUid !== req.profile!.uid) return res.status(403).json({ error: 'Forbidden.' });

    await db.delete(itineraries).where(eq(itineraries.id, id));
    return res.json({ deleted: true });
  } catch (error) {
    console.error('Delete itinerary failed:', error);
    return res.status(500).json({ error: 'Unable to delete itinerary.' });
  }
});

// POST /api/itineraries/:id/items
router.post('/itineraries/:id/items', requireAuth, async (req: AuthRequest, res) => {
  try {
    const itineraryId = Number(req.params.id);
    const [trip] = await db.select().from(itineraries).where(eq(itineraries.id, itineraryId)).limit(1);
    if (!trip) return res.status(404).json({ error: 'Itinerary not found.' });
    if (trip.userUid !== req.profile!.uid) return res.status(403).json({ error: 'Forbidden.' });

    const title = cleanString(req.body.title, 160);
    const dayNumber = Math.max(1, Number(req.body.dayNumber) || 1);
    const timeSlot = cleanString(req.body.timeSlot, 20) || '09:00';
    const category = cleanString(req.body.category, 60) || 'Experience';
    const businessId = Number(req.body.businessId) || null;
    const notes = cleanString(req.body.notes, 350);

    if (!title) return res.status(400).json({ error: 'Activity title is required.' });

    const [item] = await db
      .insert(itineraryItems)
      .values({
        itineraryId,
        dayNumber,
        sortOrder: Number(req.body.sortOrder) || 0,
        timeSlot,
        title,
        category,
        businessId,
        notes: notes || null,
      })
      .returning();

    await db.update(itineraries).set({ updatedAt: new Date() }).where(eq(itineraries.id, itineraryId));
    return res.status(201).json({ item });
  } catch (error) {
    console.error('Add itinerary item failed:', error);
    return res.status(500).json({ error: 'Unable to add activity to itinerary.' });
  }
});

// PUT /api/itineraries/:id/items/:itemId
router.put('/itineraries/:id/items/:itemId', requireAuth, async (req: AuthRequest, res) => {
  try {
    const itineraryId = Number(req.params.id);
    const itemId = Number(req.params.itemId);
    const [trip] = await db.select().from(itineraries).where(eq(itineraries.id, itineraryId)).limit(1);
    if (!trip || trip.userUid !== req.profile!.uid) return res.status(403).json({ error: 'Forbidden.' });

    const [existing] = await db
      .select()
      .from(itineraryItems)
      .where(and(eq(itineraryItems.id, itemId), eq(itineraryItems.itineraryId, itineraryId)))
      .limit(1);
    if (!existing) return res.status(404).json({ error: 'Itinerary item not found.' });

    const [updated] = await db
      .update(itineraryItems)
      .set({
        dayNumber: Number(req.body.dayNumber) >= 1 ? Number(req.body.dayNumber) : existing.dayNumber,
        timeSlot: cleanString(req.body.timeSlot, 20) || existing.timeSlot,
        title: cleanString(req.body.title, 160) || existing.title,
        notes: req.body.notes !== undefined ? cleanString(req.body.notes, 350) || null : existing.notes,
      })
      .where(eq(itineraryItems.id, itemId))
      .returning();

    return res.json({ item: updated });
  } catch (error) {
    console.error('Update itinerary item failed:', error);
    return res.status(500).json({ error: 'Unable to update itinerary activity.' });
  }
});

// DELETE /api/itineraries/:id/items/:itemId
router.delete('/itineraries/:id/items/:itemId', requireAuth, async (req: AuthRequest, res) => {
  try {
    const itineraryId = Number(req.params.id);
    const itemId = Number(req.params.itemId);
    const [trip] = await db.select().from(itineraries).where(eq(itineraries.id, itineraryId)).limit(1);
    if (!trip || trip.userUid !== req.profile!.uid) return res.status(403).json({ error: 'Forbidden.' });

    await db
      .delete(itineraryItems)
      .where(and(eq(itineraryItems.id, itemId), eq(itineraryItems.itineraryId, itineraryId)));
    return res.json({ deleted: true });
  } catch (error) {
    console.error('Delete itinerary item failed:', error);
    return res.status(500).json({ error: 'Unable to delete itinerary activity.' });
  }
});

// GET /api/notifications
router.get('/notifications', requireAuth, async (req: AuthRequest, res) => {
  try {
    const rows = await db
      .select()
      .from(notifications)
      .where(eq(notifications.userUid, req.profile!.uid))
      .orderBy(desc(notifications.createdAt))
      .limit(30);

    return res.json({ notifications: rows });
  } catch (error) {
    console.error('Fetch notifications failed:', error);
    return res.status(500).json({ error: 'Unable to load notifications.' });
  }
});

// PATCH /api/notifications/read-all
router.patch('/notifications/read-all', requireAuth, async (req: AuthRequest, res) => {
  try {
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(eq(notifications.userUid, req.profile!.uid));
    return res.json({ updated: true });
  } catch (error) {
    console.error('Mark all notifications read failed:', error);
    return res.status(500).json({ error: 'Unable to mark notifications read.' });
  }
});

export default router;
