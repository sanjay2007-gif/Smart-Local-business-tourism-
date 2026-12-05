import React from 'react';
import { Link } from 'react-router-dom';
import { Heart, Star } from 'lucide-react';
import { BusinessSummary } from '../types/tourism';
import { useAuth } from '../context/AuthContext';
import { SafeImage } from './SafeImage';

interface BusinessCardProps {
  business: BusinessSummary;
  highlight?: boolean;
  showReason?: boolean;
}

export const BusinessCard: React.FC<BusinessCardProps> = ({
  business,
  highlight = false,
  showReason = true,
}) => {
  const { favouriteIds, toggleFavourite } = useAuth();
  const isFav = favouriteIds.has(business.id);

  const handleToggleFav = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    await toggleFavourite(business.id);
  };

  return (
    <article
      className={`group bg-white rounded-lg overflow-hidden border transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md flex flex-col ${
        highlight ? 'border-[#163829] ring-1 ring-[#163829]/20' : 'border-stone-200/90'
      }`}
    >
      <Link
        to={`/businesses/${business.slug}`}
        className="relative block aspect-[4/3] overflow-hidden bg-[#EFECE4]"
      >
        <SafeImage
          src={business.coverImageUrl}
          alt={business.name}
          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
        />
        <button
          type="button"
          onClick={handleToggleFav}
          aria-label={isFav ? 'Remove from favourites' : 'Save to favourites'}
          className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/95 hover:bg-white flex items-center justify-center text-[#17211B] shadow-sm transition-colors"
        >
          <Heart className={`w-4 h-4 ${isFav ? 'fill-red-600 text-red-600' : 'text-[#17211B]'}`} />
        </button>
      </Link>

      <div className="p-5 flex-1 flex flex-col">
        <div className="flex items-center flex-wrap gap-1.5 text-xs text-[#526057] mb-1.5">
          <span className="font-medium text-[#163829]">{business.categoryName}</span>
          <span aria-hidden="true">·</span>
          <span>{business.destinationName}</span>
          {business.reviewCount > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 font-mono-tabular text-[#17211B]">
                <Star className="w-3.5 h-3.5 fill-[#8C6239] text-[#8C6239]" />
                {business.averageRating.toFixed(1)} ({business.reviewCount})
              </span>
            </>
          )}
        </div>

        <Link to={`/businesses/${business.slug}`} className="block">
          <h3 className="text-lg font-semibold text-[#17211B] group-hover:text-[#163829] transition-colors mb-1.5 line-clamp-1">
            {business.name}
          </h3>
        </Link>

        <p className="text-sm text-[#526057] line-clamp-2 leading-relaxed mb-4 flex-1">
          {business.shortSummary}
        </p>

        {showReason && business.reason && (
          <p className="text-xs text-[#8C6239] font-medium mb-3 line-clamp-1">
            {business.reason}
          </p>
        )}

        <div className="pt-3 border-t border-stone-100 flex items-center justify-between gap-4">
          <div className="text-sm text-[#17211B]">
            <span className="font-mono-tabular font-semibold text-base">
              ₹{business.basePrice.toLocaleString('en-IN')}
            </span>
            <span className="text-xs text-[#526057]"> / {business.priceUnit}</span>
          </div>
          <Link
            to={`/businesses/${business.slug}`}
            className="text-xs font-semibold text-[#163829] hover:text-[#1E4D3B] whitespace-nowrap"
          >
            View details
          </Link>
        </div>
      </div>
    </article>
  );
};
