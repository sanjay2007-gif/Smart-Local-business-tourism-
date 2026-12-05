# TourNest — Smart Local Tourism Business Portal

A full-stack local tourism marketplace and itinerary platform connecting travelers directly with verified family-run homestays, mountain naturalists, artisan guilds, and regional kitchens across India.

---

## Feature Implementation Status

### Implemented
- **Authentication & Role-Based Access Control (RBAC)**: Google Sign-In via Firebase Authentication (`signInWithPopup`) with backend `firebase-admin` ID token verification and PostgreSQL profile synchronization (`tourist`, `business_owner`, `admin`).
- **Editorial Homepage & Destination Discovery**: Curated India heritage and eco-retreat destinations (Coorg, Ladakh, Hampi, Wayanad, Spiti Valley), attractions, seasonal guidance, and region filtering.
- **Search, Filtering & Leaflet OpenStreetMap Integration**: Keyword search, category/destination/budget/rating filters, sorting, and split-view interactive OpenStreetMap pins with directions links.
- **Transactional Booking Engine**: Live date availability checks (`/api/availability`), server-side pricing calculation, and transactional double-booking overlap prevention (`Pending` -> `Confirmed` / `Rejected` / `Cancelled` / `Completed`).
- **Eligibility-Gated Reviews**: Reviews restricted to `Completed` bookings with a database unique constraint (`reviews.booking_id`) preventing duplicates, plus host replies and review reporting.
- **Rule-Based Smart Recommendations**: Personalized ranking weighted by user preferred region, saved favourites' categories, past booked destinations, and verified ratings.
- **Multi-Day Travel Itinerary Planner**: Create trips, assign local businesses or custom stops across day columns, shift items between days, and persist to PostgreSQL.
- **Role Dashboards**: Dedicated Tourist Dashboard, Business Owner Console (listings, services, availability date blocking, booking decisions, revenue summary), and Admin Console (business approvals, destinations, categories, users, reported reviews, cancellation anomaly monitor).
- **Portable Supabase SQL Scripts**: Full DDL schema, RLS policies, and seed SQL provided in `/database/`.

### Planned Enhancements (Architectural Boundaries Prepared)
- **Email SMTP Dispatch**: Adapter hook ready in `src/server/services/notificationService.ts`.
- **Payment Gateway / UPI Checkout**: `payments` ledger table wired; online gateway checkout adapter ready for configuration.
- **ML Recommendation Ranking**: Replace/augment rule-based scoring inside `src/server/services/recommendationService.ts`.
- **Multilingual Translation, NLP Chatbot & 360° Virtual Tours**: Planned future modules.

---

## REST API Reference

| Group | Endpoints |
| :--- | :--- |
| Auth & Users | `GET /api/auth/me`, `PUT /api/users/profile`, `POST /api/users/become-owner` |
| Destinations & Categories | `GET /api/destinations`, `GET /api/destinations/:slug`, `GET /api/categories` |
| Businesses & Services | `GET /api/businesses`, `GET /api/businesses/:slugOrId`, `GET /api/businesses/owner/mine`, `POST /api/businesses`, `PUT /api/businesses/:id`, `POST /api/businesses/:id/images`, `POST /api/services`, `PUT /api/services/:id` |
| Availability | `GET /api/availability`, `GET /api/availability/service/:serviceId`, `POST /api/availability/toggle` |
| Bookings | `POST /api/bookings`, `GET /api/bookings/my`, `GET /api/bookings/owner`, `PATCH /api/bookings/:id/status` |
| Reviews & Favourites | `POST /api/reviews`, `GET /api/reviews/my`, `POST /api/reviews/:id/reply`, `POST /api/reviews/:id/report`, `GET /api/favourites`, `POST /api/favourites/toggle` |
| Itineraries & Notifications | `GET /api/itineraries`, `POST /api/itineraries`, `DELETE /api/itineraries/:id`, `POST /api/itineraries/:id/items`, `PUT /api/itineraries/:id/items/:itemId`, `DELETE /api/itineraries/:id/items/:itemId`, `GET /api/notifications`, `PATCH /api/notifications/read-all` |
| Recommendations | `GET /api/recommendations` |
| Admin (Role Guarded) | `GET /api/admin/overview`, `GET /api/admin/users`, `PATCH /api/admin/users/:uid`, `GET /api/admin/businesses`, `PATCH /api/admin/businesses/:id/approval`, `POST /api/admin/destinations`, `POST /api/admin/categories`, `GET /api/admin/bookings`, `PATCH /api/admin/reviews/:id/moderate` |

---

## Local Development & Verification

1. **Install dependencies**: `npm install`
2. **Database Schema**: Managed via Drizzle ORM (`src/db/schema.ts`) against Cloud SQL PostgreSQL (`SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, `SQL_DB_NAME`). For standalone Supabase deployments, run `/database/schema.sql`, `/database/policies.sql`, and `/database/seed.sql` in the Supabase SQL Editor.
3. **Run development server**: `npm run dev` (starts Express + Vite middleware on port 3000)
4. **Type-check & Build**: `npm run lint` and `npm run build`
