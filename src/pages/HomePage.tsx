import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Briefcase,
  Car,
  Compass,
  Home,
  Landmark,
  Mountain,
  Palette,
  Utensils,
} from 'lucide-react';
import { api, extractApiError } from '../services/api';
import { BusinessCategory, BusinessSummary, Destination } from '../types/tourism';
import { useAuth } from '../context/AuthContext';
import { SearchBar } from '../components/SearchBar';
import { DestinationCard } from '../components/DestinationCard';
import { BusinessCard } from '../components/BusinessCard';
import { CardSkeletonGrid } from '../components/LoadingSpinner';
import { ErrorMessage } from '../components/ErrorMessage';
import { SafeImage } from '../components/SafeImage';

const CATEGORY_ICON_MAP: Record<string, React.FC<{ className?: string }>> = {
  Home,
  Compass,
  Utensils,
  Palette,
  Sparkles: Landmark,
  Mountain,
  Car,
  Briefcase,
};

export const HomePage: React.FC = () => {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [categories, setCategories] = useState<BusinessCategory[]>([]);
  const [recommended, setRecommended] = useState<BusinessSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadHomeData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [destRes, catRes, recRes] = await Promise.all([
        api.get('/destinations'),
        api.get('/categories'),
        api.get('/recommendations', { params: { limit: 6 } }),
      ]);
      setDestinations(destRes.data.destinations || []);
      setCategories(catRes.data.categories || []);
      setRecommended(recRes.data.recommendations || []);
    } catch (err) {
      setError(extractApiError(err, 'Unable to load destinations and stays right now.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHomeData();
  }, [profile?.uid]);

  const handleSearch = ({
    q,
    destination,
    category,
  }: {
    q: string;
    destination: string;
    category: string;
  }) => {
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (destination && destination !== 'all') params.set('destination', destination);
    if (category && category !== 'all') params.set('category', category);
    navigate(`/listings?${params.toString()}`);
  };

  const leadDestination = destinations[0];
  const secondaryDestinations = destinations.slice(1, 5);

  return (
    <div>
      {/* Editorial Hero */}
      <section className="relative min-h-[540px] flex items-end overflow-hidden bg-[#163829]">
        <SafeImage
          src="/src/assets/images/hero_coorg_retreat_1794922011172.jpg"
          alt="Laterite and timber homestay veranda overlooking misty Coorg coffee hills"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/45 to-black/20" />

        <div className="relative z-10 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-14 md:py-20">
          <div className="max-w-3xl">
            <p className="text-xs font-medium text-stone-200 tracking-wide mb-3">
              Kodagu · Leh & Stok · Hampi · Wayanad · Spiti
            </p>
            <h1 className="font-display text-white text-4xl sm:text-5xl lg:text-[3.4rem] font-semibold leading-[1.08] tracking-tight mb-4">
              Stay with local families, walk old trails, and learn regional craft
            </h1>
            <p className="text-base sm:text-lg text-stone-200 max-w-2xl leading-relaxed mb-8">
              Book estate homestays, mountain guides, home kitchens, and pottery workshops across
              India—directly with the people who run them.
            </p>
          </div>

          <SearchBar
            destinations={destinations}
            categories={categories}
            onSearch={handleSearch}
          />
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-20 pt-16">
        {error && <ErrorMessage message={error} onRetry={loadHomeData} />}

        {/* Directory Index of Categories */}
        <section>
          <div className="flex flex-wrap items-end justify-between gap-4 mb-5">
            <div>
              <h2 className="text-2xl sm:text-3xl font-semibold text-[#17211B]">
                What are you looking for?
              </h2>
              <p className="text-sm text-[#526057] mt-1">
                Browse homestays, local guides, family kitchens, and workshops.
              </p>
            </div>
            <Link
              to="/listings"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#163829] hover:text-[#1E4D3B] whitespace-nowrap"
            >
              See full directory <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="bg-white border border-stone-200/90 rounded-lg divide-y sm:divide-y-0 sm:grid sm:grid-cols-2 lg:grid-cols-4 overflow-hidden">
            {categories.map((cat, idx) => {
              const Icon = CATEGORY_ICON_MAP[cat.iconName] || Compass;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => navigate(`/listings?category=${cat.slug}`)}
                  className={`p-4 text-left hover:bg-[#F7F5F0] transition-colors flex items-center justify-between gap-3 border-stone-200/80 ${
                    idx < 4 ? 'lg:border-b' : ''
                  } ${idx % 4 !== 3 ? 'lg:border-r' : ''} ${
                    idx % 2 === 0 ? 'sm:border-r lg:border-r' : ''
                  }`}
                >
                  <span className="inline-flex items-center gap-3 min-w-0">
                    <Icon className="w-4 h-4 text-[#163829] shrink-0" />
                    <span className="text-sm font-medium text-[#17211B] truncate">
                      {cat.name}
                    </span>
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#526057] shrink-0" />
                </button>
              );
            })}
          </div>
        </section>

        {/* Asymmetric Destination Showcase */}
        <section>
          <div className="flex flex-wrap items-end justify-between gap-4 mb-7">
            <div>
              <h2 className="text-2xl sm:text-3xl font-semibold text-[#17211B]">
                Where to go next
              </h2>
              <p className="text-sm text-[#526057] mt-1">
                Five regions with open local stays, seasonal trails, and verified hosts.
              </p>
            </div>
            <Link
              to="/destinations"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#163829] hover:text-[#1E4D3B] whitespace-nowrap"
            >
              All regions & map <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {loading ? (
            <CardSkeletonGrid count={4} />
          ) : (
            <div className="space-y-6">
              {leadDestination && (
                <Link
                  to={`/destinations/${leadDestination.slug}`}
                  className="group grid grid-cols-1 lg:grid-cols-12 bg-white border border-stone-200/90 rounded-lg overflow-hidden hover:shadow-md transition-shadow"
                >
                  <div className="lg:col-span-7 aspect-[16/10] lg:aspect-auto lg:min-h-[320px] bg-[#EFECE4] overflow-hidden">
                    <SafeImage
                      src={leadDestination.imageUrl}
                      alt={leadDestination.name}
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                    />
                  </div>
                  <div className="lg:col-span-5 p-7 flex flex-col justify-between">
                    <div>
                      <p className="text-xs text-[#526057] mb-2">
                        {leadDestination.state} · {leadDestination.region}
                      </p>
                      <h3 className="font-display text-2xl sm:text-3xl font-semibold text-[#17211B] mb-2 group-hover:text-[#163829]">
                        {leadDestination.name}
                      </h3>
                      <p className="text-sm text-[#526057] leading-relaxed mb-4">
                        {leadDestination.description}
                      </p>
                    </div>
                    <div className="pt-4 border-t border-stone-100 flex items-center justify-between text-xs font-semibold text-[#163829]">
                      <span>Best time: {leadDestination.bestSeason}</span>
                      <span className="inline-flex items-center gap-1">
                        Explore {leadDestination.businessCount || ''} hosts{' '}
                        <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </div>
                </Link>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {secondaryDestinations.map((dest) => (
                  <DestinationCard key={dest.id} destination={dest} />
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Featured Stays & Hosts */}
        <section>
          <div className="flex flex-wrap items-end justify-between gap-4 mb-7">
            <div>
              <h2 className="text-2xl sm:text-3xl font-semibold text-[#17211B]">
                {profile
                  ? `Picked for ${profile.fullName.split(' ')[0]}`
                  : 'Stays, guides & workshops'}
              </h2>
              <p className="text-sm text-[#526057] mt-1">
                {profile
                  ? 'Based on places you saved, past trips, and guest ratings.'
                  : 'Checked for live dates and reviewed by travelers who completed a stay.'}
              </p>
            </div>
            <Link
              to="/listings?sort=rating"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#163829] hover:text-[#1E4D3B] whitespace-nowrap"
            >
              Open map view <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {loading ? (
            <CardSkeletonGrid count={6} />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
              {recommended.map((biz) => (
                <BusinessCard key={biz.id} business={biz} showReason={false} />
              ))}
            </div>
          )}
        </section>

        {/* Editorial Field Note + Host Story */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-5 aspect-[4/3] lg:aspect-auto rounded-lg overflow-hidden bg-[#EFECE4]">
            <SafeImage
              src="/src/assets/images/biz_artisan_pottery_1794922013573.jpg"
              alt="Potter shaping terracotta clay vessels in Anegundi courtyard"
              className="w-full h-full object-cover"
            />
          </div>

          <div className="lg:col-span-7 bg-white border border-stone-200/90 rounded-lg p-7 sm:p-10 flex flex-col justify-between gap-8">
            <div>
              <p className="text-xs font-medium text-[#8C6239] mb-2">Direct with local hosts</p>
              <h2 className="text-2xl sm:text-3xl font-semibold text-[#17211B] mb-3">
                Built for slow travel, not package tours
              </h2>
              <p className="text-sm text-[#526057] leading-relaxed mb-6">
                Every stay, trek, and workshop on TourNest sets its own rates and calendar. When
                you request dates, our system checks existing bookings so two groups never get
                confirmed for the same cottage or guide slot.
              </p>

              <div className="flex flex-wrap gap-3">
                <Link
                  to="/itinerary"
                  className="px-5 py-2.5 text-sm font-semibold text-white bg-[#163829] hover:bg-[#1E4D3B] rounded-md transition-colors whitespace-nowrap"
                >
                  Open Trip Planner
                </Link>
                <Link
                  to="/business-dashboard"
                  className="px-5 py-2.5 text-sm font-medium text-[#17211B] bg-[#EFECE4] hover:bg-stone-300/60 rounded-md transition-colors whitespace-nowrap"
                >
                  List your homestay or service
                </Link>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-6 border-t border-stone-100">
              <div>
                <p className="text-sm text-[#17211B] leading-relaxed mb-2">
                  “We booked three nights at Kodava Mist and lunch at Ainmane in ten minutes without
                  chasing phone numbers across WhatsApp.”
                </p>
                <p className="text-xs font-semibold text-[#526057]">Aarav Deshmukh · Pune</p>
              </div>
              <div>
                <p className="text-sm text-[#17211B] leading-relaxed mb-2">
                  “Blocking off our harvest weeks keeps our trekking calendar clean and lets us focus
                  on small groups.”
                </p>
                <p className="text-xs font-semibold text-[#526057]">Tenzin Dorje · Leh</p>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
