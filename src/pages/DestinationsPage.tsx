import React, { useEffect, useMemo, useState } from 'react';
import { api, extractApiError } from '../services/api';
import { Destination } from '../types/tourism';
import { DestinationCard } from '../components/DestinationCard';
import { MapExplorer } from '../components/MapExplorer';
import { CardSkeletonGrid } from '../components/LoadingSpinner';
import { ErrorMessage } from '../components/ErrorMessage';
import { EmptyState } from '../components/EmptyState';

export const DestinationsPage: React.FC = () => {
  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [regionFilter, setRegionFilter] = useState<string>('All');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get('/destinations');
      setDestinations(res.data.destinations || []);
    } catch (err) {
      setError(extractApiError(err, 'Unable to load destinations.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const regions = useMemo(() => {
    const set = new Set(destinations.map((d) => d.region));
    return ['All', ...Array.from(set)];
  }, [destinations]);

  const filtered = useMemo(() => {
    return destinations.filter((d) => {
      const matchesRegion = regionFilter === 'All' || d.region === regionFilter;
      const q = query.trim().toLowerCase();
      const matchesQuery =
        !q ||
        d.name.toLowerCase().includes(q) ||
        d.state.toLowerCase().includes(q) ||
        d.tagline.toLowerCase().includes(q);
      return matchesRegion && matchesQuery;
    });
  }, [destinations, regionFilter, query]);

  const mapMarkers = useMemo(
    () =>
      filtered.map((d) => ({
        id: d.id,
        title: d.name,
        subtitle: `${d.state} · ${d.bestSeason}`,
        latitude: d.latitude,
        longitude: d.longitude,
        href: `/destinations/${d.slug}`,
      })),
    [filtered],
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <p className="text-xs font-semibold text-[#8C6239] mb-2">Regions across India</p>
          <h1 className="text-3xl sm:text-4xl font-semibold text-[#17211B]">
            Where TourNest hosts are based
          </h1>
          <p className="text-sm text-[#526057] mt-2 max-w-2xl">
            Explore homestays, mountain trails, and family kitchens across the Western Ghats, Deccan
            Plateau, and Himalaya, with seasonal travel notes from local hosts.
          </p>
        </div>

        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Filter by destination or state..."
          className="w-full md:w-72 px-4 py-2.5 text-sm bg-white border border-stone-200 rounded-lg focus:outline-none focus:border-[#163829]"
        />
      </div>

      {/* Interactive Region Filter Buttons */}
      <div className="flex flex-wrap items-center gap-2">
        {regions.map((region) => (
          <button
            key={region}
            type="button"
            onClick={() => setRegionFilter(region)}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
              regionFilter === region
                ? 'bg-[#163829] text-white'
                : 'bg-white border border-stone-200 text-[#526057] hover:text-[#17211B]'
            }`}
          >
            {region}
          </button>
        ))}
      </div>

      {error && <ErrorMessage message={error} onRetry={load} />}

      {!loading && filtered.length > 0 && (
        <div>
          <h2 className="text-lg font-semibold text-[#17211B] mb-3">
            Geographic Overview (OpenStreetMap)
          </h2>
          <MapExplorer markers={mapMarkers} heightClass="h-[340px]" />
        </div>
      )}

      {loading ? (
        <CardSkeletonGrid count={4} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No destinations match your filter"
          description="Try clearing your search keyword or switching to All regions."
          actionLabel="Show all destinations"
          onAction={() => {
            setRegionFilter('All');
            setQuery('');
          }}
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
          {filtered.map((dest) => (
            <DestinationCard key={dest.id} destination={dest} />
          ))}
        </div>
      )}
    </div>
  );
};
