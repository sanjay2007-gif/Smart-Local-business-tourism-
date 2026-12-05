import React from 'react';
import { SlidersHorizontal, RotateCcw } from 'lucide-react';
import { BusinessCategory, Destination } from '../types/tourism';

export interface FilterState {
  destination: string;
  category: string;
  maxPrice: string;
  minRating: string;
  sort: string;
}

interface FilterPanelProps {
  filters: FilterState;
  destinations: Destination[];
  categories: BusinessCategory[];
  onChange: (next: FilterState) => void;
  onReset: () => void;
}

export const FilterPanel: React.FC<FilterPanelProps> = ({
  filters,
  destinations,
  categories,
  onChange,
  onReset,
}) => {
  const update = (key: keyof FilterState, value: string) => {
    onChange({ ...filters, [key]: value });
  };

  return (
    <div className="bg-white border border-stone-200/80 rounded-lg p-5">
      <div className="flex items-center justify-between gap-4 pb-4 mb-4 border-b border-stone-100">
        <div className="flex items-center gap-2 text-sm font-semibold text-[#17211B]">
          <SlidersHorizontal className="w-4 h-4 text-[#163829]" />
          <span>Refine Listings</span>
        </div>
        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#526057] hover:text-[#17211B] whitespace-nowrap"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div>
          <label className="block text-xs font-medium text-[#526057] mb-1.5">Destination</label>
          <select
            value={filters.destination}
            onChange={(e) => update('destination', e.target.value)}
            className="w-full px-3 py-2 text-sm bg-[#F7F5F0] border border-stone-200 rounded-lg text-[#17211B] focus:outline-none focus:border-[#163829]"
          >
            <option value="all">All Regions</option>
            {destinations.map((d) => (
              <option key={d.id} value={d.slug}>
                {d.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#526057] mb-1.5">Category</label>
          <select
            value={filters.category}
            onChange={(e) => update('category', e.target.value)}
            className="w-full px-3 py-2 text-sm bg-[#F7F5F0] border border-stone-200 rounded-lg text-[#17211B] focus:outline-none focus:border-[#163829]"
          >
            <option value="all">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#526057] mb-1.5">Max Price (INR)</label>
          <select
            value={filters.maxPrice}
            onChange={(e) => update('maxPrice', e.target.value)}
            className="w-full px-3 py-2 text-sm bg-[#F7F5F0] border border-stone-200 rounded-lg text-[#17211B] focus:outline-none focus:border-[#163829]"
          >
            <option value="">Any Budget</option>
            <option value="1500">Up to ₹1,500</option>
            <option value="3500">Up to ₹3,500</option>
            <option value="5500">Up to ₹5,500</option>
            <option value="8000">Up to ₹8,000</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#526057] mb-1.5">Minimum Rating</label>
          <select
            value={filters.minRating}
            onChange={(e) => update('minRating', e.target.value)}
            className="w-full px-3 py-2 text-sm bg-[#F7F5F0] border border-stone-200 rounded-lg text-[#17211B] focus:outline-none focus:border-[#163829]"
          >
            <option value="">All Ratings</option>
            <option value="4.5">4.5★ and above</option>
            <option value="4.0">4.0★ and above</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#526057] mb-1.5">Sort By</label>
          <select
            value={filters.sort}
            onChange={(e) => update('sort', e.target.value)}
            className="w-full px-3 py-2 text-sm bg-[#F7F5F0] border border-stone-200 rounded-lg text-[#17211B] focus:outline-none focus:border-[#163829]"
          >
            <option value="recommended">Recommended</option>
            <option value="rating">Highest Rated</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
          </select>
        </div>
      </div>
    </div>
  );
};
