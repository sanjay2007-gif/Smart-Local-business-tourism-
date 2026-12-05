import { eq, desc } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  bookings,
  businessCategories,
  businesses,
  destinations,
  favourites,
  profiles,
} from '../../db/schema.ts';

export interface RecommendedBusiness {
  id: number;
  name: string;
  slug: string;
  shortSummary: string;
  coverImageUrl: string;
  basePrice: number;
  priceUnit: string;
  averageRating: number;
  reviewCount: number;
  destinationName: string;
  destinationSlug: string;
  categoryName: string;
  categorySlug: string;
  latitude: number;
  longitude: number;
  reason: string;
  score: number;
}

/**
 * Rule-based personalized recommendation engine.
 * Designed behind a clean service interface so an ML ranking model
 * can replace or augment `scoreBusiness` in future iterations.
 */
export async function getPersonalizedRecommendations(
  userUid?: string,
  limit = 6,
): Promise<RecommendedBusiness[]> {
  try {
    const approvedRows = await db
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
        isFeatured: businesses.isFeatured,
        destinationId: businesses.destinationId,
        categoryId: businesses.categoryId,
        latitude: businesses.latitude,
        longitude: businesses.longitude,
        destinationName: destinations.name,
        destinationSlug: destinations.slug,
        destinationRegion: destinations.region,
        categoryName: businessCategories.name,
        categorySlug: businessCategories.slug,
      })
      .from(businesses)
      .innerJoin(destinations, eq(businesses.destinationId, destinations.id))
      .innerJoin(businessCategories, eq(businesses.categoryId, businessCategories.id))
      .where(eq(businesses.approvalStatus, 'approved'))
      .orderBy(desc(businesses.averageRating));

    const favCategoryIds = new Set<number>();
    const bookedDestinationIds = new Set<number>();
    const favBusinessIds = new Set<number>();
    let preferredRegion: string | null = null;

    if (userUid) {
      const [userRow] = await db
        .select({ preferredRegion: profiles.preferredRegion })
        .from(profiles)
        .where(eq(profiles.uid, userUid))
        .limit(1);

      preferredRegion = userRow?.preferredRegion ?? null;

      const userFavs = await db
        .select({
          businessId: favourites.businessId,
          categoryId: businesses.categoryId,
        })
        .from(favourites)
        .innerJoin(businesses, eq(favourites.businessId, businesses.id))
        .where(eq(favourites.userUid, userUid));

      for (const f of userFavs) {
        favBusinessIds.add(f.businessId);
        favCategoryIds.add(f.categoryId);
      }

      const userBookings = await db
        .select({
          destinationId: businesses.destinationId,
          categoryId: businesses.categoryId,
        })
        .from(bookings)
        .innerJoin(businesses, eq(bookings.businessId, businesses.id))
        .where(eq(bookings.touristUid, userUid));

      for (const b of userBookings) {
        bookedDestinationIds.add(b.destinationId);
        favCategoryIds.add(b.categoryId);
      }
    }

    const scored = approvedRows.map((row) => {
      let score = row.averageRating * 15 + Math.min(row.reviewCount, 10) * 2;
      let reason = row.isFeatured
        ? `Popular host in ${row.destinationName}`
        : `Well-reviewed ${row.categoryName.toLowerCase()} in ${row.destinationName}`;

      if (row.isFeatured) score += 10;

      if (userUid) {
        if (preferredRegion && row.destinationRegion.toLowerCase() === preferredRegion.toLowerCase()) {
          score += 22;
          reason = `In your preferred region (${row.destinationRegion})`;
        }
        if (favCategoryIds.has(row.categoryId) && !favBusinessIds.has(row.id)) {
          score += 18;
          reason = `Similar to ${row.categoryName.toLowerCase()} you saved`;
        }
        if (bookedDestinationIds.has(row.destinationId)) {
          score += 12;
          reason = `Near your trips in ${row.destinationName}`;
        }
      }

      return {
        id: row.id,
        name: row.name,
        slug: row.slug,
        shortSummary: row.shortSummary,
        coverImageUrl: row.coverImageUrl,
        basePrice: row.basePrice,
        priceUnit: row.priceUnit,
        averageRating: Number(row.averageRating.toFixed(1)),
        reviewCount: row.reviewCount,
        destinationName: row.destinationName,
        destinationSlug: row.destinationSlug,
        categoryName: row.categoryName,
        categorySlug: row.categorySlug,
        latitude: row.latitude,
        longitude: row.longitude,
        reason,
        score,
      };
    });

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, limit);
  } catch (error) {
    console.error('Recommendation engine error:', error);
    throw new Error('Failed to generate recommendations.', { cause: error });
  }
}
