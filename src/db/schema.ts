import { relations } from 'drizzle-orm';
import {
  boolean,
  doublePrecision,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const profiles = pgTable('profiles', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  fullName: text('full_name').notNull(),
  avatarUrl: text('avatar_url'),
  phone: text('phone'),
  bio: text('bio'),
  preferredRegion: text('preferred_region'),
  role: text('role').notNull().default('tourist'), // 'tourist' | 'business_owner' | 'admin'
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const destinations = pgTable('destinations', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  state: text('state').notNull(),
  region: text('region').notNull(),
  tagline: text('tagline').notNull(),
  description: text('description').notNull(),
  imageUrl: text('image_url').notNull(),
  bestSeason: text('best_season').notNull(),
  latitude: doublePrecision('latitude').notNull(),
  longitude: doublePrecision('longitude').notNull(),
  attractions: jsonb('attractions').$type<string[]>().notNull().default([]),
  isFeatured: boolean('is_featured').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const businessCategories = pgTable('business_categories', {
  id: serial('id').primaryKey(),
  name: text('name').notNull().unique(),
  slug: text('slug').notNull().unique(),
  description: text('description').notNull(),
  iconName: text('icon_name').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const businesses = pgTable('businesses', {
  id: serial('id').primaryKey(),
  ownerUid: text('owner_uid')
    .notNull()
    .references(() => profiles.uid),
  destinationId: integer('destination_id')
    .notNull()
    .references(() => destinations.id),
  categoryId: integer('category_id')
    .notNull()
    .references(() => businessCategories.id),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  shortSummary: text('short_summary').notNull(),
  description: text('description').notNull(),
  address: text('address').notNull(),
  latitude: doublePrecision('latitude').notNull(),
  longitude: doublePrecision('longitude').notNull(),
  contactEmail: text('contact_email').notNull(),
  contactPhone: text('contact_phone').notNull(),
  coverImageUrl: text('cover_image_url').notNull(),
  basePrice: integer('base_price').notNull(),
  priceUnit: text('price_unit').notNull().default('night'),
  approvalStatus: text('approval_status').notNull().default('pending'), // 'pending' | 'approved' | 'rejected'
  rejectionReason: text('rejection_reason'),
  isFeatured: boolean('is_featured').notNull().default(false),
  averageRating: doublePrecision('average_rating').notNull().default(0),
  reviewCount: integer('review_count').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const businessImages = pgTable('business_images', {
  id: serial('id').primaryKey(),
  businessId: integer('business_id')
    .notNull()
    .references(() => businesses.id, { onDelete: 'cascade' }),
  imageUrl: text('image_url').notNull(),
  caption: text('caption'),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const services = pgTable('services', {
  id: serial('id').primaryKey(),
  businessId: integer('business_id')
    .notNull()
    .references(() => businesses.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  description: text('description').notNull(),
  price: integer('price').notNull(),
  priceUnit: text('price_unit').notNull().default('night'),
  durationLabel: text('duration_label').notNull().default('Per Night'),
  maxGuests: integer('max_guests').notNull().default(4),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const availability = pgTable(
  'availability',
  {
    id: serial('id').primaryKey(),
    serviceId: integer('service_id')
      .notNull()
      .references(() => services.id, { onDelete: 'cascade' }),
    date: text('date').notNull(), // YYYY-MM-DD
    isBlocked: boolean('is_blocked').notNull().default(false),
    availableSlots: integer('available_slots').notNull().default(1),
    note: text('note'),
  },
  (table) => [uniqueIndex('availability_service_date_idx').on(table.serviceId, table.date)],
);

export const bookings = pgTable('bookings', {
  id: serial('id').primaryKey(),
  bookingCode: text('booking_code').notNull().unique(),
  touristUid: text('tourist_uid')
    .notNull()
    .references(() => profiles.uid),
  businessId: integer('business_id')
    .notNull()
    .references(() => businesses.id),
  serviceId: integer('service_id')
    .notNull()
    .references(() => services.id),
  startDate: text('start_date').notNull(), // YYYY-MM-DD
  endDate: text('end_date').notNull(), // YYYY-MM-DD
  guests: integer('guests').notNull().default(1),
  totalPrice: integer('total_price').notNull(),
  specialRequests: text('special_requests'),
  contactName: text('contact_name').notNull(),
  contactPhone: text('contact_phone').notNull(),
  status: text('status').notNull().default('Pending'), // 'Pending' | 'Confirmed' | 'Rejected' | 'Cancelled' | 'Completed'
  ownerNote: text('owner_note'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const reviews = pgTable('reviews', {
  id: serial('id').primaryKey(),
  bookingId: integer('booking_id')
    .notNull()
    .unique()
    .references(() => bookings.id),
  businessId: integer('business_id')
    .notNull()
    .references(() => businesses.id),
  touristUid: text('tourist_uid')
    .notNull()
    .references(() => profiles.uid),
  rating: integer('rating').notNull(),
  title: text('title').notNull(),
  comment: text('comment').notNull(),
  ownerReply: text('owner_reply'),
  isReported: boolean('is_reported').notNull().default(false),
  reportReason: text('report_reason'),
  moderationStatus: text('moderation_status').notNull().default('published'), // 'published' | 'hidden'
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const favourites = pgTable(
  'favourites',
  {
    id: serial('id').primaryKey(),
    userUid: text('user_uid')
      .notNull()
      .references(() => profiles.uid, { onDelete: 'cascade' }),
    businessId: integer('business_id')
      .notNull()
      .references(() => businesses.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('favourites_user_business_idx').on(table.userUid, table.businessId)],
);

export const itineraries = pgTable('itineraries', {
  id: serial('id').primaryKey(),
  userUid: text('user_uid')
    .notNull()
    .references(() => profiles.uid, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  destinationId: integer('destination_id').references(() => destinations.id, {
    onDelete: 'set null',
  }),
  startDate: text('start_date'),
  endDate: text('end_date'),
  notes: text('notes'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const itineraryItems = pgTable('itinerary_items', {
  id: serial('id').primaryKey(),
  itineraryId: integer('itinerary_id')
    .notNull()
    .references(() => itineraries.id, { onDelete: 'cascade' }),
  dayNumber: integer('day_number').notNull().default(1),
  sortOrder: integer('sort_order').notNull().default(0),
  timeSlot: text('time_slot').notNull().default('09:00'),
  title: text('title').notNull(),
  category: text('category').notNull().default('Experience'),
  businessId: integer('business_id').references(() => businesses.id, { onDelete: 'set null' }),
  notes: text('notes'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const notifications = pgTable('notifications', {
  id: serial('id').primaryKey(),
  userUid: text('user_uid')
    .notNull()
    .references(() => profiles.uid, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  message: text('message').notNull(),
  type: text('type').notNull().default('booking'),
  relatedId: integer('related_id'),
  isRead: boolean('is_read').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const payments = pgTable('payments', {
  id: serial('id').primaryKey(),
  bookingId: integer('booking_id')
    .notNull()
    .unique()
    .references(() => bookings.id),
  amount: integer('amount').notNull(),
  currency: text('currency').notNull().default('INR'),
  method: text('method').notNull().default('pay_at_property'),
  status: text('status').notNull().default('pending'), // 'pending' | 'paid' | 'refunded'
  transactionRef: text('transaction_ref'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Relations
export const profilesRelations = relations(profiles, ({ many }) => ({
  businesses: many(businesses),
  bookings: many(bookings),
  reviews: many(reviews),
  favourites: many(favourites),
  itineraries: many(itineraries),
  notifications: many(notifications),
}));

export const destinationsRelations = relations(destinations, ({ many }) => ({
  businesses: many(businesses),
  itineraries: many(itineraries),
}));

export const businessCategoriesRelations = relations(businessCategories, ({ many }) => ({
  businesses: many(businesses),
}));

export const businessesRelations = relations(businesses, ({ one, many }) => ({
  owner: one(profiles, {
    fields: [businesses.ownerUid],
    references: [profiles.uid],
  }),
  destination: one(destinations, {
    fields: [businesses.destinationId],
    references: [destinations.id],
  }),
  category: one(businessCategories, {
    fields: [businesses.categoryId],
    references: [businessCategories.id],
  }),
  images: many(businessImages),
  services: many(services),
  bookings: many(bookings),
  reviews: many(reviews),
}));

export const servicesRelations = relations(services, ({ one, many }) => ({
  business: one(businesses, {
    fields: [services.businessId],
    references: [businesses.id],
  }),
  availability: many(availability),
  bookings: many(bookings),
}));

export const bookingsRelations = relations(bookings, ({ one }) => ({
  tourist: one(profiles, {
    fields: [bookings.touristUid],
    references: [profiles.uid],
  }),
  business: one(businesses, {
    fields: [bookings.businessId],
    references: [businesses.id],
  }),
  service: one(services, {
    fields: [bookings.serviceId],
    references: [services.id],
  }),
  review: one(reviews, {
    fields: [bookings.id],
    references: [reviews.bookingId],
  }),
  payment: one(payments, {
    fields: [bookings.id],
    references: [payments.bookingId],
  }),
}));

export const itinerariesRelations = relations(itineraries, ({ one, many }) => ({
  user: one(profiles, {
    fields: [itineraries.userUid],
    references: [profiles.uid],
  }),
  destination: one(destinations, {
    fields: [itineraries.destinationId],
    references: [destinations.id],
  }),
  items: many(itineraryItems),
}));

export const itineraryItemsRelations = relations(itineraryItems, ({ one }) => ({
  itinerary: one(itineraries, {
    fields: [itineraryItems.itineraryId],
    references: [itineraries.id],
  }),
  business: one(businesses, {
    fields: [itineraryItems.businessId],
    references: [businesses.id],
  }),
}));
