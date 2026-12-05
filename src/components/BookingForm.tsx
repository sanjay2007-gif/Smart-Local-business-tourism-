import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, CheckCircle2, Users } from 'lucide-react';
import { api, extractApiError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { BookingRecord, BusinessService } from '../types/tourism';

interface BookingFormProps {
  businessName: string;
  services: BusinessService[];
  selectedServiceId?: number | null;
  onSelectService?: (id: number) => void;
}

function getTomorrowIso(offsetDays = 1): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

export const BookingForm: React.FC<BookingFormProps> = ({
  businessName,
  services,
  selectedServiceId,
  onSelectService,
}) => {
  const { profile, signInWithGoogle } = useAuth();
  const [serviceId, setServiceId] = useState<number>(selectedServiceId || services[0]?.id || 0);
  const [startDate, setStartDate] = useState<string>(getTomorrowIso(3));
  const [endDate, setEndDate] = useState<string>(getTomorrowIso(5));
  const [guests, setGuests] = useState<number>(2);
  const [contactName, setContactName] = useState<string>(profile?.fullName || '');
  const [contactPhone, setContactPhone] = useState<string>(profile?.phone || '');
  const [specialRequests, setSpecialRequests] = useState<string>('');

  const [availabilityStatus, setAvailabilityStatus] = useState<{
    checking: boolean;
    available: boolean;
    reason?: string;
  }>({ checking: false, available: true });

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmedBooking, setConfirmedBooking] = useState<BookingRecord | null>(null);

  useEffect(() => {
    if (selectedServiceId) setServiceId(selectedServiceId);
    else if (services.length > 0 && !services.some((s) => s.id === serviceId)) {
      setServiceId(services[0].id);
    }
  }, [selectedServiceId, services, serviceId]);

  useEffect(() => {
    if (profile) {
      if (!contactName) setContactName(profile.fullName);
      if (!contactPhone && profile.phone) setContactPhone(profile.phone);
    }
  }, [profile]);

  const activeService = useMemo(
    () => services.find((s) => s.id === serviceId) || services[0],
    [services, serviceId],
  );

  // Sync endDate for single-session or per-person experiences if user sets endDate < startDate
  useEffect(() => {
    if (endDate < startDate) {
      setEndDate(startDate);
    }
  }, [startDate, endDate]);

  // Real-time availability check against backend
  useEffect(() => {
    if (!activeService || !startDate || !endDate || endDate < startDate) return;
    let cancelled = false;
    setAvailabilityStatus({ checking: true, available: true });

    api
      .get('/availability', {
        params: { serviceId: activeService.id, startDate, endDate },
      })
      .then((res) => {
        if (!cancelled) {
          setAvailabilityStatus({
            checking: false,
            available: Boolean(res.data.available),
            reason: res.data.reason,
          });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setAvailabilityStatus({ checking: false, available: true });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [activeService, startDate, endDate]);

  const { units, unitLabel, totalPrice } = useMemo(() => {
    if (!activeService) return { units: 1, unitLabel: 'unit', totalPrice: 0 };
    const s = new Date(`${startDate}T00:00:00Z`);
    const e = new Date(`${endDate}T00:00:00Z`);
    const diffDays = Math.max(0, Math.round((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24)));

    if (activeService.priceUnit === 'night') {
      const u = Math.max(1, diffDays);
      return {
        units: u,
        unitLabel: u === 1 ? 'night' : 'nights',
        totalPrice: activeService.price * u,
      };
    }
    if (activeService.priceUnit === 'day') {
      const u = Math.max(1, diffDays + 1);
      return {
        units: u,
        unitLabel: u === 1 ? 'day' : 'days',
        totalPrice: activeService.price * u,
      };
    }
    const u = Math.max(1, guests);
    return {
      units: u,
      unitLabel: u === 1 ? 'guest' : 'guests',
      totalPrice: activeService.price * u,
    };
  }, [activeService, startDate, endDate, guests]);

  if (!activeService) {
    return (
      <div className="bg-white border border-stone-200 rounded-xl p-6">
        <p className="text-sm text-[#526057]">No bookable services listed yet.</p>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!profile) {
      await signInWithGoogle();
      return;
    }

    if (!availabilityStatus.available) {
      setError(availabilityStatus.reason || 'Selected dates are unavailable.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post('/bookings', {
        serviceId: activeService.id,
        startDate,
        endDate,
        guests,
        contactName,
        contactPhone,
        specialRequests,
      });
      setConfirmedBooking(res.data.booking);
    } catch (err) {
      setError(extractApiError(err, 'Unable to submit booking request.'));
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmedBooking) {
    return (
      <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-4">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="w-6 h-6 text-[#15803D] shrink-0 mt-0.5" />
          <div>
            <h3 className="text-lg font-semibold text-[#17211B]">Booking Request Sent</h3>
            <p className="text-xs text-[#526057] mt-0.5">
              Reference <span className="font-mono-tabular font-semibold">{confirmedBooking.bookingCode}</span> · Status: {confirmedBooking.status}
            </p>
          </div>
        </div>
        <div className="bg-[#F7F5F0] rounded-lg p-4 text-sm space-y-1.5">
          <div className="flex justify-between">
            <span className="text-[#526057]">Business</span>
            <span className="font-medium text-[#17211B]">{businessName}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#526057]">Dates</span>
            <span className="font-mono-tabular text-[#17211B]">
              {confirmedBooking.startDate} to {confirmedBooking.endDate}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#526057]">Total</span>
            <span className="font-mono-tabular font-semibold text-[#163829]">
              ₹{confirmedBooking.totalPrice.toLocaleString('en-IN')}
            </span>
          </div>
        </div>
        <p className="text-xs text-[#526057]">
          The host has been notified and will confirm your booking shortly. Track status anytime in your dashboard.
        </p>
        <div className="flex gap-3">
          <Link
            to="/tourist-dashboard"
            className="flex-1 text-center px-4 py-2.5 text-sm font-semibold text-white bg-[#163829] hover:bg-[#1E4D3B] rounded-lg transition-colors"
          >
            View My Bookings
          </Link>
          <button
            type="button"
            onClick={() => setConfirmedBooking(null)}
            className="px-4 py-2.5 text-sm font-medium text-[#17211B] bg-[#EFECE4] rounded-lg hover:bg-stone-300/60"
          >
            New Booking
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="bg-white border border-stone-200/90 rounded-xl p-6 space-y-4">
      <div className="flex items-baseline justify-between pb-3 border-b border-stone-100">
        <div>
          <span className="font-mono-tabular text-2xl font-semibold text-[#17211B]">
            ₹{activeService.price.toLocaleString('en-IN')}
          </span>
          <span className="text-sm text-[#526057]"> / {activeService.priceUnit}</span>
        </div>
        <span className="text-xs font-medium text-[#526057]">{activeService.durationLabel}</span>
      </div>

      <div>
        <label className="block text-xs font-medium text-[#526057] mb-1.5">Select Service</label>
        <select
          value={activeService.id}
          onChange={(e) => {
            const id = Number(e.target.value);
            setServiceId(id);
            if (onSelectService) onSelectService(id);
          }}
          className="w-full px-3 py-2.5 text-sm bg-[#F7F5F0] border border-stone-200 rounded-lg text-[#17211B] focus:outline-none focus:border-[#163829]"
        >
          {services.map((s) => (
            <option key={s.id} value={s.id}>
              {s.title} — ₹{s.price.toLocaleString('en-IN')}/{s.priceUnit}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-medium text-[#526057] mb-1.5">
            <span className="inline-flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5" /> Start Date
            </span>
          </label>
          <input
            type="date"
            value={startDate}
            min={new Date().toISOString().slice(0, 10)}
            onChange={(e) => setStartDate(e.target.value)}
            required
            className="w-full px-3 py-2 text-sm bg-[#F7F5F0] border border-stone-200 rounded-lg text-[#17211B] font-mono-tabular focus:outline-none focus:border-[#163829]"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#526057] mb-1.5">End Date</label>
          <input
            type="date"
            value={endDate}
            min={startDate}
            onChange={(e) => setEndDate(e.target.value)}
            required
            className="w-full px-3 py-2 text-sm bg-[#F7F5F0] border border-stone-200 rounded-lg text-[#17211B] font-mono-tabular focus:outline-none focus:border-[#163829]"
          />
        </div>
      </div>

      <div className="text-xs">
        {availabilityStatus.checking ? (
          <span className="text-[#526057]">Checking live calendar availability...</span>
        ) : availabilityStatus.available ? (
          <span className="text-[#15803D] font-medium">Available for selected dates</span>
        ) : (
          <span className="text-red-700 font-medium">
            {availabilityStatus.reason || 'Unavailable for selected dates'}
          </span>
        )}
      </div>

      <div>
        <label className="block text-xs font-medium text-[#526057] mb-1.5">
          <span className="inline-flex items-center gap-1">
            <Users className="w-3.5 h-3.5" /> Guests (Max {activeService.maxGuests})
          </span>
        </label>
        <input
          type="number"
          min={1}
          max={activeService.maxGuests}
          value={guests}
          onChange={(e) => setGuests(Math.max(1, Math.min(activeService.maxGuests, Number(e.target.value) || 1)))}
          required
          className="w-full px-3 py-2 text-sm bg-[#F7F5F0] border border-stone-200 rounded-lg text-[#17211B] font-mono-tabular focus:outline-none focus:border-[#163829]"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-medium text-[#526057] mb-1.5">Contact Name</label>
          <input
            type="text"
            value={contactName}
            onChange={(e) => setContactName(e.target.value)}
            placeholder="Your full name"
            required
            className="w-full px-3 py-2 text-sm bg-[#F7F5F0] border border-stone-200 rounded-lg text-[#17211B] focus:outline-none focus:border-[#163829]"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#526057] mb-1.5">Phone Number</label>
          <input
            type="tel"
            value={contactPhone}
            onChange={(e) => setContactPhone(e.target.value)}
            placeholder="+91 98..."
            required
            className="w-full px-3 py-2 text-sm bg-[#F7F5F0] border border-stone-200 rounded-lg text-[#17211B] focus:outline-none focus:border-[#163829]"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium text-[#526057] mb-1.5">
          Special Requests (optional)
        </label>
        <textarea
          rows={2}
          value={specialRequests}
          onChange={(e) => setSpecialRequests(e.target.value)}
          placeholder="Dietary notes, arrival time, or trail pace..."
          className="w-full px-3 py-2 text-sm bg-[#F7F5F0] border border-stone-200 rounded-lg text-[#17211B] focus:outline-none focus:border-[#163829]"
        />
      </div>

      <div className="bg-[#F7F5F0] rounded-lg p-3.5 space-y-1.5 text-sm">
        <div className="flex justify-between text-[#526057]">
          <span>
            ₹{activeService.price.toLocaleString('en-IN')} × {units} {unitLabel}
          </span>
          <span className="font-mono-tabular">₹{totalPrice.toLocaleString('en-IN')}</span>
        </div>
        <div className="flex justify-between font-semibold text-[#17211B] pt-1.5 border-t border-stone-200">
          <span>Estimated Total</span>
          <span className="font-mono-tabular text-[#163829]">
            ₹{totalPrice.toLocaleString('en-IN')}
          </span>
        </div>
      </div>

      {error && (
        <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={submitting || !availabilityStatus.available}
        className="w-full py-3 px-4 text-sm font-semibold text-white bg-[#163829] hover:bg-[#1E4D3B] rounded-lg transition-colors disabled:opacity-50"
      >
        {!profile
          ? 'Sign In to Request Booking'
          : submitting
            ? 'Submitting Request...'
            : 'Request Booking'}
      </button>
      <p className="text-xs text-center text-[#526057]">
        Pay on confirmation or at property · Host responds directly
      </p>
    </form>
  );
};
