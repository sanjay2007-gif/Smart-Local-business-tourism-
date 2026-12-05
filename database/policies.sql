-- Smart Local Tourism Business Portal (TourNest)
-- Supabase Row Level Security (RLS) Policies

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE destinations ENABLE ROW LEVEL SECURITY;
ALTER TABLE business_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE businesses ENABLE ROW LEVEL SECURITY;
ALTER TABLE business_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE services ENABLE ROW LEVEL SECURITY;
ALTER TABLE availability ENABLE ROW LEVEL SECURITY;
ALTER TABLE bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE favourites ENABLE ROW LEVEL SECURITY;
ALTER TABLE itineraries ENABLE ROW LEVEL SECURITY;
ALTER TABLE itinerary_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;

-- Helper: check if current authenticated user is an active admin
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM profiles
    WHERE uid = auth.uid()::text AND role = 'admin' AND is_active = TRUE
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- Profiles: users read/update own profile; admins read/manage all
CREATE POLICY "Users read own profile" ON profiles FOR SELECT USING (uid = auth.uid()::text OR public.is_admin());
CREATE POLICY "Users update own profile" ON profiles FOR UPDATE USING (uid = auth.uid()::text);
CREATE POLICY "Users insert own profile" ON profiles FOR INSERT WITH CHECK (uid = auth.uid()::text);

-- Public read catalogs
CREATE POLICY "Public read destinations" ON destinations FOR SELECT USING (TRUE);
CREATE POLICY "Admin manage destinations" ON destinations FOR ALL USING (public.is_admin());
CREATE POLICY "Public read categories" ON business_categories FOR SELECT USING (TRUE);
CREATE POLICY "Admin manage categories" ON business_categories FOR ALL USING (public.is_admin());

-- Businesses: public reads approved; owners manage their own; admins manage all
CREATE POLICY "Public read approved businesses" ON businesses
  FOR SELECT USING (approval_status = 'approved' OR owner_uid = auth.uid()::text OR public.is_admin());
CREATE POLICY "Owners create businesses" ON businesses
  FOR INSERT WITH CHECK (owner_uid = auth.uid()::text);
CREATE POLICY "Owners update own businesses" ON businesses
  FOR UPDATE USING (owner_uid = auth.uid()::text OR public.is_admin());

-- Services, images, availability: readable for approved businesses; managed by owner
CREATE POLICY "Public read approved services" ON services
  FOR SELECT USING (EXISTS (SELECT 1 FROM businesses b WHERE b.id = services.business_id AND (b.approval_status = 'approved' OR b.owner_uid = auth.uid()::text OR public.is_admin())));
CREATE POLICY "Owners manage services" ON services
  FOR ALL USING (EXISTS (SELECT 1 FROM businesses b WHERE b.id = services.business_id AND (b.owner_uid = auth.uid()::text OR public.is_admin())));

CREATE POLICY "Public read business images" ON business_images
  FOR SELECT USING (EXISTS (SELECT 1 FROM businesses b WHERE b.id = business_images.business_id AND (b.approval_status = 'approved' OR b.owner_uid = auth.uid()::text OR public.is_admin())));
CREATE POLICY "Owners manage business images" ON business_images
  FOR ALL USING (EXISTS (SELECT 1 FROM businesses b WHERE b.id = business_images.business_id AND (b.owner_uid = auth.uid()::text OR public.is_admin())));

CREATE POLICY "Public read availability" ON availability FOR SELECT USING (TRUE);
CREATE POLICY "Owners manage availability" ON availability
  FOR ALL USING (EXISTS (SELECT 1 FROM services s JOIN businesses b ON b.id = s.business_id WHERE s.id = availability.service_id AND (b.owner_uid = auth.uid()::text OR public.is_admin())));

-- Bookings: tourist sees own; business owner sees bookings for their business; admin sees all
CREATE POLICY "View own or business bookings" ON bookings
  FOR SELECT USING (
    tourist_uid = auth.uid()::text
    OR EXISTS (SELECT 1 FROM businesses b WHERE b.id = bookings.business_id AND b.owner_uid = auth.uid()::text)
    OR public.is_admin()
  );
CREATE POLICY "Tourists create bookings" ON bookings
  FOR INSERT WITH CHECK (tourist_uid = auth.uid()::text);
CREATE POLICY "Tourists or owners update bookings" ON bookings
  FOR UPDATE USING (
    tourist_uid = auth.uid()::text
    OR EXISTS (SELECT 1 FROM businesses b WHERE b.id = bookings.business_id AND b.owner_uid = auth.uid()::text)
    OR public.is_admin()
  );

-- Reviews: published reviews public; insert strictly linked to Completed booking owned by tourist
CREATE POLICY "Public read published reviews" ON reviews
  FOR SELECT USING (moderation_status = 'published' OR tourist_uid = auth.uid()::text OR public.is_admin());
CREATE POLICY "Eligible completed booking reviews only" ON reviews
  FOR INSERT WITH CHECK (
    tourist_uid = auth.uid()::text
    AND EXISTS (
      SELECT 1 FROM bookings bk
      WHERE bk.id = reviews.booking_id
        AND bk.tourist_uid = auth.uid()::text
        AND bk.status = 'Completed'
    )
  );
CREATE POLICY "Owners reply or admins moderate reviews" ON reviews
  FOR UPDATE USING (
    EXISTS (SELECT 1 FROM businesses b WHERE b.id = reviews.business_id AND b.owner_uid = auth.uid()::text)
    OR public.is_admin()
  );

-- Private user tables
CREATE POLICY "Users manage own favourites" ON favourites FOR ALL USING (user_uid = auth.uid()::text);
CREATE POLICY "Users manage own itineraries" ON itineraries FOR ALL USING (user_uid = auth.uid()::text);
CREATE POLICY "Users manage own itinerary items" ON itinerary_items
  FOR ALL USING (EXISTS (SELECT 1 FROM itineraries i WHERE i.id = itinerary_items.itinerary_id AND i.user_uid = auth.uid()::text));
CREATE POLICY "Users manage own notifications" ON notifications FOR ALL USING (user_uid = auth.uid()::text);
CREATE POLICY "View related payments" ON payments
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM bookings bk
      LEFT JOIN businesses b ON b.id = bk.business_id
      WHERE bk.id = payments.booking_id
        AND (bk.tourist_uid = auth.uid()::text OR b.owner_uid = auth.uid()::text OR public.is_admin())
    )
  );
