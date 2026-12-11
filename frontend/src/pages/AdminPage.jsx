import { useCallback, useEffect, useRef, useState } from 'react';
import { CalendarPlus, Loader2, Pencil, Plus, PlusCircle, RefreshCw, Trash2 } from 'lucide-react';
import { fetchUpcomingEvents } from '../services/eventService';
import { EventFormModal } from '../components/admin/EventFormModal';
import { AddSeatsModal } from '../components/admin/AddSeatsModal';
import { DeleteEventModal } from '../components/admin/DeleteEventModal';
import { formatEventDateIST, formatPaiseToINR, parseApiError } from '../utils/formatters';

export const AdminPage = () => {
  const [events, setEvents] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  const [formState, setFormState] = useState({ open: false, mode: 'create', event: null });
  const [seatsEvent, setSeatsEvent] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const abortRef = useRef(null);

  const loadEvents = useCallback(async () => {
    if (abortRef.current) {
      abortRef.current.abort();
    }
    const controller = new AbortController();
    abortRef.current = controller;

    setIsLoading(true);
    setErrorMessage('');

    try {
      const data = await fetchUpcomingEvents(controller.signal);
      setEvents(data.events || []);
    } catch (err) {
      if (err?.name === 'CanceledError' || err?.code === 'ERR_CANCELED') {
        return;
      }
      setErrorMessage(parseApiError(err, 'Failed to load events.').message);
    } finally {
      if (abortRef.current === controller) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    loadEvents();
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [loadEvents]);

  const totalSeatsAvailable = events.reduce((acc, evt) => acc + (evt.seatsAvailable || 0), 0);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">Admin Dashboard</h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Manage upcoming events, update schedules and pricing, and allocate seat capacity.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={loadEvents}
            disabled={isLoading}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw
              className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => setFormState({ open: true, mode: 'create', event: null })}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Create Event
          </button>
        </div>
      </div>

      <div className="mb-8 grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Upcoming Events
          </p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{events.length}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">
            Total Seats Available
          </p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{totalSeatsAvailable}</p>
        </div>
      </div>

      {isLoading ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white py-16">
          <Loader2 className="h-8 w-8 animate-spin text-indigo-600" aria-hidden="true" />
          <p className="mt-3 text-sm font-medium text-slate-600">Loading events...</p>
        </div>
      ) : errorMessage ? (
        <div
          role="alert"
          className="flex flex-col items-center justify-center rounded-2xl border border-red-200 bg-red-50 p-10 text-center"
        >
          <p className="text-sm font-semibold text-red-700">{errorMessage}</p>
          <button
            type="button"
            onClick={loadEvents}
            className="mt-4 rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
          >
            Try Again
          </button>
        </div>
      ) : events.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white py-16 text-center">
          <CalendarPlus className="h-10 w-10 text-slate-400" aria-hidden="true" />
          <h2 className="mt-3 text-lg font-semibold text-slate-900">No upcoming events yet</h2>
          <p className="mt-1 text-sm text-slate-500">
            Create your first event to start accepting attendee bookings.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">Event</th>
                  <th className="px-5 py-3.5">Category</th>
                  <th className="px-5 py-3.5">Schedule (IST)</th>
                  <th className="px-5 py-3.5">Price</th>
                  <th className="px-5 py-3.5">Seats</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {events.map((evt) => (
                  <tr key={evt._id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-4">
                      <p className="font-semibold text-slate-900">{evt.name}</p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        <span className="font-mono font-semibold text-slate-600">
                          {evt.eventCode}
                        </span>{' '}
                        • {evt.venue}
                      </p>
                    </td>
                    <td className="px-5 py-4 capitalize text-slate-600">{evt.category}</td>
                    <td className="px-5 py-4 text-slate-600">{formatEventDateIST(evt.dateTime)}</td>
                    <td className="px-5 py-4 font-semibold text-slate-900">
                      {formatPaiseToINR(evt.ticketPrice)}
                    </td>
                    <td className="px-5 py-4 font-semibold text-slate-700">{evt.seatsAvailable}</td>
                    <td className="px-5 py-4">
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setFormState({ open: true, mode: 'edit', event: evt })}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setSeatsEvent(evt)}
                          className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                        >
                          <PlusCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          Add Seats
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(evt)}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <EventFormModal
        isOpen={formState.open}
        mode={formState.mode}
        event={formState.event}
        onClose={() => setFormState({ open: false, mode: 'create', event: null })}
        onSaved={loadEvents}
      />

      <AddSeatsModal
        event={seatsEvent}
        isOpen={Boolean(seatsEvent)}
        onClose={() => setSeatsEvent(null)}
        onAdded={loadEvents}
      />

      <DeleteEventModal
        event={deleteTarget}
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onDeleted={loadEvents}
      />
    </div>
  );
};
