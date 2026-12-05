import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CalendarPlus,
  Heart,
  Mail,
  MapPin,
  Phone,
  Star,
} from 'lucide-react';
import { api, extractApiError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import {
  BusinessImage,
  BusinessService,
  BusinessSummary,
  ItineraryRecord,
  ReviewItem,
} from '../types/tourism';
import { SafeImage } from '../components/SafeImage';
import { BookingForm } from '../components/BookingForm';
import { MapExplorer } from '../components/MapExplorer';
import { ReviewCard } from '../components/ReviewCard';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { ErrorMessage } from '../components/ErrorMessage';

export const BusinessDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const { profile, favouriteIds, toggleFavourite, signInWithGoogle } = useAuth();

  const [business, setBusiness] = useState<BusinessSummary | null>(null);
  const [images, setImages] = useState<BusinessImage[]>([]);
  const [services, setServices] = useState<BusinessService[]>([]);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [selectedServiceId, setSelectedServiceId] = useState<number | null>(null);

  const [itineraries, setItineraries] = useState<ItineraryRecord[]>([]);
  const [itineraryModalOpen, setItineraryModalOpen] = useState(false);
  const [targetItineraryId, setTargetItineraryId] = useState<string>('new');
  const [newTripTitle, setNewTripTitle] = useState('');
  const [dayNumber, setDayNumber] = useState(1);
  const [itineraryMsg, setItineraryMsg] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    if (!slug) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.get(`/businesses/${slug}`);
      setBusiness(res.data.business);
      setImages(res.data.images || []);
      const svcList: BusinessService[] = res.data.services || [];
      setServices(svcList);
      if (svcList.length > 0) setSelectedServiceId(svcList[0].id);
      setReviews(res.data.reviews || []);
    } catch (err) {
      setError(extractApiError(err, 'Unable to load business profile.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [slug]);

  const openItineraryModal = async () => {
    if (!profile) {
      await signInWithGoogle();
      return;
    }
    setItineraryMsg(null);
    try {
      const res = await api.get('/itineraries');
      const list: ItineraryRecord[] = res.data.itineraries || [];
      setItineraries(list);
      if (list.length > 0) setTargetItineraryId(String(list[0].id));
      else setTargetItineraryId('new');
      setItineraryModalOpen(true);
    } catch (err) {
      setError(extractApiError(err, 'Unable to load your itineraries.'));
    }
  };

  const handleAddToItinerary = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!business) return;
    try {
      let tripId = Number(targetItineraryId);
      if (targetItineraryId === 'new') {
        const created = await api.post('/itineraries', {
          title: newTripTitle.trim() || `${business.destinationName} Escape`,
          destinationId: business.destinationId,
        });
        tripId = created.data.itinerary.id;
      }

      await api.post(`/itineraries/${tripId}/items`, {
        dayNumber,
        timeSlot: '10:00',
        title: business.name,
        category: business.categoryName,
        businessId: business.id,
        notes: business.shortSummary,
      });

      setItineraryMsg('Added to your travel itinerary.');
      setTimeout(() => setItineraryModalOpen(false), 1100);
    } catch (err) {
      setItineraryMsg(extractApiError(err, 'Failed to add to itinerary.'));
    }
  };

  const handleReportReview = async (reviewId: number) => {
    if (!profile) {
      await signInWithGoogle();
      return;
    }
    try {
      await api.post(`/reviews/${reviewId}/report`, { reason: 'Reported by visitor' });
      setReviews((prev) => prev.map((r) => (r.id === reviewId ? { ...r, isReported: true } : r)));
    } catch (err) {
      setError(extractApiError(err, 'Unable to report review.'));
    }
  };

  if (loading) return <LoadingSpinner label="Loading business profile..." />;
  if (error || !business) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12">
        <ErrorMessage message={error || 'Business listing not found.'} onRetry={load} />
      </div>
    );
  }

  const isFav = favouriteIds.has(business.id);
  const canReply = Boolean(profile && (profile.uid === business.ownerUid || profile.role === 'admin'));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Link
          to="/listings"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#526057] hover:text-[#17211B]"
        >
          <ArrowLeft className="w-4 h-4" /> Back to listings
        </Link>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={openItineraryModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#17211B] bg-white border border-stone-200 rounded-lg hover:bg-[#EFECE4] transition-colors whitespace-nowrap"
          >
            <CalendarPlus className="w-4 h-4 text-[#163829]" /> Add to Itinerary
          </button>
          <button
            type="button"
            onClick={() => toggleFavourite(business.id)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#17211B] bg-white border border-stone-200 rounded-lg hover:bg-[#EFECE4] transition-colors whitespace-nowrap"
          >
            <Heart className={`w-4 h-4 ${isFav ? 'fill-red-600 text-red-600' : 'text-[#17211B]'}`} />
            {isFav ? 'Saved' : 'Save'}
          </button>
        </div>
      </div>

      {/* Gallery + Primary Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Main Content */}
        <div className="lg:col-span-7 space-y-8">
          <div className="space-y-3">
            <div className="aspect-[16/10] rounded-2xl overflow-hidden bg-[#EFECE4]">
              <SafeImage
                src={business.coverImageUrl}
                alt={business.name}
                className="w-full h-full object-cover"
              />
            </div>
            {images.length > 1 && (
              <div className="grid grid-cols-3 gap-3">
                {images.slice(1, 4).map((img) => (
                  <div key={img.id} className="aspect-[4/3] rounded-xl overflow-hidden bg-[#EFECE4]">
                    <SafeImage
                      src={img.imageUrl}
                      alt={img.caption || business.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <div className="flex items-center flex-wrap gap-2 text-xs text-[#526057] mb-2">
              <span className="font-semibold text-[#163829]">{business.categoryName}</span>
              <span aria-hidden="true">·</span>
              <Link to={`/destinations/${business.destinationSlug}`} className="hover:underline">
                {business.destinationName}, {business.destinationState}
              </Link>
              {business.reviewCount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 font-mono-tabular text-[#17211B] font-semibold">
                    <Star className="w-3.5 h-3.5 fill-[#8C6239] text-[#8C6239]" />
                    {business.averageRating.toFixed(1)} ({business.reviewCount} verified reviews)
                  </span>
                </>
              )}
            </div>

            <h1 className="text-3xl sm:text-4xl font-semibold text-[#17211B] mb-3">
              {business.name}
            </h1>
            <p className="text-base text-[#526057] leading-relaxed">{business.description}</p>
          </div>

          {/* Services Offered */}
          <section className="pt-6 border-t border-stone-200">
            <h2 className="text-xl font-semibold text-[#17211B] mb-4">
              Available Services & Packages
            </h2>
            <div className="space-y-3">
              {services.map((svc) => {
                const selected = selectedServiceId === svc.id;
                return (
                  <div
                    key={svc.id}
                    className={`bg-white border rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors ${
                      selected ? 'border-[#163829] ring-1 ring-[#163829]/20' : 'border-stone-200/80'
                    }`}
                  >
                    <div>
                      <h3 className="text-base font-semibold text-[#17211B]">{svc.title}</h3>
                      <p className="text-sm text-[#526057] mt-1">{svc.description}</p>
                      <p className="text-xs text-[#526057] mt-2 font-mono-tabular">
                        {svc.durationLabel} · Up to {svc.maxGuests} guests
                      </p>
                    </div>
                    <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                      <p className="font-mono-tabular text-lg font-semibold text-[#17211B]">
                        ₹{svc.price.toLocaleString('en-IN')}
                        <span className="text-xs font-normal text-[#526057]">/{svc.priceUnit}</span>
                      </p>
                      <button
                        type="button"
                        onClick={() => setSelectedServiceId(svc.id)}
                        className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                          selected
                            ? 'bg-[#163829] text-white'
                            : 'bg-[#EFECE4] text-[#17211B] hover:bg-stone-300/60'
                        }`}
                      >
                        {selected ? 'Selected' : 'Select Service'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Host & Contact Information */}
          <section className="pt-6 border-t border-stone-200">
            <h2 className="text-xl font-semibold text-[#17211B] mb-4">
              Host & Location Details
            </h2>
            <div className="bg-white border border-stone-200/80 rounded-xl p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-stone-100">
                <div>
                  <p className="text-xs text-[#526057]">Hosted by</p>
                  <p className="text-base font-semibold text-[#17211B]">{business.ownerName}</p>
                  {business.ownerBio && (
                    <p className="text-sm text-[#526057] mt-1">{business.ownerBio}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm text-[#17211B]">
                <div className="flex items-start gap-2">
                  <MapPin className="w-4 h-4 text-[#163829] shrink-0 mt-0.5" />
                  <span>{business.address}</span>
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <Phone className="w-4 h-4 text-[#163829] shrink-0" />
                    <span className="font-mono-tabular">{business.contactPhone}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Mail className="w-4 h-4 text-[#163829] shrink-0" />
                    <span>{business.contactEmail}</span>
                  </div>
                </div>
              </div>

              <MapExplorer
                markers={[
                  {
                    id: business.id,
                    title: business.name,
                    subtitle: business.address || business.destinationName,
                    latitude: business.latitude,
                    longitude: business.longitude,
                  },
                ]}
                center={[business.latitude, business.longitude]}
                zoom={13}
                heightClass="h-[260px]"
              />
            </div>
          </section>

          {/* Verified Reviews */}
          <section className="pt-6 border-t border-stone-200 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold text-[#17211B]">
                Verified Guest Reviews ({reviews.length})
              </h2>
              <p className="text-xs text-[#526057]">
                Only guests with completed bookings may review
              </p>
            </div>

            {reviews.length === 0 ? (
              <p className="text-sm text-[#526057] bg-white border border-stone-200/80 rounded-xl p-6">
                No verified reviews yet. Be the first guest to share feedback after your stay.
              </p>
            ) : (
              <div className="space-y-4">
                {reviews.map((rev) => (
                  <ReviewCard
                    key={rev.id}
                    review={rev}
                    canReply={canReply}
                    onReport={handleReportReview}
                    onReply={async (id, replyText) => {
                      const res = await api.post(`/reviews/${id}/reply`, { ownerReply: replyText });
                      setReviews((prev) =>
                        prev.map((item) =>
                          item.id === id ? { ...item, ownerReply: res.data.review.ownerReply } : item,
                        ),
                      );
                    }}
                  />
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Sticky Right Booking Module */}
        <div className="lg:col-span-5 lg:sticky lg:top-24">
          <BookingForm
            businessName={business.name}
            services={services}
            selectedServiceId={selectedServiceId}
            onSelectService={setSelectedServiceId}
          />
        </div>
      </div>

      {/* Add to Itinerary Modal */}
      {itineraryModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleAddToItinerary}
            className="bg-white border border-stone-200 rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl"
          >
            <h3 className="text-lg font-semibold text-[#17211B]">Add to Travel Itinerary</h3>
            <p className="text-xs text-[#526057]">
              Save <strong>{business.name}</strong> into a day-by-day trip plan.
            </p>

            <div>
              <label className="block text-xs font-medium text-[#526057] mb-1">
                Select Itinerary
              </label>
              <select
                value={targetItineraryId}
                onChange={(e) => setTargetItineraryId(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#F7F5F0] border border-stone-200 rounded-lg"
              >
                {itineraries.map((trip) => (
                  <option key={trip.id} value={trip.id}>
                    {trip.title}
                  </option>
                ))}
                <option value="new">+ Create a new itinerary</option>
              </select>
            </div>

            {targetItineraryId === 'new' && (
              <div>
                <label className="block text-xs font-medium text-[#526057] mb-1">
                  New Trip Title
                </label>
                <input
                  type="text"
                  value={newTripTitle}
                  onChange={(e) => setNewTripTitle(e.target.value)}
                  placeholder={`${business.destinationName} Eco Trail`}
                  required
                  className="w-full px-3 py-2 text-sm bg-[#F7F5F0] border border-stone-200 rounded-lg"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[#526057] mb-1">Day Number</label>
              <input
                type="number"
                min={1}
                max={14}
                value={dayNumber}
                onChange={(e) => setDayNumber(Math.max(1, Number(e.target.value) || 1))}
                className="w-full px-3 py-2 text-sm bg-[#F7F5F0] border border-stone-200 rounded-lg font-mono-tabular"
              />
            </div>

            {itineraryMsg && (
              <p className="text-xs font-medium text-[#163829]">{itineraryMsg}</p>
            )}

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setItineraryModalOpen(false)}
                className="px-4 py-2 text-sm font-medium text-[#17211B] bg-[#EFECE4] rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-sm font-semibold text-white bg-[#163829] hover:bg-[#1E4D3B] rounded-lg"
              >
                Save to Trip
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
