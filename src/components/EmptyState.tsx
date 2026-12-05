import React from 'react';
import { Compass } from 'lucide-react';

interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  title,
  description,
  actionLabel,
  onAction,
}) => (
  <div className="bg-white border border-stone-200/80 rounded-xl p-10 text-center max-w-lg mx-auto my-6">
    <div className="w-11 h-11 rounded-full bg-[#EFECE4] text-[#163829] flex items-center justify-center mx-auto mb-4">
      <Compass className="w-5 h-5" />
    </div>
    <h3 className="text-lg font-semibold text-[#17211B] mb-2">{title}</h3>
    <p className="text-sm text-[#526057] leading-relaxed mb-6">{description}</p>
    {actionLabel && onAction && (
      <button
        type="button"
        onClick={onAction}
        className="px-5 py-2.5 text-sm font-medium text-white bg-[#163829] hover:bg-[#1E4D3B] rounded-lg transition-colors whitespace-nowrap"
      >
        {actionLabel}
      </button>
    )}
  </div>
);
