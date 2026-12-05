-- Smart Local Tourism Business Portal (TourNest)
-- Seed Script for Supabase / PostgreSQL

INSERT INTO profiles (uid, email, full_name, phone, bio, preferred_region, role, is_active)
VALUES
  ('host_coorg_01', 'meera@kodavaestate.in', 'Meera Cariappa', '+91 94481 22011', 'Third-generation Kodava coffee grower hosting slow-travelers amidst shade-grown Arabica.', 'Western Ghats', 'business_owner', true),
  ('host_ladakh_01', 'tenzin@ladakhtrek.in', 'Tenzin Dorje', '+91 94191 88402', 'Certified mountain naturalist and Ladakhi heritage host based in Leh and Stok.', 'Trans-Himalaya', 'business_owner', true),
  ('host_hampi_01', 'raghu@hampiheritage.in', 'Raghavendra Rao', '+91 98450 77193', 'Architectural historian and craft collective coordinator in Anegundi.', 'Deccan Plateau', 'business_owner', true),
  ('host_wayanad_01', 'lakshmi@wayanadbamboo.in', 'Lakshmi Nair', '+91 94472 55310', 'Agroforestry homestay owner and heirloom spice cultivator in Wayanad.', 'Western Ghats', 'business_owner', true),
  ('host_spiti_01', 'pema@spitivalleystay.in', 'Pema Yangchen', '+91 94180 41209', 'Solar-heated rammed-earth lodge host in Kibber, Spiti Valley.', 'High Himalaya', 'business_owner', true),
  ('tourist_demo_01', 'aarav.traveler@example.com', 'Aarav Deshmukh', '+91 98201 11402', 'Slow traveler documenting regional craft traditions and mountain trails.', 'Western Ghats', 'tourist', true)
ON CONFLICT (uid) DO NOTHING;

INSERT INTO business_categories (name, slug, description, icon_name)
VALUES
  ('Homestays', 'homestays', 'Family-run heritage cottages, estate bungalows, and earth lodges.', 'Home'),
  ('Local Guides', 'local-guides', 'Certified naturalists, village storytellers, and alpine trail leaders.', 'Compass'),
  ('Restaurants', 'restaurants', 'Heirloom home kitchens, farm-to-table cafes, and regional dining.', 'Utensils'),
  ('Handicrafts and Artisans', 'handicrafts-artisans', 'Pottery guilds, handloom studios, and traditional craft workshops.', 'Palette'),
  ('Cultural Activities', 'cultural-activities', 'Heritage walks, folk music evenings, and living history tours.', 'Sparkles'),
  ('Adventure Activities', 'adventure-activities', 'Guided forest treks, river crossings, and high-pass expeditions.', 'Mountain'),
  ('Local Transportation', 'local-transportation', 'Trusted local drivers, e-bike rentals, and mountain transit.', 'Car'),
  ('Other Tourism Services', 'other-services', 'Wellness retreats, photography workshops, and bespoke local logistics.', 'Briefcase')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO destinations (name, slug, state, region, tagline, description, image_url, best_season, latitude, longitude, attractions, is_featured)
VALUES
  ('Coorg (Kodagu)', 'coorg', 'Karnataka', 'Western Ghats', 'Misty coffee ridges, sacred groves, and Kodava hospitality.', 'Tucked into the mist-laden folds of the Western Ghats, Kodagu blends shade-grown coffee plantations, cardamom valleys, and warm timber-and-laterite estate homestays.', '/src/assets/images/hero_coorg_retreat_1794922011172.jpg', 'October – March', 12.3375, 75.8069, '["Abbey Falls","Raja''s Seat","Talakaveri Shrine","Dubare Riverbank","Nagarhole Forest Trail"]'::jsonb, true),
  ('Leh & Ladakh', 'ladakh', 'Ladakh', 'Trans-Himalaya', 'High-altitude monasteries, apricot orchards, and sunlit passes.', 'A stark yet deeply welcoming Himalayan desert where whitewashed mud-brick homes, ancient gompas, and community-led trekking routes preserve timeless mountain culture.', '/src/assets/images/dest_ladakh_monastery_1794922011189.jpg', 'May – September', 34.1526, 77.5771, '["Thiksey Monastery","Pangong Tso","Sham Valley Trail","Leh Old Town","Stok Palace"]'::jsonb, true),
  ('Hampi', 'hampi', 'Karnataka', 'Deccan Plateau', 'Sculpted granite horizons, temple pavilions, and artisan guilds.', 'Among rust-hued boulders and banana groves along the Tungabhadra river, Hampi and neighboring Anegundi village sustain centuries-old stone carving, coracle rowing, and pottery.', '/src/assets/images/dest_hampi_heritage_1794922011890.jpg', 'November – February', 15.3350, 76.4600, '["Vittala Temple Complex","Matanga Hill Sunrise","Tungabhadra Coracle Crossing","Anegundi Craft Village","Virupaksha Bazaar"]'::jsonb, true),
  ('Wayanad', 'wayanad', 'Kerala', 'Western Ghats', 'Bamboo craft villages, pepper trails, and monsoon waterfalls.', 'At the tri-junction of three southern wildlife reserves, Wayanad invites travelers into bamboo architecture workshops, misty tea terraces, and organic spice homesteads.', '/src/assets/images/dest_wayanad_forest_1794922013196.jpg', 'September – March', 11.6854, 76.1320, '["Edakkal Caves","Chembra Peak Trail","Banasura Sagar","Uravu Bamboo Village","Muthanga Sanctuary"]'::jsonb, true),
  ('Spiti Valley', 'spiti-valley', 'Himachal Pradesh', 'High Himalaya', 'Rammed-earth homestays under vast trans-Himalayan skies.', 'Connected by high mountain passes, Spiti is home to solar-heated stone lodges, ancient cliffside monasteries, and barley-terrace villages committed to low-impact travel.', '/src/assets/images/dest_spiti_valley_1794922013322.jpg', 'June – October', 32.2461, 78.0349, '["Key Monastery","Langza Fossil Village","Pin Valley National Park","Chandratal Lake","Dhankar Cliff Fort"]'::jsonb, false)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO businesses (
  owner_uid, destination_id, category_id, name, slug, short_summary, description,
  address, latitude, longitude, contact_email, contact_phone, cover_image_url,
  base_price, price_unit, approval_status, is_featured, average_rating, review_count
)
VALUES
  (
    'host_coorg_01',
    (SELECT id FROM destinations WHERE slug = 'coorg'),
    (SELECT id FROM business_categories WHERE slug = 'homestays'),
    'Kodava Mist Estate Homestay',
    'kodava-mist-estate-homestay',
    'Heritage timber-and-laterite cottage nestled inside a 40-acre shade-grown Arabica coffee estate.',
    'Wake up to hornbill calls and cardamom-scented mist on our family-run Kodava estate. Includes home-cooked pandi curry or vegetarian Akki rotti breakfast and a guided morning walk through shade-grown coffee.',
    'Madikeri-Virajpet Road, Kodagu, Karnataka 571201',
    12.3452, 75.7984,
    'meera@kodavaestate.in', '+91 94481 22011',
    '/src/assets/images/hero_coorg_retreat_1794922011172.jpg',
    4200, 'night', 'approved', true, 4.9, 12
  ),
  (
    'host_ladakh_01',
    (SELECT id FROM destinations WHERE slug = 'ladakh'),
    (SELECT id FROM business_categories WHERE slug = 'local-guides'),
    'Stok Kangri Alpine Collective',
    'stok-kangri-alpine-collective',
    'Certified Ladakhi mountain naturalists leading small-group monastery trails and Sham Valley treks.',
    'Run by third-generation Stok villagers, our collective offers acclimatized day hikes, snow-leopard habitat walks, and cultural visits to family-owned apricot orchards.',
    'Old Fort Road, Leh, Ladakh 194101',
    34.1502, 77.5812,
    'tenzin@ladakhtrek.in', '+91 94191 88402',
    '/src/assets/images/biz_mountain_guide_1794922015532.jpg',
    2800, 'person', 'approved', true, 4.85, 9
  ),
  (
    'host_hampi_01',
    (SELECT id FROM destinations WHERE slug = 'hampi'),
    (SELECT id FROM business_categories WHERE slug = 'handicrafts-artisans'),
    'Anegundi Terracotta & Craft Guild',
    'anegundi-terracotta-craft-guild',
    'Hands-on wheel pottery, banana-fiber weaving, and heritage stone-carving workshops by the Tungabhadra.',
    'Learn traditional Deccan terracotta techniques directly from master artisans in Anegundi village. Includes raw clay materials, firing demonstration, and tea by the river.',
    'Riverbank Lane, Anegundi, Hampi, Karnataka 583227',
    15.3512, 76.4918,
    'raghu@hampiheritage.in', '+91 98450 77193',
    '/src/assets/images/biz_artisan_pottery_1794922013573.jpg',
    1400, 'session', 'approved', true, 4.8, 7
  ),
  (
    'host_wayanad_01',
    (SELECT id FROM destinations WHERE slug = 'wayanad'),
    (SELECT id FROM business_categories WHERE slug = 'restaurants'),
    'Malabar Spice & Bamboo Kitchen',
    'malabar-spice-bamboo-kitchen',
    'Farm-to-table Malabar home kitchen serving heirloom rice, wild honey, and spice-garden lunches.',
    'Set inside a woven bamboo pavilion overlooking organic pepper vines, our kitchen serves slow-cooked regional recipes harvested fresh from our homestead each morning.',
    'Thrikaipetta Bamboo Village, Wayanad, Kerala 673577',
    11.6781, 76.1402,
    'lakshmi@wayanadbamboo.in', '+91 94472 55310',
    '/src/assets/images/biz_local_cuisine_1794922013222.jpg',
    950, 'person', 'approved', true, 4.75, 6
  ),
  (
    'host_spiti_01',
    (SELECT id FROM destinations WHERE slug = 'spiti-valley'),
    (SELECT id FROM business_categories WHERE slug = 'homestays'),
    'Kibber Solar Earth Lodge',
    'kibber-solar-earth-lodge',
    'Passive-solar rammed-earth homestay at 4,270m with stargazing decks and traditional Spitian meals.',
    'Built with local stone and mud-brick insulation, our family lodge stays warm through crisp Himalayan nights while supporting village conservation.',
    'Kibber Village, Spiti Valley, Himachal Pradesh 172114',
    32.3315, 78.0085,
    'pema@spitivalleystay.in', '+91 94180 41209',
    '/src/assets/images/dest_spiti_valley_1794922013322.jpg',
    3600, 'night', 'approved', false, 4.9, 5
  )
ON CONFLICT (slug) DO NOTHING;

INSERT INTO services (business_id, title, description, price, price_unit, duration_label, max_guests, is_active)
SELECT b.id, s.title, s.description, s.price, s.price_unit, s.duration_label, s.max_guests, true
FROM (
  VALUES
    ('kodava-mist-estate-homestay', 'Veranda Coffee Cottage (2 Guests)', 'Private laterite cottage with veranda overlooking the coffee canopy and Kodava breakfast.', 4200, 'night', 'Per Night', 4),
    ('kodava-mist-estate-homestay', 'Estate Coffee & Spice Walk', 'Guided 2-hour morning walk through shade-grown Arabica plots with fresh pour-over tasting.', 850, 'person', '2 Hours', 8),
    ('stok-kangri-alpine-collective', 'Sham Valley Heritage Day Trek', 'Guided full-day acclimatization walk across apricot villages and ridge viewpoints.', 2800, 'person', 'Full Day', 6),
    ('anegundi-terracotta-craft-guild', 'Wheel Pottery & Glaze Workshop', 'Hands-on terracotta throwing session with a master Anegundi potter.', 1400, 'session', '3 Hours', 6),
    ('malabar-spice-bamboo-kitchen', 'Heirloom Malabar Sadya & Spice Tour', 'Guided spice garden walk followed by a 7-course farm-to-table lunch.', 950, 'person', '2.5 Hours', 10),
    ('kibber-solar-earth-lodge', 'Solar Rammed-Earth Room', 'Warm mud-brick room with home-cooked thukpa, butter tea, and stargazing access.', 3600, 'night', 'Per Night', 3)
) AS s(biz_slug, title, description, price, price_unit, duration_label, max_guests)
JOIN businesses b ON b.slug = s.biz_slug
WHERE NOT EXISTS (
  SELECT 1 FROM services existing WHERE existing.business_id = b.id AND existing.title = s.title
);
