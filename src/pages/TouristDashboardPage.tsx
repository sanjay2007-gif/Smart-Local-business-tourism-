import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bell,
  Calendar,
  Compass,
  Heart,
  History,
  Star,
  User,
} from 'lucide-react';
import { api, extractApiError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import {
  BookingRecord,
  BusinessSummary,
  NotificationRecord,
  ReviewItem,
} from '../types/tourism';
import { DashboardSidebar, SidebarTabItem } from '../components/DashboardSidebar';
import { BusinessCard } from '../components/BusinessCard';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { EmptyState } from '../components/EmptyState';
import { ErrorMessage } from '../components/ErrorMessage';
import { ConfirmationModal } from '../components/ConfirmationModal';

export const TouristDashboardPage: React.FC = () => {
  const { profile, loading: authLoading, signInWithGoogle, refreshProfile } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState('upcoming');
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [favourites, setFavourites] = useState<BusinessSummary[]>([]);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [recommendations, setRecommendations] = useState<BusinessSummary[]>([]);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Cancel booking confirmation
  const [cancelBookingId, setCancelBookingId] = useState<number | null>(null);
  const [cancelling, setCancelling] = useState(false);

  // Review modal state
  const [reviewBooking, setReviewBooking] = useState<BookingRecord | null>(null);
  const [rating, setRating] = useState(5);
  const [revTitle, setRevTitle] = useState('');
  const [revComment, setRevComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  // Profile form state
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [preferredRegion, setPreferredRegion] = useState('');
  const [bio, setBio] = useState('');
  const [profileSaved, setProfileSaved] = useState<string | null>(null);

  const loadAll = async () => {
    if (!profile) return;
    setLoading(true);
    setError(null);
    try {
      const [bkRes, favRes, revRes, recRes, notifRes] = await Promise.all([
        api.get('/bookings/my'),
        api.get('/favourites'),
        api.get('/reviews/my'),
        api.get('/recommendations', { params: { limit: 6 } }),
        api.get('/notifications'),
      ]);
      setBookings(bkRes.data.bookings || []);
      setFavourites(favRes.data.favourites || []);
      setReviews(revRes.data.reviews || []);
      setRecommendations(recRes.data.recommendations || []);
      setNotifications(notifRes.data.notifications || []);
    } catch (err) {
      setError(extractApiError(err, 'Unable to load dashboard data.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (profile) {
      setFullName(profile.fullName || '');
      setPhone(profile.phone || '');
      setPreferredRegion(profile.preferredRegion || '');
      setBio(profile.bio || '');
      loadAll();
    } else if (!authLoading) {
      setLoading(false);
    }
  }, [profile?.uid, authLoading]);

  const upcomingBookings = bookings.filter((b) => ['Pending', 'Confirmed'].includes(b.status));
  const pastBookings = bookings.filter((b) =>
    ['Completed', 'Cancelled', 'Rejected'].includes(b.status),
  );
  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const sidebarItems: SidebarTabItem[] = [
    { id: 'upcoming', label: 'Upcoming Bookings', icon: Calendar, badge: upcomingBookings.length },
    { id: 'past', label: 'Previous Bookings', icon: History },
    { id: 'favourites', label: 'Saved Favourites', icon: Heart, badge: favourites.length },
    { id: 'recommended', label: 'Recommended', icon: Compass },
    { id: 'reviews', label: 'My Reviews', icon: Star },
    { id: 'notifications', label: 'Notifications', icon: Bell, badge: unreadCount },
    { id: 'profile', label: 'Profile & Settings', icon: User },
  ];

  const handleCancelBooking = async () => {
    if (!cancelBookingId) return;
    setCancelling(true);
    try {
      const res = await api.patch(`/bookings/${cancelBookingId}/status`, { status: 'Cancelled' });
      setBookings((prev) =>
        prev.map((b) => (b.id === cancelBookingId ? { ...b, status: res.data.booking.status } : b)),
      );
      setCancelBookingId(null);
    } catch (err) {
      setError(extractApiError(err, 'Unable to cancel booking.'));
    } finally {
      setCancelling(false);
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewBooking) return;
    setSubmittingReview(true);
    try {
      await api.post('/reviews', {
        bookingId: reviewBooking.id,
        rating,
        title: revTitle,
        comment: revComment,
      });
      setReviewBooking(null);
      setRevTitle('');
      setRevComment('');
      await loadAll();
    } catch (err) {
      setError(extractApiError(err, 'Unable to submit review.'));
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileSaved(null);
    try {
      await api.put('/users/profile', { fullName, phone, preferredRegion, bio });
      await refreshProfile();
      setProfileSaved('Profile updated successfully.');
    } catch (err) {
      setError(extractApiError(err, 'Unable to update profile.'));
    }
  };

  const handleMarkAllRead = async () => {
    await api.patch('/notifications/read-all');
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
  };

  if (authLoading || loading) return <LoadingSpinner label="Loading tourist dashboard..." />;

  if (!profile) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16">
        <EmptyState
          title="Sign in to view your Tourist Dashboard"
          description="Track booking requests, manage saved homestays, submit verified reviews, and access personalized recommendations."
          actionLabel="Sign In with Google"
          onAction={signInWithGoogle}
        />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="flex flex-col lg:flex-row gap-8 items-start">
        <DashboardSidebar
          title="Traveler Workspace"
          subtitle={profile.email}
          items={sidebarItems}
          activeId={tab}
          onSelect={setTab}
        />

        <main className="flex-1 min-w-0 space-y-6 w-full">
          {error && <ErrorMessage message={error} onRetry={loadAll} />}

          {(tab === 'upcoming' || tab === 'past') && (
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h1 className="text-2xl font-semibold text-[#17211B]">
                  {tab === 'upcoming' ? 'Upcoming & Pending Bookings' : 'Booking History'}
                </h1>
                <Link
                  to="/listings"
                  className="text-xs font-semibold text-[#163829] hover:underline"
                >
                  Browse more stays
                </Link>
              </div>

              {(tab === 'upcoming' ? upcomingBookings : pastBookings).length === 0 ? (
                <EmptyState
                  title={tab === 'upcoming' ? 'No upcoming bookings' : 'No previous bookings yet'}
                  description="Explore verified homestays, local guides, and craft workshops across India."
                  actionLabel="Explore Listings"
                  onAction={() => navigate('/listings')}
                />
              ) : (
                <div className="space-y-4">
                  {(tab === 'upcoming' ? upcomingBookings : pastBookings).map((b) => (
                    <div
                      key={b.id}
                      className="bg-white border border-stone-200/80 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center flex-wrap gap-2 text-xs text-[#526057]">
                          <span className="font-mono-tabular font-semibold text-[#17211B]">
                            {b.bookingCode}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={`font-semibold ${
                              b.status === 'Confirmed' || b.status === 'Completed'
                                ? 'text-[#15803D]'
                                : b.status === 'Pending'
                                  ? 'text-[#B45309]'
                                  : 'text-red-700'
                            }`}
                          >
                            {b.status}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-tabular">
                            {b.startDate} to {b.endDate}
                          </span>
                        </div>
                        <Link
                          to={`/businesses/${b.businessSlug}`}
                          className="text-base font-semibold text-[#17211B] hover:text-[#163829]"
                        >
                          {b.businessName}
                        </Link>
                        <p className="text-sm text-[#526057]">
                          {b.serviceTitle} · {b.guests} guests
                        </p>
                        {b.ownerNote && (
                          <p className="text-xs text-[#163829] pt-1">Host note: {b.ownerNote}</p>
                        )}
                      </div>

                      <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                        <span className="font-mono-tabular text-lg font-semibold text-[#17211B]">
                          ₹{b.totalPrice.toLocaleString('en-IN')}
                        </span>

                        {['Pending', 'Confirmed'].includes(b.status) && (
                          <button
                            type="button"
                            onClick={() => setCancelBookingId(b.id)}
                            className="px-3.5 py-1.5 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg"
                          >
                            Cancel Booking
                          </button>
                        )}

                        {b.status === 'Completed' && !b.hasReview && (
                          <button
                            type="button"
                            onClick={() => setReviewBooking(b)}
                            className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#163829] hover:bg-[#1E4D3B] rounded-lg"
                          >
                            Write Verified Review
                          </button>
                        )}
                        {b.status === 'Completed' && b.hasReview && (
                          <span className="text-xs text-[#526057]">Review submitted</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {tab === 'favourites' && (
            <section className="space-y-4">
              <h1 className="text-2xl font-semibold text-[#17211B]">Saved Favourites</h1>
              {favourites.length === 0 ? (
                <EmptyState
                  title="No saved businesses yet"
                  description="Tap the heart icon on any stay, guide, or craft guild to keep it handy."
                  actionLabel="Discover Stays"
                  onAction={() => navigate('/listings')}
                />
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {favourites.map((biz) => (
                    <BusinessCard key={biz.id} business={biz} />
                  ))}
                </div>
              )}
            </section>
          )}

          {tab === 'recommended' && (
            <section className="space-y-4">
              <div>
                <h1 className="text-2xl font-semibold text-[#17211B]">
                  Personalized Recommendations
                </h1>
                <p className="text-sm text-[#526057] mt-1">
                  Ranked by your preferred region, saved categories, and verified guest ratings.
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {recommendations.map((biz) => (
                  <BusinessCard key={biz.id} business={biz} />
                ))}
              </div>
            </section>
          )}

          {tab === 'reviews' && (
            <section className="space-y-4">
              <h1 className="text-2xl font-semibold text-[#17211B]">Your Submitted Reviews</h1>
              {reviews.length === 0 ? (
                <EmptyState
                  title="No reviews submitted yet"
                  description="Once a host marks your booking Completed, you can share a verified review from Booking History."
                />
              ) : (
                <div className="space-y-4">
                  {reviews.map((rev) => (
                    <div
                      key={rev.id}
                      className="bg-white border border-stone-200/80 rounded-xl p-5 space-y-2"
                    >
                      <div className="flex justify-between items-center">
                        <Link
                          to={`/businesses/${rev.businessSlug}`}
                          className="text-sm font-semibold text-[#163829] hover:underline"
                        >
                          {rev.businessName}
                        </Link>
                        <span className="font-mono-tabular text-sm font-semibold">
                          ★ {rev.rating}.0
                        </span>
                      </div>
                      <h3 className="text-base font-semibold text-[#17211B]">{rev.title}</h3>
                      <p className="text-sm text-[#526057]">{rev.comment}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {tab === 'notifications' && (
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h1 className="text-2xl font-semibold text-[#17211B]">Notifications</h1>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={handleMarkAllRead}
                    className="text-xs font-semibold text-[#163829] hover:underline"
                  >
                    Mark all read
                  </button>
                )}
              </div>
              {notifications.length === 0 ? (
                <EmptyState
                  title="You are all caught up"
                  description="Booking updates and host responses will appear here."
                />
              ) : (
                <div className="space-y-3">
                  {notifications.map((n) => (
                    <div
                      key={n.id}
                      className={`bg-white border rounded-xl p-4 ${
                        n.isRead ? 'border-stone-200/70' : 'border-[#163829]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <p className="text-sm font-semibold text-[#17211B]">{n.title}</p>
                        <span className="font-mono-tabular text-xs text-[#526057]">
                          {new Date(n.createdAt).toLocaleDateString('en-IN')}
                        </span>
                      </div>
                      <p className="text-sm text-[#526057]">{n.message}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {tab === 'profile' && (
            <section className="space-y-6">
              <form
                onSubmit={handleSaveProfile}
                className="bg-white border border-stone-200/80 rounded-xl p-6 space-y-4"
              >
                <h1 className="text-2xl font-semibold text-[#17211B]">Profile Settings</h1>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#526057] mb-1">
                      Full Name
                    </label>
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      required
                      className="w-full px-3 py-2 text-sm bg-[#F7F5F0] border border-stone-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#526057] mb-1">Phone</label>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98..."
                      className="w-full px-3 py-2 text-sm bg-[#F7F5F0] border border-stone-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#526057] mb-1">
                      Preferred Region
                    </label>
                    <select
                      value={preferredRegion}
                      onChange={(e) => setPreferredRegion(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-[#F7F5F0] border border-stone-200 rounded-lg"
                    >
                      <option value="">Any Region</option>
                      <option value="Western Ghats">Western Ghats</option>
                      <option value="Trans-Himalaya">Trans-Himalaya</option>
                      <option value="Deccan Plateau">Deccan Plateau</option>
                      <option value="High Himalaya">High Himalaya</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#526057] mb-1">Bio</label>
                  <textarea
                    rows={3}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="Share your travel interests..."
                    className="w-full px-3 py-2 text-sm bg-[#F7F5F0] border border-stone-200 rounded-lg"
                  />
                </div>
                {profileSaved && (
                  <p className="text-xs font-semibold text-[#15803D]">{profileSaved}</p>
                )}
                <button
                  type="submit"
                  className="px-5 py-2.5 text-sm font-semibold text-white bg-[#163829] hover:bg-[#1E4D3B] rounded-lg"
                >
                  Save Profile
                </button>
              </form>

              {profile.role === 'tourist' && (
                <div className="bg-white border border-stone-200/80 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h2 className="text-lg font-semibold text-[#17211B]">
                      Run a Homestay, Tour, or Craft Workshop?
                    </h2>
                    <p className="text-sm text-[#526057] mt-1">
                      Activate your Business Owner workspace to publish listings and manage bookings.
                    </p>
                  </div>
                  <Link
                    to="/business-dashboard"
                    className="px-5 py-2.5 text-sm font-semibold text-white bg-[#163829] hover:bg-[#1E4D3B] rounded-lg whitespace-nowrap self-start sm:self-center"
                  >
                    Open Host Portal
                  </Link>
                </div>
              )}
            </section>
          )}
        </main>
      </div>

      <ConfirmationModal
        isOpen={cancelBookingId !== null}
        title="Cancel this booking?"
        message="This will update the booking status to Cancelled and notify the business host."
        confirmLabel="Confirm Cancellation"
        destructive
        busy={cancelling}
        onConfirm={handleCancelBooking}
        onCancel={() => setCancelBookingId(null)}
      />

      {reviewBooking && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSubmitReview}
            className="bg-white border border-stone-200 rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl"
          >
            <h3 className="text-lg font-semibold text-[#17211B]">
              Review {reviewBooking.businessName}
            </h3>
            <div>
              <label className="block text-xs font-medium text-[#526057] mb-1">Rating</label>
              <select
                value={rating}
                onChange={(e) => setRating(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm bg-[#F7F5F0] border border-stone-200 rounded-lg"
              >
                <option value={5}>5 Stars — Exceptional</option>
                <option value={4}>4 Stars — Very Good</option>
                <option value={3}>3 Stars — Good</option>
                <option value={2}>2 Stars — Fair</option>
                <option value={1}>1 Star — Needs Improvement</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#526057] mb-1">Headline</label>
              <input
                type="text"
                value={revTitle}
                onChange={(e) => setRevTitle(e.target.value)}
                placeholder="Summarize your experience"
                required
                className="w-full px-3 py-2 text-sm bg-[#F7F5F0] border border-stone-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#526057] mb-1">Your Review</label>
              <textarea
                rows={4}
                value={revComment}
                onChange={(e) => setRevComment(e.target.value)}
                placeholder="Share helpful details for fellow travelers..."
                required
                className="w-full px-3 py-2 text-sm bg-[#F7F5F0] border border-stone-200 rounded-lg"
              />
            </div>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setReviewBooking(null)}
                className="px-4 py-2 text-sm font-medium text-[#17211B] bg-[#EFECE4] rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submittingReview}
                className="px-4 py-2 text-sm font-semibold text-white bg-[#163829] rounded-lg hover:bg-[#1E4D3B]"
              >
                {submittingReview ? 'Submitting...' : 'Submit Review'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
