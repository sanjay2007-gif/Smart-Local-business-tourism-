import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Building2,
  Calendar,
  Flag,
  MapPin,
  Users,
} from 'lucide-react';
import { api, extractApiError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { DashboardSidebar, SidebarTabItem } from '../components/DashboardSidebar';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { EmptyState } from '../components/EmptyState';
import { ErrorMessage } from '../components/ErrorMessage';

export const AdminDashboardPage: React.FC = () => {
  const { profile, loading: authLoading, openAuthModal } = useAuth();
  const [tab, setTab] = useState('overview');
  const [overview, setOverview] = useState<any>(null);
  const [businesses, setBusinesses] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [bookings, setBookings] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Add Destination Form
  const [destName, setDestName] = useState('');
  const [destState, setDestState] = useState('');
  const [destRegion, setDestRegion] = useState('Western Ghats');
  const [destTagline, setDestTagline] = useState('');
  const [destDesc, setDestDesc] = useState('');
  const [destLat, setDestLat] = useState('12.33');
  const [destLng, setDestLng] = useState('75.80');

  // Add Category Form
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');

  const loadAdmin = async () => {
    if (!profile || profile.role !== 'admin') {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [ov, biz, usr, bk, cat] = await Promise.all([
        api.get('/admin/overview'),
        api.get('/admin/businesses'),
        api.get('/admin/users'),
        api.get('/admin/bookings'),
        api.get('/admin/categories'),
      ]);
      setOverview(ov.data);
      setBusinesses(biz.data.businesses || []);
      setUsers(usr.data.users || []);
      setBookings(bk.data.bookings || []);
      setCategories(cat.data.categories || []);
    } catch (err) {
      setError(extractApiError(err, 'Unable to load admin console.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!authLoading) loadAdmin();
  }, [authLoading, profile?.role]);

  const handleApproval = async (
    id: number,
    approvalStatus: 'approved' | 'rejected',
    isFeatured?: boolean,
  ) => {
    try {
      await api.patch(`/admin/businesses/${id}/approval`, {
        approvalStatus,
        isFeatured,
        rejectionReason:
          approvalStatus === 'rejected' ? 'Please refine listing description and contact details.' : undefined,
      });
      await loadAdmin();
    } catch (err) {
      setError(extractApiError(err, 'Unable to update approval status.'));
    }
  };

  const handleUserUpdate = async (uid: string, updates: { isActive?: boolean; role?: string }) => {
    try {
      await api.patch(`/admin/users/${uid}`, updates);
      await loadAdmin();
    } catch (err) {
      setError(extractApiError(err, 'Unable to update user.'));
    }
  };

  const handleModerateReview = async (reviewId: number, moderationStatus: 'published' | 'hidden') => {
    try {
      await api.patch(`/admin/reviews/${reviewId}/moderate`, { moderationStatus });
      await loadAdmin();
    } catch (err) {
      setError(extractApiError(err, 'Unable to moderate review.'));
    }
  };

  const handleCreateDestination = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/admin/destinations', {
        name: destName,
        state: destState,
        region: destRegion,
        tagline: destTagline,
        description: destDesc,
        latitude: Number(destLat),
        longitude: Number(destLng),
      });
      setDestName('');
      setDestState('');
      setDestTagline('');
      setDestDesc('');
      await loadAdmin();
    } catch (err) {
      setError(extractApiError(err, 'Unable to create destination.'));
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/admin/categories', { name: catName, description: catDesc });
      setCatName('');
      setCatDesc('');
      await loadAdmin();
    } catch (err) {
      setError(extractApiError(err, 'Unable to create category.'));
    }
  };

  if (authLoading || loading) return <LoadingSpinner label="Loading admin console..." />;

  if (!profile) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16">
        <div className="text-center mb-8">
          <h1 className="font-display text-3xl font-semibold text-[#17211B]">
            Administrator Sign-In
          </h1>
          <p className="text-sm text-[#526057] mt-2">
            Choose one of the three secure administrator login options to access the platform console.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="bg-white border border-stone-200 rounded-xl p-6 flex flex-col justify-between">
            <div>
              <span className="inline-block text-xs font-medium px-2.5 py-1 rounded-full bg-[#EFECE4] text-[#163829] mb-3">
                Option 1
              </span>
              <h2 className="text-lg font-semibold text-[#17211B]">Primary Admin Login</h2>
              <p className="text-sm text-[#526057] mt-1.5 leading-relaxed">
                Standard email and password sign-in for your primary administrator account.
              </p>
            </div>
            <button
              type="button"
              onClick={() => openAuthModal('signin')}
              className="mt-6 w-full px-4 py-2.5 text-sm font-medium text-white bg-[#163829] hover:bg-[#1E4D3B] rounded-lg transition-colors"
            >
              Sign In (Email & Password)
            </button>
          </div>

          <div className="bg-white border border-stone-200 rounded-xl p-6 flex flex-col justify-between">
            <div>
              <span className="inline-block text-xs font-medium px-2.5 py-1 rounded-full bg-[#EFECE4] text-[#163829] mb-3">
                Option 2
              </span>
              <h2 className="text-lg font-semibold text-[#17211B]">Admin Magic Link</h2>
              <p className="text-sm text-[#526057] mt-1.5 leading-relaxed">
                Passwordless one-time login link sent directly to an authorized admin email.
              </p>
            </div>
            <button
              type="button"
              onClick={() => openAuthModal('otp')}
              className="mt-6 w-full px-4 py-2.5 text-sm font-medium text-[#17211B] bg-[#EFECE4] hover:bg-stone-300/60 rounded-lg transition-colors"
            >
              Sign In via Magic Link
            </button>
          </div>

          <div className="bg-white border border-stone-200 rounded-xl p-6 flex flex-col justify-between">
            <div>
              <span className="inline-block text-xs font-medium px-2.5 py-1 rounded-full bg-[#EFECE4] text-[#163829] mb-3">
                Option 3
              </span>
              <h2 className="text-lg font-semibold text-[#17211B]">Verified Admin Portal</h2>
              <p className="text-sm text-[#526057] mt-1.5 leading-relaxed">
                Dedicated credential verification that strictly enforces administrator role access.
              </p>
            </div>
            <button
              type="button"
              onClick={() => openAuthModal('admin')}
              className="mt-6 w-full px-4 py-2.5 text-sm font-medium text-white bg-[#163829] hover:bg-[#1E4D3B] rounded-lg transition-colors"
            >
              Verify Admin Credentials
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (profile.role !== 'admin') {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16">
        <EmptyState
          title="Administrator Access Restricted"
          description="Your current account does not hold administrator privileges."
        />
      </div>
    );
  }

  const pendingBusinessesCount = businesses.filter((b) => b.approvalStatus === 'pending').length;
  const reportedCount = overview?.reportedReviews?.length || 0;

  const sidebarItems: SidebarTabItem[] = [
    { id: 'overview', label: 'Platform Overview', icon: BarChart3 },
    { id: 'approvals', label: 'Business Approvals', icon: Building2, badge: pendingBusinessesCount },
    { id: 'destinations', label: 'Destinations & Cats', icon: MapPin },
    { id: 'users', label: 'Manage Users', icon: Users },
    { id: 'bookings', label: 'All Bookings', icon: Calendar },
    { id: 'reviews', label: 'Reported Reviews', icon: Flag, badge: reportedCount },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="flex flex-col lg:flex-row gap-8 items-start">
        <DashboardSidebar
          title="Admin Console"
          subtitle="Platform Governance"
          items={sidebarItems}
          activeId={tab}
          onSelect={setTab}
        />

        <main className="flex-1 min-w-0 space-y-6 w-full">
          {error && <ErrorMessage message={error} onRetry={loadAdmin} />}

          {tab === 'overview' && overview && (
            <div className="space-y-6">
              <h1 className="text-2xl font-semibold text-[#17211B]">Platform Overview</h1>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="bg-white border border-stone-200/80 rounded-xl p-4">
                  <p className="text-xs text-[#526057]">Registered Profiles</p>
                  <p className="font-mono-tabular text-2xl font-semibold text-[#17211B] mt-1">
                    {users.length}
                  </p>
                </div>
                <div className="bg-white border border-stone-200/80 rounded-xl p-4">
                  <p className="text-xs text-[#526057]">Total Businesses</p>
                  <p className="font-mono-tabular text-2xl font-semibold text-[#17211B] mt-1">
                    {businesses.length}
                  </p>
                </div>
                <div className="bg-white border border-stone-200/80 rounded-xl p-4">
                  <p className="text-xs text-[#526057]">Platform Bookings</p>
                  <p className="font-mono-tabular text-2xl font-semibold text-[#17211B] mt-1">
                    {overview.totalBookings}
                  </p>
                </div>
                <div className="bg-white border border-stone-200/80 rounded-xl p-4">
                  <p className="text-xs text-[#526057]">Booking Volume</p>
                  <p className="font-mono-tabular text-2xl font-semibold text-[#163829] mt-1">
                    ₹{(overview.totalRevenue || 0).toLocaleString('en-IN')}
                  </p>
                </div>
              </div>

              <div className="bg-white border border-stone-200/80 rounded-xl p-6 space-y-3">
                <div className="flex items-center gap-2 text-base font-semibold text-[#17211B]">
                  <AlertTriangle className="w-4 h-4 text-[#B45309]" />
                  <span>Suspicious Activity & Anomaly Monitor</span>
                </div>
                {(overview.anomalyFlags || []).length === 0 ? (
                  <p className="text-sm text-[#526057]">
                    No abnormal booking cancellation spikes detected.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {overview.anomalyFlags.map((flag: any) => (
                      <div
                        key={flag.uid}
                        className="flex justify-between text-sm bg-amber-50 border border-amber-200 rounded-lg px-4 py-2"
                      >
                        <span className="font-mono-tabular">{flag.uid}</span>
                        <span className="text-amber-900 font-medium">{flag.reason}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'approvals' && (
            <section className="space-y-4">
              <h1 className="text-2xl font-semibold text-[#17211B]">
                Business Listing Approvals
              </h1>
              <div className="space-y-3">
                {businesses.map((biz) => (
                  <div
                    key={biz.id}
                    className="bg-white border border-stone-200/80 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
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
                      <p className="text-base font-semibold text-[#17211B]">{biz.name}</p>
                      <p className="text-xs text-[#526057]">
                        Owner: {biz.ownerName} ({biz.ownerEmail}) · ₹
                        {biz.basePrice.toLocaleString('en-IN')}/{biz.priceUnit}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleApproval(biz.id, 'approved', !biz.isFeatured)}
                        className="px-3 py-1.5 text-xs font-medium bg-[#EFECE4] text-[#17211B] rounded-lg hover:bg-stone-300/60"
                      >
                        {biz.isFeatured ? 'Unfeature' : 'Feature'}
                      </button>
                      {biz.approvalStatus !== 'approved' && (
                        <button
                          type="button"
                          onClick={() => handleApproval(biz.id, 'approved', biz.isFeatured)}
                          className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#163829] hover:bg-[#1E4D3B] rounded-lg"
                        >
                          Approve
                        </button>
                      )}
                      {biz.approvalStatus !== 'rejected' && (
                        <button
                          type="button"
                          onClick={() => handleApproval(biz.id, 'rejected', false)}
                          className="px-3.5 py-1.5 text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100"
                        >
                          Reject
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {tab === 'destinations' && (
            <section className="space-y-6">
              <h1 className="text-2xl font-semibold text-[#17211B]">
                Manage Destinations & Categories
              </h1>

              <form
                onSubmit={handleCreateDestination}
                className="bg-white border border-stone-200/80 rounded-xl p-6 space-y-4"
              >
                <h2 className="text-lg font-semibold text-[#17211B]">Add Destination</h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <input
                    type="text"
                    placeholder="Destination name"
                    value={destName}
                    onChange={(e) => setDestName(e.target.value)}
                    required
                    className="px-3 py-2 text-sm bg-[#F7F5F0] border border-stone-200 rounded-lg"
                  />
                  <input
                    type="text"
                    placeholder="State"
                    value={destState}
                    onChange={(e) => setDestState(e.target.value)}
                    required
                    className="px-3 py-2 text-sm bg-[#F7F5F0] border border-stone-200 rounded-lg"
                  />
                  <input
                    type="text"
                    placeholder="Region"
                    value={destRegion}
                    onChange={(e) => setDestRegion(e.target.value)}
                    required
                    className="px-3 py-2 text-sm bg-[#F7F5F0] border border-stone-200 rounded-lg"
                  />
                  <input
                    type="text"
                    placeholder="Tagline"
                    value={destTagline}
                    onChange={(e) => setDestTagline(e.target.value)}
                    required
                    className="sm:col-span-3 px-3 py-2 text-sm bg-[#F7F5F0] border border-stone-200 rounded-lg"
                  />
                  <textarea
                    rows={2}
                    placeholder="Description"
                    value={destDesc}
                    onChange={(e) => setDestDesc(e.target.value)}
                    required
                    className="sm:col-span-3 px-3 py-2 text-sm bg-[#F7F5F0] border border-stone-200 rounded-lg"
                  />
                  <input
                    type="text"
                    placeholder="Latitude"
                    value={destLat}
                    onChange={(e) => setDestLat(e.target.value)}
                    className="px-3 py-2 text-sm bg-[#F7F5F0] border border-stone-200 rounded-lg font-mono-tabular"
                  />
                  <input
                    type="text"
                    placeholder="Longitude"
                    value={destLng}
                    onChange={(e) => setDestLng(e.target.value)}
                    className="px-3 py-2 text-sm bg-[#F7F5F0] border border-stone-200 rounded-lg font-mono-tabular"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 text-sm font-semibold text-white bg-[#163829] rounded-lg"
                  >
                    Create Destination
                  </button>
                </div>
              </form>

              <form
                onSubmit={handleCreateCategory}
                className="bg-white border border-stone-200/80 rounded-xl p-6 space-y-4"
              >
                <h2 className="text-lg font-semibold text-[#17211B]">
                  Tourism Categories ({categories.length})
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="text"
                    placeholder="Category name"
                    value={catName}
                    onChange={(e) => setCatName(e.target.value)}
                    required
                    className="px-3 py-2 text-sm bg-[#F7F5F0] border border-stone-200 rounded-lg"
                  />
                  <input
                    type="text"
                    placeholder="Short description"
                    value={catDesc}
                    onChange={(e) => setCatDesc(e.target.value)}
                    required
                    className="px-3 py-2 text-sm bg-[#F7F5F0] border border-stone-200 rounded-lg"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 text-sm font-semibold text-white bg-[#163829] rounded-lg"
                  >
                    Add Category
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2">
                  {categories.map((c) => (
                    <div key={c.id} className="bg-[#F7F5F0] rounded-lg px-4 py-2.5 text-sm">
                      <span className="font-semibold text-[#17211B]">{c.name}</span>
                      <p className="text-xs text-[#526057]">{c.description}</p>
                    </div>
                  ))}
                </div>
              </form>
            </section>
          )}

          {tab === 'users' && (
            <section className="space-y-4">
              <h1 className="text-2xl font-semibold text-[#17211B]">User Accounts</h1>
              <div className="bg-white border border-stone-200/80 rounded-xl overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-stone-200 text-xs text-[#526057]">
                    <tr>
                      <th className="px-4 py-3 font-medium">Name & Email</th>
                      <th className="px-4 py-3 font-medium">Role</th>
                      <th className="px-4 py-3 font-medium">Status</th>
                      <th className="px-4 py-3 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {users.map((u) => (
                      <tr key={u.uid}>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-[#17211B]">{u.fullName}</p>
                          <p className="text-xs text-[#526057]">{u.email}</p>
                        </td>
                        <td className="px-4 py-3">
                          <select
                            value={u.role}
                            onChange={(e) => handleUserUpdate(u.uid, { role: e.target.value })}
                            className="px-2.5 py-1 text-xs bg-[#F7F5F0] border border-stone-200 rounded-md"
                          >
                            <option value="tourist">tourist</option>
                            <option value="business_owner">business_owner</option>
                            <option value="admin">admin</option>
                          </select>
                        </td>
                        <td className="px-4 py-3 text-xs font-semibold">
                          {u.isActive ? (
                            <span className="text-[#15803D]">Active</span>
                          ) : (
                            <span className="text-red-700">Suspended</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleUserUpdate(u.uid, { isActive: !u.isActive })}
                            className="text-xs font-semibold text-[#163829] hover:underline"
                          >
                            {u.isActive ? 'Suspend' : 'Activate'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {tab === 'bookings' && (
            <section className="space-y-4">
              <h1 className="text-2xl font-semibold text-[#17211B]">Platform Booking Monitor</h1>
              <div className="bg-white border border-stone-200/80 rounded-xl overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-stone-200 text-xs text-[#526057]">
                    <tr>
                      <th className="px-4 py-3 font-medium">Code</th>
                      <th className="px-4 py-3 font-medium">Business</th>
                      <th className="px-4 py-3 font-medium">Dates</th>
                      <th className="px-4 py-3 font-medium">Status</th>
                      <th className="px-4 py-3 font-medium text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {bookings.map((b) => (
                      <tr key={b.id}>
                        <td className="px-4 py-3 font-mono-tabular font-semibold">
                          {b.bookingCode}
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-medium text-[#17211B]">{b.businessName}</p>
                          <p className="text-xs text-[#526057]">{b.contactName}</p>
                        </td>
                        <td className="px-4 py-3 font-mono-tabular text-xs">
                          {b.startDate} to {b.endDate}
                        </td>
                        <td className="px-4 py-3 text-xs font-semibold">{b.status}</td>
                        <td className="px-4 py-3 font-mono-tabular text-right font-semibold">
                          ₹{b.totalPrice.toLocaleString('en-IN')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {tab === 'reviews' && (
            <section className="space-y-4">
              <h1 className="text-2xl font-semibold text-[#17211B]">Reported Reviews</h1>
              {(overview?.reportedReviews || []).length === 0 ? (
                <EmptyState
                  title="No reported reviews"
                  description="All community reviews are currently clear."
                />
              ) : (
                <div className="space-y-3">
                  {overview.reportedReviews.map((rev: any) => (
                    <div
                      key={rev.id}
                      className="bg-white border border-stone-200/80 rounded-xl p-5 flex flex-col sm:flex-row justify-between gap-4"
                    >
                      <div>
                        <p className="text-xs text-[#526057]">
                          {rev.businessName} · By {rev.touristName} · Flag: {rev.reportReason}
                        </p>
                        <p className="text-base font-semibold text-[#17211B] mt-1">{rev.title}</p>
                        <p className="text-sm text-[#526057] mt-1">{rev.comment}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleModerateReview(rev.id, 'published')}
                          className="px-3.5 py-1.5 text-xs font-semibold bg-[#EFECE4] text-[#17211B] rounded-lg"
                        >
                          Keep Published
                        </button>
                        <button
                          type="button"
                          onClick={() => handleModerateReview(rev.id, 'hidden')}
                          className="px-3.5 py-1.5 text-xs font-semibold text-white bg-red-700 rounded-lg"
                        >
                          Hide Review
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
        </main>
      </div>
    </div>
  );
};
