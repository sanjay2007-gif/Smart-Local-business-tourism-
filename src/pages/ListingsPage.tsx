import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { LayoutGrid, Map as MapIcon } from 'lucide-react';
import { api, extractApiError } from '../services/api';
import { BusinessCategory, BusinessSummary, Destination } from '../types/tourism';
import { SearchBar } from '../components/SearchBar';
import { FilterPanel, FilterState } from '../components/FilterPanel';
import { BusinessCard } from '../components/BusinessCard';
import { MapExplorer } from '../components/MapExplorer';
import { CardSkeletonGrid } from '../components/LoadingSpinner';
import { ErrorMessage } from '../components/ErrorMessage';
import { EmptyState } from '../components/EmptyState';

export const ListingsPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [categories, setCategories] = useState<BusinessCategory[]>([]);
  const [businesses, setBusinesses] = useState<BusinessSummary[]>([]);
  const [viewMode, setViewMode] = useState<'grid' | 'map'>('map');
  const [selectedBizId, setSelectedBizId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const q = searchParams.get('q') || '';
  const filters: FilterState = {
    destination: searchParams.get('destination') || 'all',
    category: searchParams.get('category') || 'all',
    maxPrice: searchParams.get('maxPrice') || '',
    minRating: searchParams.get('minRating') || '',
    sort: searchParams.get('sort') || 'recommended',
  };

  useEffect(() => {
    Promise.all([api.get('/destinations'), api.get('/categories')])
      .then(([d, c]) => {
        setDestinations(d.data.destinations || []);
        setCategories(c.data.categories || []);
      })
      .catch(() => {});
  }, []);

  const fetchListings = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get('/businesses', {
        params: {
          q: q || undefined,
          destination: filters.destination !== 'all' ? filters.destination : undefined,
          category: filters.category !== 'all' ? filters.category : undefined,
          maxPrice: filters.maxPrice || undefined,
          minRating: filters.minRating || undefined,
          sort: filters.sort,
        },
      });
      setBusinesses(res.data.businesses || []);
    } catch (err) {
      setError(extractApiError(err, 'Unable to load local businesses.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchListings();
  }, [searchParams.toString()]);

  const updateParams = (updates: Record<string, string>) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(updates).forEach(([key, val]) => {
      if (!val || val === 'all') next.delete(key);
      else next.set(key, val);
    });
    setSearchParams(next);
  };

  const resetAll = () => {
    setSearchParams(new URLSearchParams());
    setSelectedBizId(null);
  };

  const markers = useMemo(
    () =>
      businesses.map((b) => ({
        id: b.id,
        title: b.name,
        subtitle: `${b.categoryName} · ${b.destinationName}`,
        latitude: b.latitude,
        longitude: b.longitude,
        priceLabel: `₹${b.basePrice.toLocaleString('en-IN')} / ${b.priceUnit}`,
        href: `/businesses/${b.slug}`,
      })),
    [businesses],
  );

  const selectedBiz = useMemo(
    () => businesses.find((b) => b.id === selectedBizId) || null,
    [businesses, selectedBizId],
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl sm:text-4xl font-semibold text-[#17211B]">
            Local Stays, Guides & Experiences
          </h1>
          <p className="text-sm text-[#526057] mt-1">
            {loading ? 'Searching verified listings...' : `${businesses.length} verified local businesses`}
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-white border border-stone-200 rounded-lg self-start">
          <button
            type="button"
            onClick={() => setViewMode('map')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              viewMode === 'map'
                ? 'bg-[#163829] text-white'
                : 'text-[#526057] hover:text-[#17211B]'
            }`}
          >
            <MapIcon className="w-3.5 h-3.5" /> Split Map
          </button>
          <button
            type="button"
            onClick={() => setViewMode('grid')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              viewMode === 'grid'
                ? 'bg-[#163829] text-white'
                : 'text-[#526057] hover:text-[#17211B]'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" /> Grid View
          </button>
        </div>
      </div>

      <SearchBar
        initialQuery={q}
        initialDestination={filters.destination}
        initialCategory={filters.category}
        destinations={destinations}
        categories={categories}
        compact
        onSearch={(p) =>
          updateParams({
            q: p.q,
            destination: p.destination,
            category: p.category,
          })
        }
      />

      <FilterPanel
        filters={filters}
        destinations={destinations}
        categories={categories}
        onChange={(next) =>
          updateParams({
            destination: next.destination,
            category: next.category,
            maxPrice: next.maxPrice,
            minRating: next.minRating,
            sort: next.sort,
          })
        }
        onReset={resetAll}
      />

      {error && <ErrorMessage message={error} onRetry={fetchListings} />}

      {loading ? (
        <CardSkeletonGrid count={6} />
      ) : businesses.length === 0 ? (
        <EmptyState
          title="No matching tourism businesses found"
          description="Try broadening your budget, removing rating restrictions, or resetting search filters."
          actionLabel="Reset filters"
          onAction={resetAll}
        />
      ) : viewMode === 'map' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-6">
            {businesses.map((biz) => (
              <div key={biz.id} onMouseEnter={() => setSelectedBizId(biz.id)}>
                <BusinessCard business={biz} highlight={selectedBizId === biz.id} />
              </div>
            ))}
          </div>

          <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-4">
            <MapExplorer
              markers={markers}
              selectedId={selectedBizId}
              onSelectMarker={(id) => setSelectedBizId(Number(id))}
              heightClass="h-[520px]"
            />
            {selectedBiz && (
              <div className="bg-white border border-stone-200 rounded-lg p-4 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-xs text-[#526057]">
                    {selectedBiz.categoryName} · {selectedBiz.destinationName}
                  </p>
                  <p className="text-sm font-semibold text-[#17211B] truncate">
                    {selectedBiz.name}
                  </p>
                  <p className="text-xs font-mono-tabular text-[#163829] mt-0.5">
                    ₹{selectedBiz.basePrice.toLocaleString('en-IN')} / {selectedBiz.priceUnit}
                  </p>
                </div>
                <Link
                  to={`/businesses/${selectedBiz.slug}`}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#163829] hover:bg-[#1E4D3B] rounded-lg whitespace-nowrap shrink-0"
                >
                  Inspect
                </Link>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
          {businesses.map((biz) => (
            <BusinessCard key={biz.id} business={biz} />
          ))}
        </div>
      )}
    </div>
  );
};
