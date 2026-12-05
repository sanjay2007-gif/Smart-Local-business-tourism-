import React from 'react';
import { Loader2 } from 'lucide-react';

export const LoadingSpinner: React.FC<{ label?: string; className?: string }> = ({
  label = 'Loading...',
  className = '',
}) => (
  <div className={`flex items-center justify-center gap-2.5 py-12 text-[#526057] ${className}`}>
    <Loader2 className="w-5 h-5 animate-spin text-[#163829]" />
    <span className="text-sm font-medium">{label}</span>
  </div>
);

export const CardSkeletonGrid: React.FC<{ count?: number }> = ({ count = 6 }) => (
  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
    {Array.from({ length: count }).map((_, idx) => (
      <div
        key={idx}
        className="bg-white border border-stone-200/80 rounded-xl overflow-hidden animate-pulse"
      >
        <div className="aspect-[4/3] bg-[#EFECE4]" />
        <div className="p-5 space-y-3">
          <div className="h-3 w-2/5 bg-[#EFECE4] rounded" />
          <div className="h-5 w-4/5 bg-[#EFECE4] rounded" />
          <div className="h-3.5 w-full bg-[#EFECE4] rounded" />
          <div className="pt-2 flex justify-between items-center">
            <div className="h-4 w-24 bg-[#EFECE4] rounded" />
            <div className="h-4 w-20 bg-[#EFECE4] rounded" />
          </div>
        </div>
      </div>
    ))}
  </div>
);
