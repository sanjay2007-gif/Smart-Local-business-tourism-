import { Router } from 'express';
import { and, desc, eq } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  availability,
  bookings,
  businesses,
  payments,
  reviews,
  services,
} from '../../db/schema.ts';
import { type AuthRequest, requireAuth, requireRole } from '../../middleware/auth.ts';
import { createNotification } from '../services/notificationService.ts';
import {
  calculateUnits,
  cleanString,
  datesOverlap,
  expandDateRange,
  generateBookingCode,
  isValidIsoDate,
} from '../utils/sanitize.ts';

const router = Router();

// POST /api/bookings
router.post('/bookings', requireAuth, async (req: AuthRequest, res) => {
  try {
    const touristUid = req.profile!.uid;
    const serviceId = Number(req.body.serviceId);
    const startDate = cleanString(req.body.startDate, 20);
    const endDate = cleanString(req.body.endDate, 20) || startDate;
    const guests = Math.max(1, Number(req.body.guests) || 1);
    const contactName = cleanString(req.body.contactName, 120) || req.profile!.fullName;
    const contactPhone = cleanString(req.body.contactPhone, 30) || req.profile!.phone || '';
    const specialRequests = cleanString(req.body.specialRequests, 500);

    if (!serviceId || !isValidIsoDate(startDate) || !isValidIsoDate(endDate) || endDate < startDate) {
      return res.status(400).json({ error: 'Please select valid check-in and check-out dates.' });
    }
    if (!contactName || !contactPhone) {
      return res.status(400).json({ error: 'Contact name and phone number are required.' });
    }

    const txResult = await db.transaction(async (tx) => {
      const [svc] = await tx.select().from(services).where(eq(services.id, serviceId)).limit(1);
      if (!svc || !svc.isActive) {
        return { ok: false as const, errorStatus: 404, error: 'Selected service is no longer active.' };
      }
      if (guests > svc.maxGuests) {
        return { ok: false as const, errorStatus: 400, error: `Maximum ${svc.maxGuests} guests permitted for this service.` };
      }

      const [biz] = await tx.select().from(businesses).where(eq(businesses.id, svc.businessId)).limit(1);
      if (!biz || biz.approvalStatus !== 'approved') {
        return { ok: false as const, errorStatus: 404, error: 'This business is not currently accepting bookings.' };
      }

      const requestedDates = expandDateRange(startDate, endDate);
      const blockedRows = await tx
        .select()
        .from(availability)
        .where(and(eq(availability.serviceId, serviceId), eq(availability.isBlocked, true)));

      const blockedSet = new Set(blockedRows.map((b) => b.date));
      const blockedHit = requestedDates.find((d) => blockedSet.has(d));
      if (blockedHit) {
        return { ok: false as const, errorStatus: 409, error: `Date ${blockedHit} is blocked by the host.` };
      }

      const existingConfirmed = await tx
        .select()
        .from(bookings)
        .where(and(eq(bookings.serviceId, serviceId), eq(bookings.status, 'Confirmed')));

      const conflict = existingConfirmed.find((b) =>
        datesOverlap(startDate, endDate, b.startDate, b.endDate),
      );
      if (conflict) {
        return {
          ok: false as const,
          errorStatus: 409,
          error: `Selected dates overlap an existing confirmed booking (${conflict.startDate} to ${conflict.endDate}).`,
        };
      }

      const units = calculateUnits(startDate, endDate, svc.priceUnit, guests);
      const totalPrice = svc.price * units;

      const [created] = await tx
        .insert(bookings)
        .values({
          bookingCode: generateBookingCode(),
          touristUid,
          businessId: biz.id,
          serviceId: svc.id,
          startDate,
          endDate,
          guests,
          totalPrice,
          specialRequests: specialRequests || null,
          contactName,
          contactPhone,
          status: 'Pending',
        })
        .returning();

      await tx.insert(payments).values({
        bookingId: created.id,
        amount: totalPrice,
        currency: 'INR',
        method: 'pay_at_property',
        status: 'pending',
        transactionRef: `PAY-${created.bookingCode}`,
      });

      return { ok: true as const, booking: created, business: biz, service: svc };
    });

    if (!txResult.ok) {
      return res.status(txResult.errorStatus).json({ error: txResult.error });
    }

    await createNotification({
      userUid: txResult.business.ownerUid,
      title: `New booking request · ${txResult.booking.bookingCode}`,
      message: `${contactName} requested ${txResult.service.title} (${startDate} to ${endDate}) for ₹${txResult.booking.totalPrice.toLocaleString('en-IN')}.`,
      type: 'booking',
      relatedId: txResult.booking.id,
    });

    return res.status(201).json({ booking: txResult.booking });
  } catch (error) {
    console.error('Create booking failed:', error);
    return res.status(500).json({ error: 'Unable to submit booking request.' });
  }
});

// GET /api/bookings/my
router.get('/bookings/my', requireAuth, async (req: AuthRequest, res) => {
  try {
    const rows = await db
      .select({
        id: bookings.id,
        bookingCode: bookings.bookingCode,
        businessId: bookings.businessId,
        serviceId: bookings.serviceId,
        startDate: bookings.startDate,
        endDate: bookings.endDate,
        guests: bookings.guests,
        totalPrice: bookings.totalPrice,
        specialRequests: bookings.specialRequests,
        status: bookings.status,
        ownerNote: bookings.ownerNote,
        createdAt: bookings.createdAt,
        businessName: businesses.name,
        businessSlug: businesses.slug,
        businessImage: businesses.coverImageUrl,
        serviceTitle: services.title,
        servicePriceUnit: services.priceUnit,
        reviewId: reviews.id,
      })
      .from(bookings)
      .innerJoin(businesses, eq(bookings.businessId, businesses.id))
      .innerJoin(services, eq(bookings.serviceId, services.id))
      .leftJoin(reviews, eq(reviews.bookingId, bookings.id))
      .where(eq(bookings.touristUid, req.profile!.uid))
      .orderBy(desc(bookings.createdAt));

    return res.json({
      bookings: rows.map((r) => ({
        ...r,
        hasReview: Boolean(r.reviewId),
      })),
    });
  } catch (error) {
    console.error('Fetch tourist bookings failed:', error);
    return res.status(500).json({ error: 'Unable to load your bookings.' });
  }
});

// GET /api/bookings/owner
router.get(
  '/bookings/owner',
  requireAuth,
  requireRole('business_owner', 'admin'),
  async (req: AuthRequest, res) => {
    try {
      const rows = await db
        .select({
          id: bookings.id,
          bookingCode: bookings.bookingCode,
          touristUid: bookings.touristUid,
          businessId: bookings.businessId,
          serviceId: bookings.serviceId,
          startDate: bookings.startDate,
          endDate: bookings.endDate,
          guests: bookings.guests,
          totalPrice: bookings.totalPrice,
          specialRequests: bookings.specialRequests,
          contactName: bookings.contactName,
          contactPhone: bookings.contactPhone,
          status: bookings.status,
          ownerNote: bookings.ownerNote,
          createdAt: bookings.createdAt,
          businessName: businesses.name,
          businessSlug: businesses.slug,
          serviceTitle: services.title,
        })
        .from(bookings)
        .innerJoin(businesses, eq(bookings.businessId, businesses.id))
        .innerJoin(services, eq(bookings.serviceId, services.id))
        .where(eq(businesses.ownerUid, req.profile!.uid))
        .orderBy(desc(bookings.createdAt));

      return res.json({ bookings: rows });
    } catch (error) {
      console.error('Fetch owner bookings failed:', error);
      return res.status(500).json({ error: 'Unable to load business bookings.' });
    }
  },
);

// PATCH /api/bookings/:id/status
router.patch('/bookings/:id/status', requireAuth, async (req: AuthRequest, res) => {
  try {
    const bookingId = Number(req.params.id);
    const nextStatus = cleanString(req.body.status, 30);
    const ownerNote = cleanString(req.body.ownerNote, 300);
    const allowedStatuses = ['Confirmed', 'Rejected', 'Cancelled', 'Completed'];

    if (!allowedStatuses.includes(nextStatus)) {
      return res.status(400).json({ error: 'Invalid booking status transition.' });
    }

    const txResult = await db.transaction(async (tx) => {
      const [booking] = await tx.select().from(bookings).where(eq(bookings.id, bookingId)).limit(1);
      if (!booking) return { ok: false as const, errorStatus: 404, error: 'Booking not found.' };

      const [biz] = await tx.select().from(businesses).where(eq(businesses.id, booking.businessId)).limit(1);
      if (!biz) return { ok: false as const, errorStatus: 404, error: 'Associated business not found.' };

      const isTourist = booking.touristUid === req.profile!.uid;
      const isOwner = biz.ownerUid === req.profile!.uid;
      const isAdmin = req.profile!.role === 'admin';

      if (nextStatus === 'Cancelled') {
        if (!isTourist && !isAdmin) {
          return { ok: false as const, errorStatus: 403, error: 'Only the booking guest or admin can cancel this booking.' };
        }
        if (!['Pending', 'Confirmed'].includes(booking.status)) {
          return { ok: false as const, errorStatus: 400, error: `Cannot cancel a booking that is already ${booking.status}.` };
        }
      } else {
        if (!isOwner && !isAdmin) {
          return { ok: false as const, errorStatus: 403, error: 'Only the business owner can update this booking status.' };
        }
      }

      if (nextStatus === 'Confirmed') {
        if (booking.status !== 'Pending') {
          return { ok: false as const, errorStatus: 400, error: 'Only Pending bookings can be confirmed.' };
        }
        const dates = expandDateRange(booking.startDate, booking.endDate);
        const blockedRows = await tx
          .select()
          .from(availability)
          .where(and(eq(availability.serviceId, booking.serviceId), eq(availability.isBlocked, true)));
        const blockedSet = new Set(blockedRows.map((b) => b.date));
        if (dates.some((d) => blockedSet.has(d))) {
          return { ok: false as const, errorStatus: 409, error: 'Cannot confirm: one or more dates are blocked.' };
        }

        const otherConfirmed = await tx
          .select()
          .from(bookings)
          .where(and(eq(bookings.serviceId, booking.serviceId), eq(bookings.status, 'Confirmed')));
        const overlap = otherConfirmed.find(
          (other) =>
            other.id !== booking.id &&
            datesOverlap(booking.startDate, booking.endDate, other.startDate, other.endDate),
        );
        if (overlap) {
          return {
            ok: false as const,
            errorStatus: 409,
            error: `Cannot confirm: overlaps confirmed booking ${overlap.bookingCode}.`,
          };
        }
      }

      if (nextStatus === 'Completed' && booking.status !== 'Confirmed') {
        return { ok: false as const, errorStatus: 400, error: 'Only Confirmed bookings can be marked Completed.' };
      }

      const [updated] = await tx
        .update(bookings)
        .set({
          status: nextStatus,
          ownerNote: ownerNote || booking.ownerNote,
          updatedAt: new Date(),
        })
        .where(eq(bookings.id, bookingId))
        .returning();

      if (nextStatus === 'Completed') {
        await tx
          .update(payments)
          .set({ status: 'paid' })
          .where(eq(payments.bookingId, bookingId));
      } else if (nextStatus === 'Cancelled') {
        await tx
          .update(payments)
          .set({ status: 'refunded' })
          .where(and(eq(payments.bookingId, bookingId), eq(payments.status, 'paid')));
      }

      return { ok: true as const, booking: updated, business: biz };
    });

    if (!txResult.ok) {
      return res.status(txResult.errorStatus).json({ error: txResult.error });
    }

    if (nextStatus === 'Cancelled') {
      await createNotification({
        userUid: txResult.business.ownerUid,
        title: `Booking cancelled · ${txResult.booking.bookingCode}`,
        message: `Guest cancelled booking for ${txResult.booking.startDate} to ${txResult.booking.endDate}.`,
        type: 'booking',
        relatedId: txResult.booking.id,
      });
    } else {
      await createNotification({
        userUid: txResult.booking.touristUid,
        title: `Booking ${nextStatus} · ${txResult.booking.bookingCode}`,
        message: `${txResult.business.name} updated your booking status to ${nextStatus}.`,
        type: 'booking',
        relatedId: txResult.booking.id,
      });
    }

    return res.json({ booking: txResult.booking });
  } catch (error) {
    console.error('Update booking status failed:', error);
    return res.status(500).json({ error: 'Unable to update booking status.' });
  }
});

export default router;
