import React, { useState } from 'react';
import { Search } from 'lucide-react';
import { BusinessCategory, Destination } from '../types/tourism';

interface SearchBarProps {
  initialQuery?: string;
  initialDestination?: string;
  initialCategory?: string;
  destinations?: Destination[];
  categories?: BusinessCategory[];
  onSearch: (params: { q: string; destination: string; category: string }) => void;
  compact?: boolean;
}

export const SearchBar: React.FC<SearchBarProps> = ({
  initialQuery = '',
  initialDestination = 'all',
  initialCategory = 'all',
  destinations = [],
  categories = [],
  onSearch,
  compact = false,
}) => {
  const [q, setQ] = useState(initialQuery);
  const [destination, setDestination] = useState(initialDestination);
  const [category, setCategory] = useState(initialCategory);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSearch({ q: q.trim(), destination, category });
  };

  return (
    <form
      onSubmit={handleSubmit}
      className={`bg-white border border-stone-200/90 rounded-lg shadow-sm p-2.5 flex flex-col md:flex-row items-stretch md:items-center gap-2.5 ${
        compact ? '' : 'max-w-4xl w-full'
      }`}
    >
      <div className="flex-1 flex items-center gap-2.5 px-3 py-2 border-b md:border-b-0 md:border-r border-stone-200">
        <Search className="w-4 h-4 text-[#526057] shrink-0" />
        <input
          type="text"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search homestays, coffee estates, pottery, guides..."
          aria-label="Search destinations or local businesses"
          className="w-full text-sm text-[#17211B] placeholder:text-[#526057]/70 focus:outline-none bg-transparent"
        />
      </div>

      {destinations.length > 0 && (
        <div className="md:w-44 px-3 py-2 border-b md:border-b-0 md:border-r border-stone-200">
          <select
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
            aria-label="Filter by destination"
            className="w-full text-sm text-[#17211B] bg-transparent focus:outline-none cursor-pointer"
          >
            <option value="all">All Destinations</option>
            {destinations.map((d) => (
              <option key={d.id} value={d.slug}>
                {d.name}
              </option>
            ))}
          </select>
        </div>
      )}

      {categories.length > 0 && (
        <div className="md:w-48 px-3 py-2">
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label="Filter by category"
            className="w-full text-sm text-[#17211B] bg-transparent focus:outline-none cursor-pointer"
          >
            <option value="all">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      )}

      <button
        type="submit"
        className="px-6 py-2.5 text-sm font-semibold text-white bg-[#163829] hover:bg-[#1E4D3B] rounded-lg transition-colors whitespace-nowrap shrink-0"
      >
        Explore
      </button>
    </form>
  );
};
