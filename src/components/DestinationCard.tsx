import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { Destination } from '../types/tourism';
import { SafeImage } from './SafeImage';

export const DestinationCard: React.FC<{ destination: Destination }> = ({ destination }) => {
  return (
    <Link
      to={`/destinations/${destination.slug}`}
      className="group block bg-white border border-stone-200/90 rounded-lg overflow-hidden hover:-translate-y-0.5 hover:shadow-md transition-all duration-200"
    >
      <div className="aspect-[4/3] overflow-hidden bg-[#EFECE4]">
        <SafeImage
          src={destination.imageUrl}
          alt={destination.name}
          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
        />
      </div>
      <div className="p-5">
        <div className="flex items-center gap-1.5 text-xs text-[#526057] mb-1.5">
          <span>{destination.state}</span>
          <span aria-hidden="true">·</span>
          <span>{destination.region}</span>
          {typeof destination.businessCount === 'number' && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">{destination.businessCount} hosts</span>
            </>
          )}
        </div>
        <h3 className="text-lg font-semibold text-[#17211B] mb-1.5 group-hover:text-[#163829] transition-colors">
          {destination.name}
        </h3>
        <p className="text-sm text-[#526057] line-clamp-2 leading-relaxed mb-4">
          {destination.tagline}
        </p>
        <div className="flex items-center justify-between text-xs font-medium text-[#163829] pt-3 border-t border-stone-100">
          <span>Best: {destination.bestSeason}</span>
          <span className="inline-flex items-center gap-1 whitespace-nowrap">
            Explore <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </div>
      </div>
    </Link>
  );
};
