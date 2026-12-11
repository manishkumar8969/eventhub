import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Loader2, RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';
import { ModalDialog } from './ModalDialog';
import { bookEventTickets } from '../services/bookingService';
import { formatEventDateIST, formatPaiseToINR, parseApiError } from '../utils/formatters';

export const BookingModal = ({ event, isOpen, onClose, onBookingSuccess, onVerifyRefresh }) => {
  const [ticketsInput, setTicketsInput] = useState('1');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorState, setErrorState] = useState(null);
  const [confirmedBooking, setConfirmedBooking] = useState(null);

  useEffect(() => {
    if (isOpen) {
      setTicketsInput('1');
      setErrorState(null);
      setConfirmedBooking(null);
      setIsSubmitting(false);
    }
  }, [isOpen, event?._id]);

  if (!event) return null;

  const parsedTickets = Number(ticketsInput);
  const isValidQty =
    Number.isInteger(parsedTickets) && parsedTickets >= 1 && parsedTickets <= event.seatsAvailable;
  const estimatedTotal = isValidQty ? event.ticketPrice * parsedTickets : 0;

  const handleConfirm = async (e) => {
    e.preventDefault();
    if (!isValidQty || isSubmitting || errorState?.isAmbiguous) return;

    setIsSubmitting(true);
    setErrorState(null);

    try {
      const data = await bookEventTickets(event._id, parsedTickets);
      setConfirmedBooking(data.booking);
      toast.success('Tickets booked successfully!');
      if (onBookingSuccess) {
        onBookingSuccess();
      }
    } catch (err) {
      setErrorState(parseApiError(err, 'Unable to complete booking.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <ModalDialog
      isOpen={isOpen}
      isBusy={isSubmitting}
      onClose={onClose}
      title={confirmedBooking ? 'Booking Confirmed' : `Book Tickets — ${event.name}`}
    >
      {confirmedBooking ? (
        <div className="space-y-5">
          <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" aria-hidden="true" />
            <div>
              <p className="font-semibold">Your seats are reserved!</p>
              <p className="mt-0.5 text-xs text-emerald-700">
                Booking Reference: <span className="font-mono">{confirmedBooking._id}</span>
              </p>
            </div>
          </div>

          <dl className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm">
            <div className="flex justify-between py-2.5">
              <dt className="text-slate-500">Event</dt>
              <dd className="font-medium text-slate-900">{event.name}</dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="text-slate-500">Tickets</dt>
              <dd className="font-medium text-slate-900">{confirmedBooking.tickets}</dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="text-slate-500">Price per Ticket</dt>
              <dd className="font-medium text-slate-900">
                {formatPaiseToINR(confirmedBooking.unitPrice)}
              </dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="font-semibold text-slate-700">Total Paid</dt>
              <dd className="text-base font-bold text-indigo-700">
                {formatPaiseToINR(confirmedBooking.totalPrice)}
              </dd>
            </div>
          </dl>

          <div className="flex flex-wrap justify-end gap-3">
            <Link
              to="/my-bookings"
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              View My Bookings
            </Link>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Done
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleConfirm} className="space-y-5">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
            <p className="font-semibold text-slate-900">{event.venue}</p>
            <p className="mt-0.5 text-slate-600">{formatEventDateIST(event.dateTime)}</p>
            <div className="mt-2 flex items-center justify-between border-t border-slate-200 pt-2 text-xs text-slate-600">
              <span>Unit price: {formatPaiseToINR(event.ticketPrice)}</span>
              <span>{event.seatsAvailable} seats left</span>
            </div>
          </div>

          {errorState && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-700"
            >
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <div>
                  <p>{errorState.message}</p>
                  {errorState.isAmbiguous && (
                    <button
                      type="button"
                      onClick={() => {
                        onVerifyRefresh();
                        onClose();
                      }}
                      className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-red-100 px-3 py-1.5 text-xs font-semibold text-red-800 hover:bg-red-200"
                    >
                      <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                      Refresh &amp; Verify
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          <div>
            <label htmlFor="booking-tickets" className="block text-sm font-medium text-slate-700">
              Number of tickets
            </label>
            <input
              id="booking-tickets"
              type="number"
              min={1}
              max={event.seatsAvailable}
              step={1}
              value={ticketsInput}
              disabled={isSubmitting || errorState?.isAmbiguous}
              onChange={(e) => setTicketsInput(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
            {!isValidQty && (
              <p className="mt-1 text-xs text-red-600">
                Enter a whole number between 1 and {event.seatsAvailable}.
              </p>
            )}
          </div>

          <div className="flex items-center justify-between rounded-xl bg-indigo-50 px-4 py-3">
            <span className="text-sm font-medium text-indigo-900">Estimated Total</span>
            <span className="text-lg font-bold text-indigo-700">
              {formatPaiseToINR(estimatedTotal)}
            </span>
          </div>

          <div className="flex justify-end gap-3">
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
              disabled={!isValidQty || isSubmitting || Boolean(errorState?.isAmbiguous)}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              {isSubmitting ? 'Reserving...' : 'Confirm Booking'}
            </button>
          </div>
        </form>
      )}
    </ModalDialog>
  );
};
