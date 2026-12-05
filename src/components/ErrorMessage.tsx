import React from 'react';
import { AlertCircle } from 'lucide-react';

interface ErrorMessageProps {
  message: string;
  onRetry?: () => void;
  className?: string;
}

export const ErrorMessage: React.FC<ErrorMessageProps> = ({
  message,
  onRetry,
  className = '',
}) => (
  <div
    role="alert"
    className={`flex flex-wrap items-center justify-between gap-4 bg-red-50/90 border border-red-200 text-red-900 rounded-xl px-5 py-4 ${className}`}
  >
    <div className="flex items-start gap-3">
      <AlertCircle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
      <p className="text-sm font-medium">{message}</p>
    </div>
    {onRetry && (
      <button
        type="button"
        onClick={onRetry}
        className="px-3.5 py-1.5 text-xs font-semibold text-red-900 bg-white border border-red-200 rounded-lg hover:bg-red-100 transition-colors whitespace-nowrap"
      >
        Try again
      </button>
    )}
  </div>
);
