import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Briefcase,
  CalendarCheck,
  CalendarX,
  LayoutDashboard,
  Plus,
} from 'lucide-react';
import { api, extractApiError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import {
  BookingRecord,
  BusinessCategory,
  BusinessSummary,
  Destination,
} from '../types/tourism';
import { DashboardSidebar, SidebarTabItem } from '../components/DashboardSidebar';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { EmptyState } from '../components/EmptyState';
import { ErrorMessage } from '../components/ErrorMessage';

const COVER_PRESETS = [
  { label: 'Coorg Estate Veranda', url: '/src/assets/images/hero_coorg_retreat_1794922011172.jpg' },
  { label: 'Ladakh Heritage Stay', url: '/src/assets/images/dest_ladakh_monastery_1794922011189.jpg' },
  { label: 'Hampi Stone Trail', url: '/src/assets/images/dest_hampi_heritage_1794922011890.jpg' },
  { label: 'Wayanad Bamboo Grove', url: '/src/assets/images/dest_wayanad_forest_1794922013196.jpg' },
  { label: 'Spiti Earth Lodge', url: '/src/assets/images/dest_spiti_valley_1794922013322.jpg' },
  { label: 'Artisan Pottery Guild', url: '/src/assets/images/biz_artisan_pottery_1794922013573.jpg' },
  { label: 'Heirloom Local Cuisine', url: '/src/assets/images/biz_local_cuisine_1794922013222.jpg' },
  { label: 'Mountain Trekking Guide', url: '/src/assets/images/biz_mountain_guide_1794922015532.jpg' },
];

export const BusinessDashboardPage: React.FC = () => {
  const { profile, loading: authLoading, signInWithGoogle, refreshProfile } = useAuth();
  const [tab, setTab] = useState('overview');
  const [myBusinesses, setMyBusinesses] = useState<BusinessSummary[]>([]);
  const [ownerBookings, setOwnerBookings] = useState<BookingRecord[]>([]);
  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [categories, setCategories] = useState<BusinessCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Become Owner Form
  const [ownerPhone, setOwnerPhone] = useState('');
  const [activating, setActivating] = useState(false);

  // Create Listing Form
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [bizName, setBizName] = useState('');
  const [bizSummary, setBizSummary] = useState('');
  const [bizDesc, setBizDesc] = useState('');
  const [bizAddress, setBizAddress] = useState('');
  const [bizDestId, setBizDestId] = useState('');
  const [bizCatId, setBizCatId] = useState('');
  const [bizPrice, setBizPrice] = useState('3500');
  const [bizUnit, setBizUnit] = useState('night');
  const [bizCover, setBizCover] = useState(COVER_PRESETS[0].url);
  const [bizServiceTitle, setBizServiceTitle] = useState('');

  // Add Service Form
  const [svcBizId, setSvcBizId] = useState<number | null>(null);
  const [svcTitle, setSvcTitle] = useState('');
  const [svcDesc, setSvcDesc] = useState('');
  const [svcPrice, setSvcPrice] = useState('');
  const [svcMaxGuests, setSvcMaxGuests] = useState('4');

  // Availability Manager
  const [availServiceId, setAvailServiceId] = useState<number>(0);
  const [availDate, setAvailDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 2);
    return d.toISOString().slice(0, 10);
  });
  const [availNote, setAvailNote] = useState('');
  const [blockedDates, setBlockedDates] = useState<{ id: number; date: string; note: string | null }[]>([]);

  const loadOwnerWorkspace = async () => {
    if (!profile || !['business_owner', 'admin'].includes(profile.role)) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [bizRes, bkRes, destRes, catRes] = await Promise.all([
        api.get('/businesses/owner/mine'),
        api.get('/bookings/owner'),
        api.get('/destinations'),
        api.get('/categories'),
      ]);
      const list: BusinessSummary[] = bizRes.data.businesses || [];
      setMyBusinesses(list);
      setOwnerBookings(bkRes.data.bookings || []);
      setDestinations(destRes.data.destinations || []);
      setCategories(catRes.data.categories || []);

      if (destRes.data.destinations?.[0] && !bizDestId) {
        setBizDestId(String(destRes.data.destinations[0].id));
      }
      if (catRes.data.categories?.[0] && !bizCatId) {
        setBizCatId(String(catRes.data.categories[0].id));
      }

      const firstSvc = list[0]?.services?.[0];
      if (firstSvc && !availServiceId) {
        setAvailServiceId(firstSvc.id);
      }
    } catch (err) {
      setError(extractApiError(err, 'Unable to load host workspace.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!authLoading) loadOwnerWorkspace();
  }, [authLoading, profile?.uid, profile?.role]);

  useEffect(() => {
    if (!availServiceId) return;
    api
      .get(`/availability/service/${availServiceId}`)
      .then((res) => setBlockedDates(res.data.blockedDates || []))
      .catch(() => {});
  }, [availServiceId]);

  const metrics = useMemo(() => {
    const pending = ownerBookings.filter((b) => b.status === 'Pending').length;
    const confirmed = ownerBookings.filter((b) => b.status === 'Confirmed').length;
    const completed = ownerBookings.filter((b) => b.status === 'Completed').length;
    const revenue = ownerBookings
      .filter((b) => ['Confirmed', 'Completed'].includes(b.status))
      .reduce((sum, b) => sum + b.totalPrice, 0);
    return {
      totalListings: myBusinesses.length,
      totalBookings: ownerBookings.length,
      pending,
      confirmed,
      completed,
      revenue,
    };
  }, [myBusinesses, ownerBookings]);

  const allServices = useMemo(
    () =>
      myBusinesses.flatMap((b) =>
        (b.services || []).map((s) => ({ ...s, businessName: b.name })),
      ),
    [myBusinesses],
  );

  const handleActivateOwner = async (e: React.FormEvent) => {
    e.preventDefault();
    setActivating(true);
    setError(null);
    try {
      await api.post('/users/become-owner', { phone: ownerPhone });
      await refreshProfile();
    } catch (err) {
      setError(extractApiError(err, 'Unable to activate Business Owner account.'));
    } finally {
      setActivating(false);
    }
  };

  const handleCreateBusiness = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setStatusMessage(null);
    try {
      await api.post('/businesses', {
        name: bizName,
        shortSummary: bizSummary,
        description: bizDesc,
        address: bizAddress,
        destinationId: Number(bizDestId),
        categoryId: Number(bizCatId),
        basePrice: Number(bizPrice),
        priceUnit: bizUnit,
        coverImageUrl: bizCover,
        initialServiceTitle: bizServiceTitle,
      });
      setShowCreateForm(false);
      setBizName('');
      setBizSummary('');
      setBizDesc('');
      setBizAddress('');
      setBizServiceTitle('');
      setStatusMessage('Listing submitted for review and saved to your host catalog.');
      await loadOwnerWorkspace();
    } catch (err) {
      setError(extractApiError(err, 'Unable to create listing.'));
    }
  };

  const handleAddService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!svcBizId) return;
    try {
      await api.post('/services', {
        businessId: svcBizId,
        title: svcTitle,
        description: svcDesc,
        price: Number(svcPrice),
        maxGuests: Number(svcMaxGuests),
      });
      setSvcBizId(null);
      setSvcTitle('');
      setSvcDesc('');
      setSvcPrice('');
      await loadOwnerWorkspace();
    } catch (err) {
      setError(extractApiError(err, 'Unable to add service.'));
    }
  };

  const handleBookingDecision = async (bookingId: number, status: 'Confirmed' | 'Rejected' | 'Completed') => {
    setError(null);
    try {
      const res = await api.patch(`/bookings/${bookingId}/status`, { status });
      setOwnerBookings((prev) =>
        prev.map((b) => (b.id === bookingId ? { ...b, status: res.data.booking.status } : b)),
      );
    } catch (err) {
      setError(extractApiError(err, 'Unable to update booking status.'));
    }
  };

  const handleToggleDate = async (date: string, isBlocked: boolean) => {
    if (!availServiceId) return;
    try {
      await api.post('/availability/toggle', {
        serviceId: availServiceId,
        date,
        isBlocked,
        note: availNote,
      });
      const res = await api.get(`/availability/service/${availServiceId}`);
      setBlockedDates(res.data.blockedDates || []);
      setAvailNote('');
    } catch (err) {
      setError(extractApiError(err, 'Unable to update date availability.'));
    }
  };

  if (authLoading || loading) return <LoadingSpinner label="Loading business console..." />;

  if (!profile) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16">
        <EmptyState
          title="Sign in to open the Host Portal"
          description="Register your local homestay, guide service, dining courtyard, or artisan studio and manage guest bookings directly."
          actionLabel="Sign In with Google"
          onAction={signInWithGoogle}
        />
      </div>
    );
  }

  if (profile.role === 'tourist') {
    return (
      <div className="max-w-2xl mx-auto px-4 py-14">
        <form
          onSubmit={handleActivateOwner}
          className="bg-white border border-stone-200 rounded-2xl p-8 space-y-5"
        >
          <p className="text-xs font-semibold text-[#8C6239]">Local Host Onboarding</p>
          <h1 className="text-3xl font-semibold text-[#17211B]">
            Register Your Local Tourism Business
          </h1>
          <p className="text-sm text-[#526057] leading-relaxed">
            Enable your Business Owner console to publish stays, guided trails, or craft workshops,
            control open dates, and accept guest reservations.
          </p>
          <div>
            <label className="block text-xs font-medium text-[#526057] mb-1.5">
              Business Contact Phone
            </label>
            <input
              type="tel"
              value={ownerPhone}
              onChange={(e) => setOwnerPhone(e.target.value)}
              placeholder="+91 98..."
              required
              className="w-full px-3.5 py-2.5 text-sm bg-[#F7F5F0] border border-stone-200 rounded-lg"
            />
          </div>
          {error && <ErrorMessage message={error} />}
          <button
            type="submit"
            disabled={activating}
            className="px-6 py-3 text-sm font-semibold text-white bg-[#163829] hover:bg-[#1E4D3B] rounded-lg"
          >
            {activating ? 'Activating...' : 'Activate Business Owner Console'}
          </button>
        </form>
      </div>
    );
  }

  const sidebarItems: SidebarTabItem[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'bookings', label: 'Booking Requests', icon: CalendarCheck, badge: metrics.pending },
    { id: 'listings', label: 'Listings & Services', icon: Briefcase, badge: metrics.totalListings },
    { id: 'availability', label: 'Availability Dates', icon: CalendarX },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="flex flex-col lg:flex-row gap-8 items-start">
        <DashboardSidebar
          title="Host Console"
          subtitle={profile.fullName}
          items={sidebarItems}
          activeId={tab}
          onSelect={setTab}
        />

        <main className="flex-1 min-w-0 space-y-6 w-full">
          {error && <ErrorMessage message={error} onRetry={loadOwnerWorkspace} />}
          {statusMessage && (
            <div className="bg-white border border-[#163829] rounded-xl px-5 py-3 text-sm font-medium text-[#163829]">
              {statusMessage}
            </div>
          )}

          {tab === 'overview' && (
            <div className="space-y-6">
              <h1 className="text-2xl font-semibold text-[#17211B]">Business Performance</h1>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
                {[
                  { label: 'Total Listings', val: metrics.totalListings },
                  { label: 'Total Bookings', val: metrics.totalBookings },
                  { label: 'Pending', val: metrics.pending },
                  { label: 'Confirmed', val: metrics.confirmed },
                  { label: 'Completed', val: metrics.completed },
                ].map((kpi) => (
                  <div
                    key={kpi.label}
                    className="bg-white border border-stone-200/80 rounded-xl p-4"
                  >
                    <p className="text-xs text-[#526057]">{kpi.label}</p>
                    <p className="font-mono-tabular text-2xl font-semibold text-[#17211B] mt-1">
                      {kpi.val}
                    </p>
                  </div>
                ))}
              </div>

              <div className="bg-white border border-stone-200/80 rounded-xl p-6 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-xs text-[#526057]">Confirmed & Completed Revenue</p>
                  <p className="font-mono-tabular text-3xl font-semibold text-[#163829] mt-1">
                    ₹{metrics.revenue.toLocaleString('en-IN')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setTab('listings');
                    setShowCreateForm(true);
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#163829] hover:bg-[#1E4D3B] rounded-lg"
                >
                  <Plus className="w-4 h-4" /> Add New Business
                </button>
              </div>
            </div>
          )}

          {tab === 'bookings' && (
            <section className="space-y-4">
              <h1 className="text-2xl font-semibold text-[#17211B]">Booking Requests & Schedule</h1>
              {ownerBookings.length === 0 ? (
                <EmptyState
                  title="No bookings received yet"
                  description="Once your listings are approved, guest booking requests will appear here."
                />
              ) : (
                <div className="space-y-4">
                  {ownerBookings.map((b) => (
                    <div
                      key={b.id}
                      className="bg-white border border-stone-200/80 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center flex-wrap gap-2 text-xs text-[#526057]">
                          <span className="font-mono-tabular font-semibold text-[#17211B]">
                            {b.bookingCode}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-[#163829]">{b.status}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-tabular">
                            {b.startDate} to {b.endDate}
                          </span>
                        </div>
                        <p className="text-base font-semibold text-[#17211B]">
                          {b.businessName} — {b.serviceTitle}
                        </p>
                        <p className="text-sm text-[#526057]">
                          Guest: {b.contactName} ({b.contactPhone}) · {b.guests} guests
                        </p>
                        {b.specialRequests && (
                          <p className="text-xs text-[#526057]">Note: {b.specialRequests}</p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <span className="font-mono-tabular text-base font-semibold text-[#17211B] mr-2">
                          ₹{b.totalPrice.toLocaleString('en-IN')}
                        </span>
                        {b.status === 'Pending' && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleBookingDecision(b.id, 'Confirmed')}
                              className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#163829] hover:bg-[#1E4D3B] rounded-lg"
                            >
                              Accept
                            </button>
                            <button
                              type="button"
                              onClick={() => handleBookingDecision(b.id, 'Rejected')}
                              className="px-3.5 py-1.5 text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100"
                            >
                              Reject
                            </button>
                          </>
                        )}
                        {b.status === 'Confirmed' && (
                          <button
                            type="button"
                            onClick={() => handleBookingDecision(b.id, 'Completed')}
                            className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#15803D] hover:bg-green-800 rounded-lg"
                          >
                            Mark Completed
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {tab === 'listings' && (
            <section className="space-y-6">
              <div className="flex items-center justify-between gap-4">
                <h1 className="text-2xl font-semibold text-[#17211B]">Your Business Listings</h1>
                <button
                  type="button"
                  onClick={() => setShowCreateForm((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-[#163829] hover:bg-[#1E4D3B] rounded-lg whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" /> Add Listing
                </button>
              </div>

              {showCreateForm && (
                <form
                  onSubmit={handleCreateBusiness}
                  className="bg-white border border-stone-200 rounded-xl p-6 space-y-4"
                >
                  <h2 className="text-lg font-semibold text-[#17211B]">
                    Submit New Tourism Business
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-[#526057] mb-1">
                        Business Name
                      </label>
                      <input
                        type="text"
                        value={bizName}
                        onChange={(e) => setBizName(e.target.value)}
                        required
                        className="w-full px-3 py-2 text-sm bg-[#F7F5F0] border border-stone-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#526057] mb-1">
                        Destination
                      </label>
                      <select
                        value={bizDestId}
                        onChange={(e) => setBizDestId(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-[#F7F5F0] border border-stone-200 rounded-lg"
                      >
                        {destinations.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#526057] mb-1">
                        Category
                      </label>
                      <select
                        value={bizCatId}
                        onChange={(e) => setBizCatId(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-[#F7F5F0] border border-stone-200 rounded-lg"
                      >
                        {categories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-xs font-medium text-[#526057] mb-1">
                          Base Price (INR)
                        </label>
                        <input
                          type="number"
                          value={bizPrice}
                          onChange={(e) => setBizPrice(e.target.value)}
                          required
                          className="w-full px-3 py-2 text-sm bg-[#F7F5F0] border border-stone-200 rounded-lg font-mono-tabular"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#526057] mb-1">Unit</label>
                        <select
                          value={bizUnit}
                          onChange={(e) => setBizUnit(e.target.value)}
                          className="w-full px-3 py-2 text-sm bg-[#F7F5F0] border border-stone-200 rounded-lg"
                        >
                          <option value="night">per night</option>
                          <option value="person">per person</option>
                          <option value="session">per session</option>
                          <option value="day">per day</option>
                        </select>
                      </div>
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium text-[#526057] mb-1">
                        Short Summary (1 sentence)
                      </label>
                      <input
                        type="text"
                        value={bizSummary}
                        onChange={(e) => setBizSummary(e.target.value)}
                        required
                        className="w-full px-3 py-2 text-sm bg-[#F7F5F0] border border-stone-200 rounded-lg"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium text-[#526057] mb-1">
                        Full Description
                      </label>
                      <textarea
                        rows={3}
                        value={bizDesc}
                        onChange={(e) => setBizDesc(e.target.value)}
                        required
                        className="w-full px-3 py-2 text-sm bg-[#F7F5F0] border border-stone-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#526057] mb-1">
                        Street / Village Address
                      </label>
                      <input
                        type="text"
                        value={bizAddress}
                        onChange={(e) => setBizAddress(e.target.value)}
                        required
                        className="w-full px-3 py-2 text-sm bg-[#F7F5F0] border border-stone-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#526057] mb-1">
                        Cover Photography
                      </label>
                      <select
                        value={bizCover}
                        onChange={(e) => setBizCover(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-[#F7F5F0] border border-stone-200 rounded-lg"
                      >
                        {COVER_PRESETS.map((p) => (
                          <option key={p.url} value={p.url}>
                            {p.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium text-[#526057] mb-1">
                        Primary Service Title
                      </label>
                      <input
                        type="text"
                        value={bizServiceTitle}
                        onChange={(e) => setBizServiceTitle(e.target.value)}
                        placeholder="e.g., Standard Cottage Stay (2 Guests)"
                        className="w-full px-3 py-2 text-sm bg-[#F7F5F0] border border-stone-200 rounded-lg"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end gap-3">
                    <button
                      type="button"
                      onClick={() => setShowCreateForm(false)}
                      className="px-4 py-2 text-sm font-medium text-[#17211B] bg-[#EFECE4] rounded-lg"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2 text-sm font-semibold text-white bg-[#163829] hover:bg-[#1E4D3B] rounded-lg"
                    >
                      Submit for Approval
                    </button>
                  </div>
                </form>
              )}

              {myBusinesses.length === 0 ? (
                <EmptyState
                  title="No business listings yet"
                  description="Create your first listing to start receiving bookings."
                  actionLabel="Create Listing"
                  onAction={() => setShowCreateForm(true)}
                />
              ) : (
                <div className="space-y-4">
                  {myBusinesses.map((biz) => (
                    <div
                      key={biz.id}
                      className="bg-white border border-stone-200/80 rounded-xl p-5 space-y-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div>
                          <div className="flex items-center gap-2 text-xs text-[#526057] mb-1">
                            <span>{biz.categoryName}</span>
                            <span aria-hidden="true">·</span>
                            <span>{biz.destinationName}</span>
                            <span aria-hidden="true">·</span>
                            <span
                              className={`font-semibold capitalize ${
                                biz.approvalStatus === 'approved'
                                  ? 'text-[#15803D]'
                                  : biz.approvalStatus === 'pending'
                                    ? 'text-[#B45309]'
                                    : 'text-red-700'
                              }`}
                            >
                              {biz.approvalStatus}
                            </span>
                          </div>
                          <Link
                            to={`/businesses/${biz.slug}`}
                            className="text-lg font-semibold text-[#17211B] hover:text-[#163829]"
                          >
                            {biz.name}
                          </Link>
                          {biz.rejectionReason && (
                            <p className="text-xs text-red-700 mt-1">
                              Reason: {biz.rejectionReason}
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => setSvcBizId(svcBizId === biz.id ? null : biz.id)}
                          className="px-3.5 py-1.5 text-xs font-semibold text-[#163829] bg-[#EFECE4] hover:bg-stone-300/60 rounded-lg"
                        >
                          + Add Service
                        </button>
                      </div>

                      {svcBizId === biz.id && (
                        <form
                          onSubmit={handleAddService}
                          className="bg-[#F7F5F0] rounded-lg p-4 grid grid-cols-1 sm:grid-cols-4 gap-3"
                        >
                          <input
                            type="text"
                            placeholder="Service title"
                            value={svcTitle}
                            onChange={(e) => setSvcTitle(e.target.value)}
                            required
                            className="sm:col-span-2 px-3 py-2 text-sm bg-white border border-stone-200 rounded-lg"
                          />
                          <input
                            type="number"
                            placeholder="Price (INR)"
                            value={svcPrice}
                            onChange={(e) => setSvcPrice(e.target.value)}
                            required
                            className="px-3 py-2 text-sm bg-white border border-stone-200 rounded-lg font-mono-tabular"
                          />
                          <input
                            type="number"
                            placeholder="Max guests"
                            value={svcMaxGuests}
                            onChange={(e) => setSvcMaxGuests(e.target.value)}
                            className="px-3 py-2 text-sm bg-white border border-stone-200 rounded-lg font-mono-tabular"
                          />
                          <input
                            type="text"
                            placeholder="Service description"
                            value={svcDesc}
                            onChange={(e) => setSvcDesc(e.target.value)}
                            required
                            className="sm:col-span-3 px-3 py-2 text-sm bg-white border border-stone-200 rounded-lg"
                          />
                          <button
                            type="submit"
                            className="px-4 py-2 text-xs font-semibold text-white bg-[#163829] rounded-lg"
                          >
                            Save Service
                          </button>
                        </form>
                      )}

                      <div className="pt-3 border-t border-stone-100 grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {(biz.services || []).map((s) => (
                          <div key={s.id} className="bg-[#F7F5F0] rounded-lg p-3 text-sm">
                            <div className="flex justify-between font-semibold text-[#17211B]">
                              <span>{s.title}</span>
                              <span className="font-mono-tabular">
                                ₹{s.price.toLocaleString('en-IN')}/{s.priceUnit}
                              </span>
                            </div>
                            <p className="text-xs text-[#526057] mt-1">{s.description}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {tab === 'availability' && (
            <section className="space-y-5">
              <h1 className="text-2xl font-semibold text-[#17211B]">
                Manage Service Availability Dates
              </h1>
              {allServices.length === 0 ? (
                <EmptyState
                  title="No services available"
                  description="Add a business listing and service first to block or open calendar dates."
                />
              ) : (
                <div className="bg-white border border-stone-200/80 rounded-xl p-6 space-y-5">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
                    <div>
                      <label className="block text-xs font-medium text-[#526057] mb-1">
                        Select Service
                      </label>
                      <select
                        value={availServiceId}
                        onChange={(e) => setAvailServiceId(Number(e.target.value))}
                        className="w-full px-3 py-2 text-sm bg-[#F7F5F0] border border-stone-200 rounded-lg"
                      >
                        {allServices.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.businessName} — {s.title}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#526057] mb-1">
                        Date to Block
                      </label>
                      <input
                        type="date"
                        value={availDate}
                        onChange={(e) => setAvailDate(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-[#F7F5F0] border border-stone-200 rounded-lg font-mono-tabular"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#526057] mb-1">
                        Reason / Note
                      </label>
                      <input
                        type="text"
                        value={availNote}
                        onChange={(e) => setAvailNote(e.target.value)}
                        placeholder="Maintenance / Family event"
                        className="w-full px-3 py-2 text-sm bg-[#F7F5F0] border border-stone-200 rounded-lg"
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleToggleDate(availDate, true)}
                    className="px-4 py-2 text-xs font-semibold text-white bg-[#163829] hover:bg-[#1E4D3B] rounded-lg"
                  >
                    Block Selected Date
                  </button>

                  <div className="pt-4 border-t border-stone-100">
                    <h2 className="text-sm font-semibold text-[#17211B] mb-3">
                      Currently Blocked Dates ({blockedDates.length})
                    </h2>
                    {blockedDates.length === 0 ? (
                      <p className="text-xs text-[#526057]">No manually blocked dates.</p>
                    ) : (
                      <div className="space-y-2">
                        {blockedDates.map((bd) => (
                          <div
                            key={bd.id}
                            className="flex items-center justify-between bg-[#F7F5F0] rounded-lg px-4 py-2.5 text-sm"
                          >
                            <div>
                              <span className="font-mono-tabular font-semibold text-[#17211B]">
                                {bd.date}
                              </span>
                              {bd.note && (
                                <span className="text-xs text-[#526057] ml-2">· {bd.note}</span>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => handleToggleDate(bd.date, false)}
                              className="text-xs font-semibold text-[#163829] hover:underline"
                            >
                              Unblock
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </section>
          )}
        </main>
      </div>
    </div>
  );
};
