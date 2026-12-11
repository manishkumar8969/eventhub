import { useCallback, useEffect, useRef, useState } from 'react';
import { CalendarX2, Filter, Loader2, RefreshCw, RotateCcw, Search } from 'lucide-react';
import { EVENT_CATEGORIES } from '../constants/auth';
import { EventCard } from '../components/EventCard';
import { BookingModal } from '../components/BookingModal';
import { fetchUpcomingEvents, searchEvents } from '../services/eventService';
import { istDateRangeToIsoBounds, parseApiError, rupeesInputToPaise } from '../utils/formatters';

const INITIAL_FILTERS = {
  name: '',
  venue: '',
  category: '',
  startDate: '',
  endDate: '',
  minPrice: '',
  maxPrice: '',
};

export const EventsPage = () => {
  const [events, setEvents] = useState([]);
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [activeQuery, setActiveQuery] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [filterValidationError, setFilterValidationError] = useState('');
  const [selectedEvent, setSelectedEvent] = useState(null);

  const abortRef = useRef(null);

  const loadEvents = useCallback(async (queryParams) => {
    if (abortRef.current) {
      abortRef.current.abort();
    }
    const controller = new AbortController();
    abortRef.current = controller;

    setIsLoading(true);
    setErrorMessage('');

    try {
      const hasParams = queryParams && Object.keys(queryParams).length > 0;
      const data = hasParams
        ? await searchEvents(queryParams, controller.signal)
        : await fetchUpcomingEvents(controller.signal);
      setEvents(data.events || []);
    } catch (err) {
      if (err?.name === 'CanceledError' || err?.code === 'ERR_CANCELED') {
        return;
      }
      setErrorMessage(parseApiError(err, 'Failed to load upcoming events.').message);
    } finally {
      if (abortRef.current === controller) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    loadEvents(activeQuery);
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [activeQuery, loadEvents]);

  const handleApplyFilters = (e) => {
    e.preventDefault();
    setFilterValidationError('');

    const params = {};
    if (filters.name.trim()) params.name = filters.name.trim();
    if (filters.venue.trim()) params.venue = filters.venue.trim();
    if (filters.category) params.category = filters.category;

    if (filters.startDate && filters.endDate && filters.startDate > filters.endDate) {
      setFilterValidationError('Start date cannot be later than end date.');
      return;
    }

    const { startDate, endDate } = istDateRangeToIsoBounds(filters.startDate, filters.endDate);
    if (startDate) params.startDate = startDate;
    if (endDate) params.endDate = endDate;

    if (filters.minPrice.trim() !== '') {
      const minPaise = rupeesInputToPaise(filters.minPrice);
      if (minPaise === null) {
        setFilterValidationError('Minimum price must be a valid non-negative rupee amount.');
        return;
      }
      params.minPrice = minPaise;
    }

    if (filters.maxPrice.trim() !== '') {
      const maxPaise = rupeesInputToPaise(filters.maxPrice);
      if (maxPaise === null) {
        setFilterValidationError('Maximum price must be a valid non-negative rupee amount.');
        return;
      }
      params.maxPrice = maxPaise;
    }

    if (
      params.minPrice !== undefined &&
      params.maxPrice !== undefined &&
      params.minPrice > params.maxPrice
    ) {
      setFilterValidationError('Minimum price cannot exceed maximum price.');
      return;
    }

    setActiveQuery(Object.keys(params).length > 0 ? params : null);
  };

  const handleResetFilters = () => {
    setFilters(INITIAL_FILTERS);
    setFilterValidationError('');
    setActiveQuery(null);
  };

  const refreshEvents = () => {
    loadEvents(activeQuery);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">Upcoming Events</h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Browse live availability and reserve tickets with instant confirmation.
          </p>
        </div>
        <button
          type="button"
          onClick={refreshEvents}
          disabled={isLoading}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
          Refresh
        </button>
      </div>

      <section
        aria-label="Search and filter events"
        className="mb-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
      >
        <form onSubmit={handleApplyFilters} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label htmlFor="filter-name" className="block text-xs font-semibold text-slate-600">
                Event Name
              </label>
              <div className="relative mt-1">
                <Search
                  className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="filter-name"
                  type="text"
                  value={filters.name}
                  onChange={(e) => setFilters((prev) => ({ ...prev, name: e.target.value }))}
                  placeholder="Search by name"
                  className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
            </div>

            <div>
              <label htmlFor="filter-venue" className="block text-xs font-semibold text-slate-600">
                Venue
              </label>
              <input
                id="filter-venue"
                type="text"
                value={filters.venue}
                onChange={(e) => setFilters((prev) => ({ ...prev, venue: e.target.value }))}
                placeholder="City or arena"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div>
              <label
                htmlFor="filter-category"
                className="block text-xs font-semibold text-slate-600"
              >
                Category
              </label>
              <select
                id="filter-category"
                value={filters.category}
                onChange={(e) => setFilters((prev) => ({ ...prev, category: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm capitalize focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              >
                <option value="">All Categories</option>
                {EVENT_CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label
                  htmlFor="filter-min-price"
                  className="block text-xs font-semibold text-slate-600"
                >
                  Min Price (₹)
                </label>
                <input
                  id="filter-min-price"
                  type="text"
                  inputMode="decimal"
                  value={filters.minPrice}
                  onChange={(e) => setFilters((prev) => ({ ...prev, minPrice: e.target.value }))}
                  placeholder="0"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
              <div>
                <label
                  htmlFor="filter-max-price"
                  className="block text-xs font-semibold text-slate-600"
                >
                  Max Price (₹)
                </label>
                <input
                  id="filter-max-price"
                  type="text"
                  inputMode="decimal"
                  value={filters.maxPrice}
                  onChange={(e) => setFilters((prev) => ({ ...prev, maxPrice: e.target.value }))}
                  placeholder="5000"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="filter-start-date"
                className="block text-xs font-semibold text-slate-600"
              >
                From Date (IST)
              </label>
              <input
                id="filter-start-date"
                type="date"
                value={filters.startDate}
                onChange={(e) => setFilters((prev) => ({ ...prev, startDate: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div>
              <label
                htmlFor="filter-end-date"
                className="block text-xs font-semibold text-slate-600"
              >
                To Date (IST)
              </label>
              <input
                id="filter-end-date"
                type="date"
                value={filters.endDate}
                onChange={(e) => setFilters((prev) => ({ ...prev, endDate: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div className="flex items-end gap-2 sm:col-span-2">
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
              >
                <Filter className="h-4 w-4" aria-hidden="true" />
                Apply Filters
              </button>
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                Reset
              </button>
            </div>
          </div>

          {filterValidationError && (
            <p role="alert" className="text-sm font-medium text-red-600">
              {filterValidationError}
            </p>
          )}
        </form>
      </section>

      {isLoading ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white py-16">
          <Loader2 className="h-8 w-8 animate-spin text-indigo-600" aria-hidden="true" />
          <p className="mt-3 text-sm font-medium text-slate-600">Loading upcoming events...</p>
        </div>
      ) : errorMessage ? (
        <div
          role="alert"
          className="flex flex-col items-center justify-center rounded-2xl border border-red-200 bg-red-50 p-10 text-center"
        >
          <p className="text-sm font-semibold text-red-700">{errorMessage}</p>
          <button
            type="button"
            onClick={refreshEvents}
            className="mt-4 rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
          >
            Try Again
          </button>
        </div>
      ) : events.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white py-16 text-center">
          <CalendarX2 className="h-10 w-10 text-slate-400" aria-hidden="true" />
          <h2 className="mt-3 text-lg font-semibold text-slate-900">No upcoming events found</h2>
          <p className="mt-1 text-sm text-slate-500">
            Try adjusting or resetting your search filters to see all available events.
          </p>
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {events.map((event) => (
            <EventCard key={event._id} event={event} onBookClick={setSelectedEvent} />
          ))}
        </div>
      )}

      <BookingModal
        event={selectedEvent}
        isOpen={Boolean(selectedEvent)}
        onClose={() => setSelectedEvent(null)}
        onBookingSuccess={refreshEvents}
        onVerifyRefresh={refreshEvents}
      />
    </div>
  );
};
