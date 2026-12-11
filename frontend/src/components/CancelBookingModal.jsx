import { useEffect, useState } from 'react';
import { AlertTriangle, Loader2, RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';
import { ModalDialog } from './ModalDialog';
import { cancelBookingRequest } from '../services/bookingService';
import { formatPaiseToINR, parseApiError } from '../utils/formatters';

export const CancelBookingModal = ({ booking, isOpen, onClose, onCancelled, onVerifyRefresh }) => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorState, setErrorState] = useState(null);

  useEffect(() => {
    if (isOpen) {
      setErrorState(null);
      setIsSubmitting(false);
    }
  }, [isOpen, booking?._id]);

  if (!booking) return null;

  const handleConfirmCancel = async () => {
    if (isSubmitting || errorState?.isAmbiguous) return;
    setIsSubmitting(true);
    setErrorState(null);

    try {
      await cancelBookingRequest(booking._id);
      toast.success('Booking cancelled and seats restored.');
      onCancelled();
      onClose();
    } catch (err) {
      setErrorState(parseApiError(err, 'Unable to cancel this booking.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <ModalDialog isOpen={isOpen} isBusy={isSubmitting} onClose={onClose} title="Cancel Booking">
      <div className="space-y-4">
        <p className="text-sm text-slate-600">
          Are you sure you want to cancel your reservation for{' '}
          <span className="font-semibold text-slate-900">
            {booking.eventId?.name || 'this event'}
          </span>
          ? This will immediately release{' '}
          <span className="font-semibold text-slate-900">{booking.tickets}</span>{' '}
          {booking.tickets === 1 ? 'ticket' : 'tickets'} ({formatPaiseToINR(booking.totalPrice)}).
        </p>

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

        <div className="flex justify-end gap-3 pt-2">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            Keep Booking
          </button>
          <button
            type="button"
            disabled={isSubmitting || Boolean(errorState?.isAmbiguous)}
            onClick={handleConfirmCancel}
            className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {isSubmitting ? 'Cancelling...' : 'Confirm Cancellation'}
          </button>
        </div>
      </div>
    </ModalDialog>
  );
};
