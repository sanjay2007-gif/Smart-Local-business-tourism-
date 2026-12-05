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
