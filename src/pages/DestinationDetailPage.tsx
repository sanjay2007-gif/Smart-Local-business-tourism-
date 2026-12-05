import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Calendar, MapPin } from 'lucide-react';
import { api, extractApiError } from '../services/api';
import { BusinessSummary, Destination } from '../types/tourism';
import { SafeImage } from '../components/SafeImage';
import { BusinessCard } from '../components/BusinessCard';
import { MapExplorer } from '../components/MapExplorer';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { ErrorMessage } from '../components/ErrorMessage';
import { EmptyState } from '../components/EmptyState';

export const DestinationDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const [destination, setDestination] = useState<Destination | null>(null);
  const [businesses, setBusinesses] = useState<BusinessSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    if (!slug) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.get(`/destinations/${slug}`);
      setDestination(res.data.destination);
      setBusinesses(res.data.businesses || []);
    } catch (err) {
      setError(extractApiError(err, 'Unable to load destination.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [slug]);

  const markers = useMemo(
    () =>
      businesses.map((b) => ({
        id: b.id,
        title: b.name,
        subtitle: b.categoryName,
        latitude: b.latitude,
        longitude: b.longitude,
        priceLabel: `₹${b.basePrice.toLocaleString('en-IN')} / ${b.priceUnit}`,
        href: `/businesses/${b.slug}`,
      })),
    [businesses],
  );

  if (loading) return <LoadingSpinner label="Loading destination..." />;
  if (error || !destination) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12">
        <ErrorMessage message={error || 'Destination not found.'} onRetry={load} />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-12">
      <Link
        to="/destinations"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#526057] hover:text-[#17211B]"
      >
        <ArrowLeft className="w-4 h-4" /> All destinations
      </Link>

      {/* Editorial 2-column destination header */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-7 aspect-[16/10] lg:aspect-auto lg:min-h-[380px] rounded-2xl overflow-hidden bg-[#EFECE4]">
          <SafeImage
            src={destination.imageUrl}
            alt={destination.name}
            className="w-full h-full object-cover"
          />
        </div>

        <div className="lg:col-span-5 bg-white border border-stone-200/80 rounded-2xl p-7 flex flex-col justify-between">
          <div>
            <p className="text-xs font-medium text-[#526057] mb-2">
              {destination.state} · {destination.region}
            </p>
            <h1 className="text-3xl sm:text-4xl font-semibold text-[#17211B] mb-3">
              {destination.name}
            </h1>
            <p className="text-sm font-medium text-[#163829] mb-4">{destination.tagline}</p>
            <p className="text-sm text-[#526057] leading-relaxed mb-6">
              {destination.description}
            </p>
          </div>

          <div className="space-y-4 pt-5 border-t border-stone-100">
            <div className="flex items-center gap-2 text-sm text-[#17211B]">
              <Calendar className="w-4 h-4 text-[#163829]" />
              <span>
                Best Season: <strong>{destination.bestSeason}</strong>
              </span>
            </div>
            <div>
              <p className="text-xs font-semibold text-[#526057] mb-2">Notable Attractions</p>
              <p className="text-sm text-[#17211B] leading-relaxed">
                {(destination.attractions || []).join(' · ')}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Destination Map */}
      <section>
        <div className="flex items-center justify-between gap-4 mb-4">
          <div className="flex items-center gap-2">
            <MapPin className="w-5 h-5 text-[#163829]" />
            <h2 className="text-2xl font-semibold text-[#17211B]">
              Local Businesses in {destination.name}
            </h2>
          </div>
          <Link
            to={`/itinerary`}
            className="text-sm font-semibold text-[#163829] hover:underline whitespace-nowrap"
          >
            Plan {destination.name} itinerary
          </Link>
        </div>

        {markers.length > 0 && (
          <div className="mb-8">
            <MapExplorer
              markers={markers}
              center={[destination.latitude, destination.longitude]}
              zoom={11}
              heightClass="h-[340px]"
            />
          </div>
        )}

        {businesses.length === 0 ? (
          <EmptyState
            title="No approved hosts here yet"
            description="Local businesses in this region are currently being verified."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
            {businesses.map((biz) => (
              <BusinessCard key={biz.id} business={biz} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
