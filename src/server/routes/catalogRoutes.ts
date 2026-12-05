import { Router } from 'express';
import { and, asc, desc, eq, ilike, lte, gte, or, sql } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  availability,
  bookings,
  businessCategories,
  businesses,
  businessImages,
  destinations,
  profiles,
  reviews,
  services,
} from '../../db/schema.ts';
import { type AuthRequest, optionalAuth, requireAuth, requireRole } from '../../middleware/auth.ts';
import { getPersonalizedRecommendations } from '../services/recommendationService.ts';
import { cleanString, datesOverlap, expandDateRange, isValidIsoDate, slugify } from '../utils/sanitize.ts';

const router = Router();

// GET /api/destinations
router.get('/destinations', async (_req, res) => {
  try {
    const destRows = await db.select().from(destinations).orderBy(desc(destinations.isFeatured), asc(destinations.name));
    const counts = await db
      .select({
        destinationId: businesses.destinationId,
        count: sql<number>`count(*)::int`,
      })
      .from(businesses)
      .where(eq(businesses.approvalStatus, 'approved'))
      .groupBy(businesses.destinationId);

    const countMap = new Map(counts.map((c) => [c.destinationId, c.count]));
    const enriched = destRows.map((d) => ({
      ...d,
      businessCount: countMap.get(d.id) || 0,
    }));

    return res.json({ destinations: enriched });
  } catch (error) {
    console.error('Destinations fetch failed:', error);
    return res.status(500).json({ error: 'Unable to load destinations.' });
  }
});

// GET /api/destinations/:slug
router.get('/destinations/:slug', async (req, res) => {
  try {
    const slug = cleanString(req.params.slug, 100);
    const [dest] = await db.select().from(destinations).where(eq(destinations.slug, slug)).limit(1);

    if (!dest) {
      return res.status(404).json({ error: 'Destination not found.' });
    }

    const relatedBusinesses = await db
      .select({
        id: businesses.id,
        name: businesses.name,
        slug: businesses.slug,
        shortSummary: businesses.shortSummary,
        coverImageUrl: businesses.coverImageUrl,
        basePrice: businesses.basePrice,
        priceUnit: businesses.priceUnit,
        averageRating: businesses.averageRating,
        reviewCount: businesses.reviewCount,
        latitude: businesses.latitude,
        longitude: businesses.longitude,
        address: businesses.address,
        categoryName: businessCategories.name,
        categorySlug: businessCategories.slug,
        destinationName: destinations.name,
        destinationSlug: destinations.slug,
      })
      .from(businesses)
      .innerJoin(businessCategories, eq(businesses.categoryId, businessCategories.id))
      .innerJoin(destinations, eq(businesses.destinationId, destinations.id))
      .where(and(eq(businesses.destinationId, dest.id), eq(businesses.approvalStatus, 'approved')))
      .orderBy(desc(businesses.averageRating));

    return res.json({ destination: dest, businesses: relatedBusinesses });
  } catch (error) {
    console.error('Destination detail fetch failed:', error);
    return res.status(500).json({ error: 'Unable to load destination details.' });
  }
});

// GET /api/categories
router.get('/categories', async (_req, res) => {
  try {
    const rows = await db.select().from(businessCategories).orderBy(asc(businessCategories.id));
    return res.json({ categories: rows });
  } catch (error) {
    console.error('Categories fetch failed:', error);
    return res.status(500).json({ error: 'Unable to load categories.' });
  }
});

// GET /api/recommendations
router.get('/recommendations', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const limit = Math.min(12, Math.max(1, Number(req.query.limit) || 6));
    const recommendations = await getPersonalizedRecommendations(req.profile?.uid, limit);
    return res.json({ recommendations });
  } catch (error) {
    console.error('Recommendations fetch failed:', error);
    return res.status(500).json({ error: 'Unable to load recommendations.' });
  }
});

// GET /api/businesses
router.get('/businesses', async (req, res) => {
  try {
    const q = cleanString(req.query.q, 100);
    const categorySlug = cleanString(req.query.category, 80);
    const destinationSlug = cleanString(req.query.destination, 80);
    const maxPrice = Number(req.query.maxPrice) || 0;
    const minRating = Number(req.query.minRating) || 0;
    const sort = cleanString(req.query.sort, 30) || 'recommended';
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 24));
    const offset = (page - 1) * limit;

    const conditions = [eq(businesses.approvalStatus, 'approved')];

    if (q) {
      const pattern = `%${q}%`;
      conditions.push(
        or(
          ilike(businesses.name, pattern),
          ilike(businesses.shortSummary, pattern),
          ilike(destinations.name, pattern),
          ilike(businessCategories.name, pattern),
        )!,
      );
    }

    if (categorySlug && categorySlug !== 'all') {
      conditions.push(eq(businessCategories.slug, categorySlug));
    }

    if (destinationSlug && destinationSlug !== 'all') {
      conditions.push(eq(destinations.slug, destinationSlug));
    }

    if (maxPrice > 0) {
      conditions.push(lte(businesses.basePrice, maxPrice));
    }

    if (minRating > 0) {
      conditions.push(gte(businesses.averageRating, minRating));
    }

    const orderClause =
      sort === 'price_asc'
        ? [asc(businesses.basePrice)]
        : sort === 'price_desc'
          ? [desc(businesses.basePrice)]
          : sort === 'rating'
            ? [desc(businesses.averageRating), desc(businesses.reviewCount)]
            : [desc(businesses.isFeatured), desc(businesses.averageRating)];

    const rows = await db
      .select({
        id: businesses.id,
        ownerUid: businesses.ownerUid,
        name: businesses.name,
        slug: businesses.slug,
        shortSummary: businesses.shortSummary,
        address: businesses.address,
        latitude: businesses.latitude,
        longitude: businesses.longitude,
        coverImageUrl: businesses.coverImageUrl,
        basePrice: businesses.basePrice,
        priceUnit: businesses.priceUnit,
        isFeatured: businesses.isFeatured,
        averageRating: businesses.averageRating,
        reviewCount: businesses.reviewCount,
        destinationId: destinations.id,
        destinationName: destinations.name,
        destinationSlug: destinations.slug,
        categoryId: businessCategories.id,
        categoryName: businessCategories.name,
        categorySlug: businessCategories.slug,
      })
      .from(businesses)
      .innerJoin(destinations, eq(businesses.destinationId, destinations.id))
      .innerJoin(businessCategories, eq(businesses.categoryId, businessCategories.id))
      .where(and(...conditions))
      .orderBy(...orderClause)
      .limit(limit)
      .offset(offset);

    return res.json({ businesses: rows, page, limit });
  } catch (error) {
    console.error('Business listing query failed:', error);
    return res.status(500).json({ error: 'Unable to load tourism businesses.' });
  }
});

// GET /api/businesses/owner/mine
router.get(
  '/businesses/owner/mine',
  requireAuth,
  requireRole('business_owner', 'admin'),
  async (req: AuthRequest, res) => {
    try {
      const uid = req.profile!.uid;
      const myBusinesses = await db
        .select({
          id: businesses.id,
          name: businesses.name,
          slug: businesses.slug,
          shortSummary: businesses.shortSummary,
          description: businesses.description,
          address: businesses.address,
          latitude: businesses.latitude,
          longitude: businesses.longitude,
          contactEmail: businesses.contactEmail,
          contactPhone: businesses.contactPhone,
          coverImageUrl: businesses.coverImageUrl,
          basePrice: businesses.basePrice,
          priceUnit: businesses.priceUnit,
          approvalStatus: businesses.approvalStatus,
          rejectionReason: businesses.rejectionReason,
          averageRating: businesses.averageRating,
          reviewCount: businesses.reviewCount,
          destinationId: businesses.destinationId,
          categoryId: businesses.categoryId,
          destinationName: destinations.name,
          categoryName: businessCategories.name,
          createdAt: businesses.createdAt,
        })
        .from(businesses)
        .innerJoin(destinations, eq(businesses.destinationId, destinations.id))
        .innerJoin(businessCategories, eq(businesses.categoryId, businessCategories.id))
        .where(eq(businesses.ownerUid, uid))
        .orderBy(desc(businesses.createdAt));

      const enriched = await Promise.all(
        myBusinesses.map(async (biz) => {
          const bizServices = await db
            .select()
            .from(services)
            .where(eq(services.businessId, biz.id))
            .orderBy(asc(services.id));
          return { ...biz, services: bizServices };
        }),
      );

      return res.json({ businesses: enriched });
    } catch (error) {
      console.error('Owner businesses fetch failed:', error);
      return res.status(500).json({ error: 'Unable to load your business listings.' });
    }
  },
);

// GET /api/businesses/:slugOrId
router.get('/businesses/:slugOrId', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const param = cleanString(req.params.slugOrId, 120);
    const numericId = Number(param);
    const whereClause =
      Number.isInteger(numericId) && numericId > 0
        ? eq(businesses.id, numericId)
        : eq(businesses.slug, param);

    const rows = await db
      .select({
        id: businesses.id,
        ownerUid: businesses.ownerUid,
        name: businesses.name,
        slug: businesses.slug,
        shortSummary: businesses.shortSummary,
        description: businesses.description,
        address: businesses.address,
        latitude: businesses.latitude,
        longitude: businesses.longitude,
        contactEmail: businesses.contactEmail,
        contactPhone: businesses.contactPhone,
        coverImageUrl: businesses.coverImageUrl,
        basePrice: businesses.basePrice,
        priceUnit: businesses.priceUnit,
        approvalStatus: businesses.approvalStatus,
        isFeatured: businesses.isFeatured,
        averageRating: businesses.averageRating,
        reviewCount: businesses.reviewCount,
        destinationId: destinations.id,
        destinationName: destinations.name,
        destinationSlug: destinations.slug,
        destinationState: destinations.state,
        categoryId: businessCategories.id,
        categoryName: businessCategories.name,
        categorySlug: businessCategories.slug,
        ownerName: profiles.fullName,
        ownerBio: profiles.bio,
      })
      .from(businesses)
      .innerJoin(destinations, eq(businesses.destinationId, destinations.id))
      .innerJoin(businessCategories, eq(businesses.categoryId, businessCategories.id))
      .innerJoin(profiles, eq(businesses.ownerUid, profiles.uid))
      .where(whereClause)
      .limit(1);

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Business listing not found.' });
    }

    const biz = rows[0];
    const isOwnerOrAdmin =
      req.profile && (req.profile.uid === biz.ownerUid || req.profile.role === 'admin');

    if (biz.approvalStatus !== 'approved' && !isOwnerOrAdmin) {
      return res.status(404).json({ error: 'Business listing is not publicly available.' });
    }

    const [gallery, serviceList, reviewList] = await Promise.all([
      db
        .select()
        .from(businessImages)
        .where(eq(businessImages.businessId, biz.id))
        .orderBy(asc(businessImages.sortOrder)),
      db
        .select()
        .from(services)
        .where(and(eq(services.businessId, biz.id), eq(services.isActive, true)))
        .orderBy(asc(services.price)),
      db
        .select({
          id: reviews.id,
          rating: reviews.rating,
          title: reviews.title,
          comment: reviews.comment,
          ownerReply: reviews.ownerReply,
          isReported: reviews.isReported,
          createdAt: reviews.createdAt,
          touristName: profiles.fullName,
        })
        .from(reviews)
        .innerJoin(profiles, eq(reviews.touristUid, profiles.uid))
        .where(and(eq(reviews.businessId, biz.id), eq(reviews.moderationStatus, 'published')))
        .orderBy(desc(reviews.createdAt)),
    ]);

    return res.json({
      business: biz,
      images: gallery,
      services: serviceList,
      reviews: reviewList,
    });
  } catch (error) {
    console.error('Business detail fetch failed:', error);
    return res.status(500).json({ error: 'Unable to load business profile.' });
  }
});

// POST /api/businesses
router.post(
  '/businesses',
  requireAuth,
  requireRole('business_owner', 'admin'),
  async (req: AuthRequest, res) => {
    try {
      const name = cleanString(req.body.name, 140);
      const shortSummary = cleanString(req.body.shortSummary, 240);
      const description = cleanString(req.body.description, 2500);
      const address = cleanString(req.body.address, 250);
      const contactEmail = cleanString(req.body.contactEmail, 120) || req.profile!.email;
      const contactPhone = cleanString(req.body.contactPhone, 30);
      const destinationId = Number(req.body.destinationId);
      const categoryId = Number(req.body.categoryId);
      const basePrice = Math.max(0, Math.round(Number(req.body.basePrice) || 0));
      const priceUnit = cleanString(req.body.priceUnit, 20) || 'night';
      const coverImageUrl =
        cleanString(req.body.coverImageUrl, 400) || '/src/assets/images/hero_coorg_retreat_1794922011172.jpg';

      if (!name || !shortSummary || !description || !address || !destinationId || !categoryId || basePrice <= 0) {
        return res.status(400).json({ error: 'Please complete all required business fields and pricing.' });
      }

      const [dest] = await db.select().from(destinations).where(eq(destinations.id, destinationId)).limit(1);
      if (!dest) {
        return res.status(400).json({ error: 'Selected destination does not exist.' });
      }

      const latitude = Number.isFinite(Number(req.body.latitude))
        ? Number(req.body.latitude)
        : dest.latitude + (Math.random() - 0.5) * 0.03;
      const longitude = Number.isFinite(Number(req.body.longitude))
        ? Number(req.body.longitude)
        : dest.longitude + (Math.random() - 0.5) * 0.03;

      const approvalStatus = req.profile!.role === 'admin' ? 'approved' : 'pending';

      const [created] = await db
        .insert(businesses)
        .values({
          ownerUid: req.profile!.uid,
          destinationId,
          categoryId,
          name,
          slug: slugify(name),
          shortSummary,
          description,
          address,
          latitude,
          longitude,
          contactEmail,
          contactPhone: contactPhone || req.profile!.phone || '+91 90000 00000',
          coverImageUrl,
          basePrice,
          priceUnit,
          approvalStatus,
        })
        .returning();

      await db.insert(businessImages).values({
        businessId: created.id,
        imageUrl: coverImageUrl,
        caption: `${name} primary view`,
        sortOrder: 0,
      });

      const initialServiceTitle = cleanString(req.body.initialServiceTitle, 140) || `Standard ${name} Booking`;
      await db.insert(services).values({
        businessId: created.id,
        title: initialServiceTitle,
        description: shortSummary,
        price: basePrice,
        priceUnit,
        durationLabel: priceUnit === 'night' ? 'Per Night' : priceUnit === 'day' ? 'Full Day' : 'Per Session',
        maxGuests: Math.max(1, Number(req.body.maxGuests) || 4),
        isActive: true,
      });

      return res.status(201).json({ business: created });
    } catch (error) {
      console.error('Create business failed:', error);
      return res.status(500).json({ error: 'Unable to create business listing.' });
    }
  },
);

// PUT /api/businesses/:id
router.put(
  '/businesses/:id',
  requireAuth,
  requireRole('business_owner', 'admin'),
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      const [existing] = await db.select().from(businesses).where(eq(businesses.id, id)).limit(1);
      if (!existing) return res.status(404).json({ error: 'Business not found.' });

      if (existing.ownerUid !== req.profile!.uid && req.profile!.role !== 'admin') {
        return res.status(403).json({ error: 'You do not have permission to edit this business.' });
      }

      const [updated] = await db
        .update(businesses)
        .set({
          name: cleanString(req.body.name, 140) || existing.name,
          shortSummary: cleanString(req.body.shortSummary, 240) || existing.shortSummary,
          description: cleanString(req.body.description, 2500) || existing.description,
          address: cleanString(req.body.address, 250) || existing.address,
          contactPhone: cleanString(req.body.contactPhone, 30) || existing.contactPhone,
          contactEmail: cleanString(req.body.contactEmail, 120) || existing.contactEmail,
          basePrice:
            Number(req.body.basePrice) > 0 ? Math.round(Number(req.body.basePrice)) : existing.basePrice,
          priceUnit: cleanString(req.body.priceUnit, 20) || existing.priceUnit,
          coverImageUrl: cleanString(req.body.coverImageUrl, 400) || existing.coverImageUrl,
          updatedAt: new Date(),
        })
        .where(eq(businesses.id, id))
        .returning();

      return res.json({ business: updated });
    } catch (error) {
      console.error('Update business failed:', error);
      return res.status(500).json({ error: 'Unable to update business.' });
    }
  },
);

// POST /api/businesses/:id/images
router.post(
  '/businesses/:id/images',
  requireAuth,
  requireRole('business_owner', 'admin'),
  async (req: AuthRequest, res) => {
    try {
      const businessId = Number(req.params.id);
      const [existing] = await db.select().from(businesses).where(eq(businesses.id, businessId)).limit(1);
      if (!existing) return res.status(404).json({ error: 'Business not found.' });
      if (existing.ownerUid !== req.profile!.uid && req.profile!.role !== 'admin') {
        return res.status(403).json({ error: 'Forbidden.' });
      }

      const imageUrl = cleanString(req.body.imageUrl, 500);
      const caption = cleanString(req.body.caption, 140);
      if (!imageUrl || (!imageUrl.startsWith('/src/assets/') && !imageUrl.startsWith('https://'))) {
        return res.status(400).json({ error: 'Provide a valid asset or HTTPS image URL.' });
      }

      const [added] = await db
        .insert(businessImages)
        .values({ businessId, imageUrl, caption: caption || null, sortOrder: 1 })
        .returning();

      return res.status(201).json({ image: added });
    } catch (error) {
      console.error('Add business image failed:', error);
      return res.status(500).json({ error: 'Unable to add gallery image.' });
    }
  },
);

// POST /api/services
router.post(
  '/services',
  requireAuth,
  requireRole('business_owner', 'admin'),
  async (req: AuthRequest, res) => {
    try {
      const businessId = Number(req.body.businessId);
      const [biz] = await db.select().from(businesses).where(eq(businesses.id, businessId)).limit(1);
      if (!biz) return res.status(404).json({ error: 'Business not found.' });
      if (biz.ownerUid !== req.profile!.uid && req.profile!.role !== 'admin') {
        return res.status(403).json({ error: 'Forbidden.' });
      }

      const title = cleanString(req.body.title, 140);
      const description = cleanString(req.body.description, 500);
      const price = Math.max(0, Math.round(Number(req.body.price) || 0));
      const priceUnit = cleanString(req.body.priceUnit, 20) || biz.priceUnit;
      const durationLabel = cleanString(req.body.durationLabel, 40) || 'Per Session';
      const maxGuests = Math.max(1, Math.min(30, Number(req.body.maxGuests) || 4));

      if (!title || !description || price <= 0) {
        return res.status(400).json({ error: 'Title, description, and positive price are required.' });
      }

      const [created] = await db
        .insert(services)
        .values({
          businessId,
          title,
          description,
          price,
          priceUnit,
          durationLabel,
          maxGuests,
          isActive: true,
        })
        .returning();

      return res.status(201).json({ service: created });
    } catch (error) {
      console.error('Create service failed:', error);
      return res.status(500).json({ error: 'Unable to add service.' });
    }
  },
);

// PUT /api/services/:id
router.put(
  '/services/:id',
  requireAuth,
  requireRole('business_owner', 'admin'),
  async (req: AuthRequest, res) => {
    try {
      const serviceId = Number(req.params.id);
      const [svc] = await db.select().from(services).where(eq(services.id, serviceId)).limit(1);
      if (!svc) return res.status(404).json({ error: 'Service not found.' });

      const [biz] = await db.select().from(businesses).where(eq(businesses.id, svc.businessId)).limit(1);
      if (!biz || (biz.ownerUid !== req.profile!.uid && req.profile!.role !== 'admin')) {
        return res.status(403).json({ error: 'Forbidden.' });
      }

      const [updated] = await db
        .update(services)
        .set({
          title: cleanString(req.body.title, 140) || svc.title,
          description: cleanString(req.body.description, 500) || svc.description,
          price: Number(req.body.price) > 0 ? Math.round(Number(req.body.price)) : svc.price,
          durationLabel: cleanString(req.body.durationLabel, 40) || svc.durationLabel,
          maxGuests: Number(req.body.maxGuests) > 0 ? Number(req.body.maxGuests) : svc.maxGuests,
          isActive: typeof req.body.isActive === 'boolean' ? req.body.isActive : svc.isActive,
          updatedAt: new Date(),
        })
        .where(eq(services.id, serviceId))
        .returning();

      return res.json({ service: updated });
    } catch (error) {
      console.error('Update service failed:', error);
      return res.status(500).json({ error: 'Unable to update service.' });
    }
  },
);

// GET /api/availability?serviceId=...&startDate=...&endDate=...
router.get('/availability', async (req, res) => {
  try {
    const serviceId = Number(req.query.serviceId);
    const startDate = cleanString(req.query.startDate, 20);
    const endDate = cleanString(req.query.endDate, 20) || startDate;

    if (!serviceId || !isValidIsoDate(startDate) || !isValidIsoDate(endDate) || endDate < startDate) {
      return res.status(400).json({ error: 'Valid serviceId, startDate, and endDate are required.' });
    }

    const dates = expandDateRange(startDate, endDate);
    const blockedRows = await db
      .select()
      .from(availability)
      .where(and(eq(availability.serviceId, serviceId), eq(availability.isBlocked, true)));

    const blockedSet = new Set(blockedRows.map((r) => r.date));
    const blockedDates = dates.filter((d) => blockedSet.has(d));

    const confirmedBookings = await db
      .select({ startDate: bookings.startDate, endDate: bookings.endDate })
      .from(bookings)
      .where(and(eq(bookings.serviceId, serviceId), eq(bookings.status, 'Confirmed')));

    const conflictingDates = dates.filter((d) =>
      confirmedBookings.some((b) => datesOverlap(d, d, b.startDate, b.endDate)),
    );

    const available = blockedDates.length === 0 && conflictingDates.length === 0;
    return res.json({
      available,
      blockedDates,
      conflictingDates,
      reason: available
        ? undefined
        : blockedDates.length > 0
          ? `Host has marked ${blockedDates.join(', ')} unavailable.`
          : `Dates overlap an existing confirmed booking (${conflictingDates.join(', ')}).`,
    });
  } catch (error) {
    console.error('Availability check failed:', error);
    return res.status(500).json({ error: 'Unable to verify availability.' });
  }
});

// GET /api/availability/service/:serviceId
router.get('/availability/service/:serviceId', async (req, res) => {
  try {
    const serviceId = Number(req.params.serviceId);
    const [blocked, confirmed] = await Promise.all([
      db
        .select()
        .from(availability)
        .where(and(eq(availability.serviceId, serviceId), eq(availability.isBlocked, true)))
        .orderBy(asc(availability.date)),
      db
        .select({ id: bookings.id, startDate: bookings.startDate, endDate: bookings.endDate })
        .from(bookings)
        .where(and(eq(bookings.serviceId, serviceId), eq(bookings.status, 'Confirmed'))),
    ]);

    return res.json({ blockedDates: blocked, confirmedRanges: confirmed });
  } catch (error) {
    console.error('Service availability fetch failed:', error);
    return res.status(500).json({ error: 'Unable to load service schedule.' });
  }
});

// POST /api/availability/toggle
router.post(
  '/availability/toggle',
  requireAuth,
  requireRole('business_owner', 'admin'),
  async (req: AuthRequest, res) => {
    try {
      const serviceId = Number(req.body.serviceId);
      const date = cleanString(req.body.date, 20);
      const isBlocked = Boolean(req.body.isBlocked);
      const note = cleanString(req.body.note, 140);

      if (!serviceId || !isValidIsoDate(date)) {
        return res.status(400).json({ error: 'Valid serviceId and YYYY-MM-DD date are required.' });
      }

      const [svc] = await db.select().from(services).where(eq(services.id, serviceId)).limit(1);
      if (!svc) return res.status(404).json({ error: 'Service not found.' });
      const [biz] = await db.select().from(businesses).where(eq(businesses.id, svc.businessId)).limit(1);
      if (!biz || (biz.ownerUid !== req.profile!.uid && req.profile!.role !== 'admin')) {
        return res.status(403).json({ error: 'Forbidden.' });
      }

      const [row] = await db
        .insert(availability)
        .values({
          serviceId,
          date,
          isBlocked,
          availableSlots: isBlocked ? 0 : 1,
          note: note || null,
        })
        .onConflictDoUpdate({
          target: [availability.serviceId, availability.date],
          set: {
            isBlocked,
            availableSlots: isBlocked ? 0 : 1,
            note: note || null,
          },
        })
        .returning();

      return res.json({ availability: row });
    } catch (error) {
      console.error('Availability toggle failed:', error);
      return res.status(500).json({ error: 'Unable to update availability.' });
    }
  },
);

export default router;
