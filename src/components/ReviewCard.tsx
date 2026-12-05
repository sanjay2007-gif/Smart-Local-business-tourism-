import React, { useState } from 'react';
import { Flag, Star } from 'lucide-react';
import { ReviewItem } from '../types/tourism';

interface ReviewCardProps {
  review: ReviewItem;
  canReply?: boolean;
  onReply?: (reviewId: number, replyText: string) => Promise<void>;
  onReport?: (reviewId: number) => Promise<void>;
}

export const ReviewCard: React.FC<ReviewCardProps> = ({
  review,
  canReply = false,
  onReply,
  onReport,
}) => {
  const [replyOpen, setReplyOpen] = useState(false);
  const [replyText, setReplyText] = useState(review.ownerReply || '');
  const [saving, setSaving] = useState(false);

  const handleSaveReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onReply || !replyText.trim()) return;
    setSaving(true);
    try {
      await onReply(review.id, replyText.trim());
      setReplyOpen(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <article className="bg-white border border-stone-200/80 rounded-xl p-5">
      <div className="flex items-start justify-between gap-4 mb-2">
        <div>
          <div className="flex items-center gap-2 text-xs text-[#526057] mb-1">
            <span className="font-semibold text-[#17211B]">
              {review.touristName || 'Verified Guest'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular">
              {new Date(review.createdAt).toLocaleDateString('en-IN', {
                month: 'short',
                year: 'numeric',
              })}
            </span>
          </div>
          <h4 className="text-base font-semibold text-[#17211B]">{review.title}</h4>
        </div>

        <div className="flex items-center gap-1 shrink-0 font-mono-tabular text-sm font-semibold text-[#17211B]">
          <Star className="w-4 h-4 fill-[#8C6239] text-[#8C6239]" />
          <span>{review.rating}.0</span>
        </div>
      </div>

      <p className="text-sm text-[#526057] leading-relaxed">{review.comment}</p>

      {review.ownerReply && (
        <div className="mt-4 bg-[#F7F5F0] border border-stone-200/70 rounded-lg p-3.5">
          <p className="text-xs font-semibold text-[#163829] mb-1">Host Response</p>
          <p className="text-sm text-[#17211B]">{review.ownerReply}</p>
        </div>
      )}

      <div className="mt-3 pt-3 border-t border-stone-100 flex items-center justify-between gap-3">
        {canReply && !review.ownerReply && (
          <button
            type="button"
            onClick={() => setReplyOpen((prev) => !prev)}
            className="text-xs font-semibold text-[#163829] hover:underline"
          >
            {replyOpen ? 'Cancel reply' : 'Reply to guest'}
          </button>
        )}
        <div className="ml-auto">
          {onReport && !review.isReported && (
            <button
              type="button"
              onClick={() => onReport(review.id)}
              className="inline-flex items-center gap-1 text-xs text-[#526057] hover:text-red-700"
            >
              <Flag className="w-3 h-3" /> Report
            </button>
          )}
          {review.isReported && (
            <span className="text-xs text-[#B45309]">Flagged for review</span>
          )}
        </div>
      </div>

      {replyOpen && (
        <form onSubmit={handleSaveReply} className="mt-3 space-y-2">
          <textarea
            rows={2}
            value={replyText}
            onChange={(e) => setReplyText(e.target.value)}
            placeholder="Write a thoughtful reply..."
            className="w-full px-3 py-2 text-sm bg-[#F7F5F0] border border-stone-200 rounded-lg focus:outline-none focus:border-[#163829]"
            required
          />
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-1.5 text-xs font-semibold text-white bg-[#163829] rounded-lg hover:bg-[#1E4D3B]"
          >
            {saving ? 'Saving...' : 'Publish Reply'}
          </button>
        </form>
      )}
    </article>
  );
};
