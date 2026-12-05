import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, Clock, Plus, Trash2, ArrowUp, ArrowDown } from 'lucide-react';
import { api, extractApiError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { BusinessSummary, Destination, ItineraryItemRecord, ItineraryRecord } from '../types/tourism';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { EmptyState } from '../components/EmptyState';
import { ErrorMessage } from '../components/ErrorMessage';
import { ConfirmationModal } from '../components/ConfirmationModal';

export const ItineraryPlannerPage: React.FC = () => {
  const { profile, loading: authLoading, signInWithGoogle } = useAuth();
  const [itineraries, setItineraries] = useState<ItineraryRecord[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [businesses, setBusinesses] = useState<BusinessSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Create Trip Form
  const [showNewTrip, setShowNewTrip] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDestId, setNewDestId] = useState('');
  const [newStartDate, setNewStartDate] = useState('');
  const [newEndDate, setNewEndDate] = useState('');
  const [newNotes, setNewNotes] = useState('');

  // Add Activity Form
  const [itemDay, setItemDay] = useState(1);
  const [itemTime, setItemTime] = useState('09:30');
  const [itemBusinessId, setItemBusinessId] = useState('');
  const [itemTitle, setItemTitle] = useState('');
  const [itemCategory, setItemCategory] = useState('Experience');
  const [itemNotes, setItemNotes] = useState('');

  const [deleteTargetId, setDeleteTargetId] = useState<number | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [destRes, bizRes] = await Promise.all([
        api.get('/destinations'),
        api.get('/businesses', { params: { limit: 50 } }),
      ]);
      setDestinations(destRes.data.destinations || []);
      setBusinesses(bizRes.data.businesses || []);

      if (profile) {
        const itinRes = await api.get('/itineraries');
        const list: ItineraryRecord[] = itinRes.data.itineraries || [];
        setItineraries(list);
        if (list.length > 0 && !list.some((t) => t.id === selectedId)) {
          setSelectedId(list[0].id);
        }
      }
    } catch (err) {
      setError(extractApiError(err, 'Unable to load itinerary planner.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!authLoading) loadData();
  }, [authLoading, profile?.uid]);

  const activeTrip = useMemo(
    () => itineraries.find((t) => t.id === selectedId) || null,
    [itineraries, selectedId],
  );

  const groupedDays = useMemo(() => {
    if (!activeTrip) return [];
    const maxDay = Math.max(
      3,
      ...activeTrip.items.map((item) => item.dayNumber),
    );
    const days: { day: number; items: ItineraryItemRecord[] }[] = [];
    for (let d = 1; d <= maxDay; d += 1) {
      days.push({
        day: d,
        items: activeTrip.items.filter((i) => i.dayNumber === d),
      });
    }
    return days;
  }, [activeTrip]);

  const handleCreateTrip = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.post('/itineraries', {
        title: newTitle,
        destinationId: newDestId ? Number(newDestId) : null,
        startDate: newStartDate || null,
        endDate: newEndDate || null,
        notes: newNotes || null,
      });
      const created: ItineraryRecord = res.data.itinerary;
      setItineraries((prev) => [created, ...prev]);
      setSelectedId(created.id);
      setShowNewTrip(false);
      setNewTitle('');
      setNewNotes('');
    } catch (err) {
      setError(extractApiError(err, 'Unable to create itinerary.'));
    }
  };

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTrip) return;
    const linkedBiz = businesses.find((b) => b.id === Number(itemBusinessId));
    const finalTitle = itemTitle.trim() || linkedBiz?.name || '';
    if (!finalTitle) return;

    try {
      const res = await api.post(`/itineraries/${activeTrip.id}/items`, {
        dayNumber: itemDay,
        timeSlot: itemTime,
        title: finalTitle,
        category: linkedBiz ? linkedBiz.categoryName : itemCategory,
        businessId: linkedBiz ? linkedBiz.id : null,
        notes: itemNotes,
      });
      const createdItem: ItineraryItemRecord = {
        ...res.data.item,
        businessName: linkedBiz?.name || null,
        businessSlug: linkedBiz?.slug || null,
      };
      setItineraries((prev) =>
        prev.map((t) =>
          t.id === activeTrip.id ? { ...t, items: [...t.items, createdItem] } : t,
        ),
      );
      setItemTitle('');
      setItemBusinessId('');
      setItemNotes('');
    } catch (err) {
      setError(extractApiError(err, 'Unable to add activity.'));
    }
  };

  const handleMoveItemDay = async (item: ItineraryItemRecord, delta: number) => {
    if (!activeTrip) return;
    const nextDay = Math.max(1, item.dayNumber + delta);
    try {
      await api.put(`/itineraries/${activeTrip.id}/items/${item.id}`, {
        dayNumber: nextDay,
      });
      setItineraries((prev) =>
        prev.map((t) =>
          t.id === activeTrip.id
            ? {
                ...t,
                items: t.items.map((i) => (i.id === item.id ? { ...i, dayNumber: nextDay } : i)),
              }
            : t,
        ),
      );
    } catch (err) {
      setError(extractApiError(err, 'Unable to move item.'));
    }
  };

  const handleDeleteItem = async (itemId: number) => {
    if (!activeTrip) return;
    try {
      await api.delete(`/itineraries/${activeTrip.id}/items/${itemId}`);
      setItineraries((prev) =>
        prev.map((t) =>
          t.id === activeTrip.id
            ? { ...t, items: t.items.filter((i) => i.id !== itemId) }
            : t,
        ),
      );
    } catch (err) {
      setError(extractApiError(err, 'Unable to remove activity.'));
    }
  };

  const handleDeleteTrip = async () => {
    if (!deleteTargetId) return;
    try {
      await api.delete(`/itineraries/${deleteTargetId}`);
      const remaining = itineraries.filter((t) => t.id !== deleteTargetId);
      setItineraries(remaining);
      setSelectedId(remaining[0]?.id || null);
      setDeleteTargetId(null);
    } catch (err) {
      setError(extractApiError(err, 'Unable to delete itinerary.'));
    }
  };

  if (authLoading || loading) return <LoadingSpinner label="Loading itinerary planner..." />;

  if (!profile) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16">
        <EmptyState
          title="Sign in to plan & save multi-day itineraries"
          description="Create day-by-day travel schedules linking local homestays, heritage walks, and craft workshops across India."
          actionLabel="Sign In with Google"
          onAction={signInWithGoogle}
        />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#8C6239] mb-1">Travel Workspace</p>
          <h1 className="text-3xl sm:text-4xl font-semibold text-[#17211B]">
            Multi-Day Itinerary Planner
          </h1>
          <p className="text-sm text-[#526057] mt-1">
            Arrange local stays, guided treks, and craft workshops day by day.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowNewTrip((prev) => !prev)}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#163829] hover:bg-[#1E4D3B] rounded-lg whitespace-nowrap self-start"
        >
          <Plus className="w-4 h-4" /> New Travel Plan
        </button>
      </div>

      {error && <ErrorMessage message={error} onRetry={loadData} />}

      {showNewTrip && (
        <form
          onSubmit={handleCreateTrip}
          className="bg-white border border-stone-200 rounded-xl p-6 space-y-4"
        >
          <h2 className="text-lg font-semibold text-[#17211B]">Create New Itinerary</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#526057] mb-1">Trip Title</label>
              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g., 4-Day Coorg & Wayanad Coffee Trail"
                required
                className="w-full px-3 py-2 text-sm bg-[#F7F5F0] border border-stone-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#526057] mb-1">
                Primary Destination
              </label>
              <select
                value={newDestId}
                onChange={(e) => setNewDestId(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#F7F5F0] border border-stone-200 rounded-lg"
              >
                <option value="">Multiple / Flexible</option>
                {destinations.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-[#526057] mb-1">Start</label>
                <input
                  type="date"
                  value={newStartDate}
                  onChange={(e) => setNewStartDate(e.target.value)}
                  className="w-full px-2 py-2 text-xs bg-[#F7F5F0] border border-stone-200 rounded-lg font-mono-tabular"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#526057] mb-1">End</label>
                <input
                  type="date"
                  value={newEndDate}
                  onChange={(e) => setNewEndDate(e.target.value)}
                  className="w-full px-2 py-2 text-xs bg-[#F7F5F0] border border-stone-200 rounded-lg font-mono-tabular"
                />
              </div>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#526057] mb-1">Trip Notes</label>
            <input
              type="text"
              value={newNotes}
              onChange={(e) => setNewNotes(e.target.value)}
              placeholder="Travel preferences, transit reminders..."
              className="w-full px-3 py-2 text-sm bg-[#F7F5F0] border border-stone-200 rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowNewTrip(false)}
              className="px-4 py-2 text-sm font-medium text-[#17211B] bg-[#EFECE4] rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-sm font-semibold text-white bg-[#163829] rounded-lg hover:bg-[#1E4D3B]"
            >
              Save Plan
            </button>
          </div>
        </form>
      )}

      {itineraries.length === 0 ? (
        <EmptyState
          title="No itineraries created yet"
          description="Start your first multi-day travel plan to organize stays, guides, and regional dining."
          actionLabel="Create First Itinerary"
          onAction={() => setShowNewTrip(true)}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Trip List & Add Activity */}
          <div className="lg:col-span-4 space-y-6">
            <div className="bg-white border border-stone-200/80 rounded-xl p-5 space-y-2">
              <h2 className="text-sm font-semibold text-[#526057] pb-2 border-b border-stone-100">
                Saved Trips ({itineraries.length})
              </h2>
              {itineraries.map((trip) => (
                <div
                  key={trip.id}
                  className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg transition-colors cursor-pointer ${
                    trip.id === activeTrip?.id
                      ? 'bg-[#163829] text-white'
                      : 'hover:bg-[#F7F5F0] text-[#17211B]'
                  }`}
                  onClick={() => setSelectedId(trip.id)}
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">{trip.title}</p>
                    <p
                      className={`text-xs ${
                        trip.id === activeTrip?.id ? 'text-stone-200' : 'text-[#526057]'
                      }`}
                    >
                      {trip.items.length} activities
                      {trip.startDate ? ` · ${trip.startDate}` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setDeleteTargetId(trip.id);
                    }}
                    aria-label="Delete itinerary"
                    className={`p-1.5 rounded hover:bg-black/15 ${
                      trip.id === activeTrip?.id ? 'text-stone-200' : 'text-[#526057]'
                    }`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>

            {activeTrip && (
              <form
                onSubmit={handleAddItem}
                className="bg-white border border-stone-200/80 rounded-xl p-5 space-y-3.5"
              >
                <h3 className="text-base font-semibold text-[#17211B]">Add Day Activity</h3>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#526057] mb-1">Day</label>
                    <input
                      type="number"
                      min={1}
                      max={21}
                      value={itemDay}
                      onChange={(e) => setItemDay(Math.max(1, Number(e.target.value) || 1))}
                      className="w-full px-3 py-2 text-sm bg-[#F7F5F0] border border-stone-200 rounded-lg font-mono-tabular"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#526057] mb-1">Time</label>
                    <input
                      type="time"
                      value={itemTime}
                      onChange={(e) => setItemTime(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-[#F7F5F0] border border-stone-200 rounded-lg font-mono-tabular"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#526057] mb-1">
                    Link Local Business (optional)
                  </label>
                  <select
                    value={itemBusinessId}
                    onChange={(e) => {
                      setItemBusinessId(e.target.value);
                      const found = businesses.find((b) => b.id === Number(e.target.value));
                      if (found && !itemTitle) setItemTitle(found.name);
                    }}
                    className="w-full px-3 py-2 text-sm bg-[#F7F5F0] border border-stone-200 rounded-lg"
                  >
                    <option value="">Custom attraction or stop</option>
                    {businesses.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name} ({b.destinationName})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#526057] mb-1">
                    Activity Title
                  </label>
                  <input
                    type="text"
                    value={itemTitle}
                    onChange={(e) => setItemTitle(e.target.value)}
                    placeholder="e.g., Sunrise walk at Matanga Hill"
                    required
                    className="w-full px-3 py-2 text-sm bg-[#F7F5F0] border border-stone-200 rounded-lg"
                  />
                </div>

                {!itemBusinessId && (
                  <div>
                    <label className="block text-xs font-medium text-[#526057] mb-1">
                      Category
                    </label>
                    <select
                      value={itemCategory}
                      onChange={(e) => setItemCategory(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-[#F7F5F0] border border-stone-200 rounded-lg"
                    >
                      <option value="Experience">Experience</option>
                      <option value="Homestay">Homestay</option>
                      <option value="Dining">Dining</option>
                      <option value="Transit">Transit</option>
                      <option value="Sightseeing">Sightseeing</option>
                    </select>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-[#526057] mb-1">Notes</label>
                  <textarea
                    rows={2}
                    value={itemNotes}
                    onChange={(e) => setItemNotes(e.target.value)}
                    placeholder="Packing notes, booking ID..."
                    className="w-full px-3 py-2 text-sm bg-[#F7F5F0] border border-stone-200 rounded-lg"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#163829] hover:bg-[#1E4D3B] rounded-lg"
                >
                  Add to Day {itemDay}
                </button>
              </form>
            )}
          </div>

          {/* Right Day-by-Day Schedule */}
          {activeTrip && (
            <div className="lg:col-span-8 space-y-5">
              <div className="bg-white border border-stone-200/80 rounded-xl p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-2xl font-semibold text-[#17211B]">{activeTrip.title}</h2>
                    <div className="flex items-center gap-2 text-xs text-[#526057] mt-1">
                      {activeTrip.destinationName && <span>{activeTrip.destinationName}</span>}
                      {activeTrip.startDate && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 font-mono-tabular">
                            <Calendar className="w-3.5 h-3.5" />
                            {activeTrip.startDate}
                            {activeTrip.endDate ? ` to ${activeTrip.endDate}` : ''}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
                {activeTrip.notes && (
                  <p className="text-sm text-[#526057] mt-3 pt-3 border-t border-stone-100">
                    {activeTrip.notes}
                  </p>
                )}
              </div>

              {groupedDays.map(({ day, items }) => (
                <div
                  key={day}
                  className="bg-white border border-stone-200/80 rounded-xl p-5 space-y-3"
                >
                  <div className="flex items-center justify-between border-b border-stone-100 pb-3">
                    <h3 className="text-base font-semibold text-[#163829]">Day {day}</h3>
                    <span className="font-mono-tabular text-xs text-[#526057]">
                      {items.length} {items.length === 1 ? 'stop' : 'stops'}
                    </span>
                  </div>

                  {items.length === 0 ? (
                    <p className="text-xs text-[#526057] py-2">
                      No stops scheduled for Day {day} yet.
                    </p>
                  ) : (
                    <div className="divide-y divide-stone-100">
                      {items.map((item) => (
                        <div
                          key={item.id}
                          className="py-3 first:pt-1 last:pb-1 flex items-start justify-between gap-4"
                        >
                          <div className="space-y-1">
                            <div className="flex items-center gap-2 text-xs text-[#526057]">
                              <span className="inline-flex items-center gap-1 font-mono-tabular font-semibold text-[#17211B]">
                                <Clock className="w-3 h-3" /> {item.timeSlot}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{item.category}</span>
                            </div>
                            <p className="text-sm font-semibold text-[#17211B]">
                              {item.businessSlug ? (
                                <Link
                                  to={`/businesses/${item.businessSlug}`}
                                  className="hover:text-[#163829] underline decoration-stone-300"
                                >
                                  {item.title}
                                </Link>
                              ) : (
                                item.title
                              )}
                            </p>
                            {item.notes && (
                              <p className="text-xs text-[#526057]">{item.notes}</p>
                            )}
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            {item.dayNumber > 1 && (
                              <button
                                type="button"
                                onClick={() => handleMoveItemDay(item, -1)}
                                title="Move to previous day"
                                className="p-1.5 text-[#526057] hover:text-[#17211B] rounded hover:bg-[#F7F5F0]"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleMoveItemDay(item, 1)}
                              title="Move to next day"
                              className="p-1.5 text-[#526057] hover:text-[#17211B] rounded hover:bg-[#F7F5F0]"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteItem(item.id)}
                              title="Remove activity"
                              className="p-1.5 text-[#526057] hover:text-red-700 rounded hover:bg-red-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <ConfirmationModal
        isOpen={deleteTargetId !== null}
        title="Delete travel itinerary?"
        message="This removes the trip and all scheduled day activities permanently."
        confirmLabel="Delete Trip"
        destructive
        onConfirm={handleDeleteTrip}
        onCancel={() => setDeleteTargetId(null)}
      />
    </div>
  );
};
