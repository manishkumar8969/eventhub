import { useEffect, useState } from 'react';
import { AlertTriangle, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { ModalDialog } from '../ModalDialog';
import { EVENT_CATEGORIES } from '../../constants/auth';
import { createEvent, updateEvent } from '../../services/eventService';
import {
  isoToIstDateTimeInput,
  istDateTimeInputToIso,
  paiseToRupeesInput,
  parseApiError,
  rupeesInputToPaise,
} from '../../utils/formatters';

export const EventFormModal = ({ isOpen, mode, event, onClose, onSaved }) => {
  const isEdit = mode === 'edit';

  const [eventCode, setEventCode] = useState('');
  const [name, setName] = useState('');
  const [venue, setVenue] = useState('');
  const [category, setCategory] = useState('conference');
  const [dateTime, setDateTime] = useState('');
  const [ticketPriceRupees, setTicketPriceRupees] = useState('');
  const [seatsAvailable, setSeatsAvailable] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMessage('');
    setIsSubmitting(false);

    if (isEdit && event) {
      setEventCode(event.eventCode || '');
      setName(event.name || '');
      setVenue(event.venue || '');
      setCategory(event.category || 'conference');
      setDateTime(isoToIstDateTimeInput(event.dateTime));
      setTicketPriceRupees(paiseToRupeesInput(event.ticketPrice));
      setSeatsAvailable('');
    } else {
      setEventCode('');
      setName('');
      setVenue('');
      setCategory('conference');
      setDateTime('');
      setTicketPriceRupees('');
      setSeatsAvailable('');
    }
  }, [isOpen, isEdit, event]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMessage('');

    const trimmedCode = eventCode.trim().toUpperCase();
    const trimmedName = name.trim();
    const trimmedVenue = venue.trim();

    if (trimmedCode.length < 2) {
      setErrorMessage('Event code must be at least 2 characters.');
      return;
    }
    if (trimmedName.length < 2 || trimmedVenue.length < 2) {
      setErrorMessage('Event name and venue must each be at least 2 characters.');
      return;
    }
    if (!dateTime) {
      setErrorMessage('Event date and time is required.');
      return;
    }

    const pricePaise = rupeesInputToPaise(ticketPriceRupees);
    if (pricePaise === null) {
      setErrorMessage('Ticket price must be a valid non-negative rupee amount.');
      return;
    }

    const payload = {
      eventCode: trimmedCode,
      name: trimmedName,
      venue: trimmedVenue,
      category,
      dateTime: istDateTimeInputToIso(dateTime),
      ticketPrice: pricePaise,
    };

    if (!isEdit) {
      const parsedSeats = Number(seatsAvailable);
      if (!Number.isInteger(parsedSeats) || parsedSeats < 0) {
        setErrorMessage('Initial seats must be a non-negative whole number.');
        return;
      }
      payload.seatsAvailable = parsedSeats;
    }

    setIsSubmitting(true);
    try {
      if (isEdit) {
        await updateEvent(event._id, payload);
        toast.success('Event updated successfully.');
      } else {
        await createEvent(payload);
        toast.success('Event created successfully.');
      }
      onSaved();
      onClose();
    } catch (err) {
      setErrorMessage(parseApiError(err, 'Unable to save event.').message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <ModalDialog
      isOpen={isOpen}
      isBusy={isSubmitting}
      onClose={onClose}
      title={isEdit ? `Edit Event — ${event?.eventCode}` : 'Create New Event'}
      maxWidthClass="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {errorMessage && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="admin-event-code" className="block text-sm font-medium text-slate-700">
              Event Code
            </label>
            <input
              id="admin-event-code"
              type="text"
              required
              value={eventCode}
              onChange={(e) => setEventCode(e.target.value)}
              placeholder="CONF-2026"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm uppercase focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div>
            <label
              htmlFor="admin-event-category"
              className="block text-sm font-medium text-slate-700"
            >
              Category
            </label>
            <select
              id="admin-event-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm capitalize focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              {EVENT_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="admin-event-name" className="block text-sm font-medium text-slate-700">
            Event Name
          </label>
          <input
            id="admin-event-name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Craft Engineering Summit"
            className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <div>
          <label htmlFor="admin-event-venue" className="block text-sm font-medium text-slate-700">
            Venue
          </label>
          <input
            id="admin-event-venue"
            type="text"
            required
            value={venue}
            onChange={(e) => setVenue(e.target.value)}
            placeholder="Convention Center, Pune"
            className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="admin-event-datetime"
              className="block text-sm font-medium text-slate-700"
            >
              Date &amp; Time (IST)
            </label>
            <input
              id="admin-event-datetime"
              type="datetime-local"
              required
              value={dateTime}
              onChange={(e) => setDateTime(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div>
            <label htmlFor="admin-event-price" className="block text-sm font-medium text-slate-700">
              Ticket Price (₹)
            </label>
            <input
              id="admin-event-price"
              type="text"
              inputMode="decimal"
              required
              value={ticketPriceRupees}
              onChange={(e) => setTicketPriceRupees(e.target.value)}
              placeholder="499.00"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>
        </div>

        {isEdit ? (
          <p className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
            Current available seats:{' '}
            <span className="font-semibold text-slate-900">{event?.seatsAvailable}</span>. Seat
            inventory cannot be overwritten here; use <span className="font-medium">Add Seats</span>{' '}
            instead.
          </p>
        ) : (
          <div>
            <label htmlFor="admin-event-seats" className="block text-sm font-medium text-slate-700">
              Initial Seats
            </label>
            <input
              id="admin-event-seats"
              type="number"
              min={0}
              step={1}
              required
              value={seatsAvailable}
              onChange={(e) => setSeatsAvailable(e.target.value)}
              placeholder="100"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>
        )}

        <div className="flex justify-end gap-3 pt-2">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50"
          >
            {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {isEdit ? 'Update Event' : 'Save Event'}
          </button>
        </div>
      </form>
    </ModalDialog>
  );
};
