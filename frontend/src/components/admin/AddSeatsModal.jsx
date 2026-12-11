import { useEffect, useState } from 'react';
import { AlertTriangle, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { ModalDialog } from '../ModalDialog';
import { addSeatsToEvent } from '../../services/eventService';
import { parseApiError } from '../../utils/formatters';

export const AddSeatsModal = ({ event, isOpen, onClose, onAdded }) => {
  const [seatsInput, setSeatsInput] = useState('10');
  const [errorMessage, setErrorMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setSeatsInput('10');
      setErrorMessage('');
      setIsSubmitting(false);
    }
  }, [isOpen, event?._id]);

  if (!event) return null;

  const parsedSeats = Number(seatsInput);
  const isValid = Number.isInteger(parsedSeats) && parsedSeats >= 1;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isValid || isSubmitting) return;

    setIsSubmitting(true);
    setErrorMessage('');

    try {
      await addSeatsToEvent(event._id, parsedSeats);
      toast.success(`Added ${parsedSeats} seats to ${event.name}.`);
      onAdded();
      onClose();
    } catch (err) {
      setErrorMessage(parseApiError(err, 'Unable to add seats.').message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <ModalDialog
      isOpen={isOpen}
      isBusy={isSubmitting}
      onClose={onClose}
      title={`Add Seats — ${event.name}`}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <p className="text-sm text-slate-600">
          Current seats available:{' '}
          <span className="font-semibold text-slate-900">{event.seatsAvailable}</span>
        </p>

        {errorMessage && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        )}

        <div>
          <label htmlFor="admin-add-seats" className="block text-sm font-medium text-slate-700">
            Seats to Add
          </label>
          <input
            id="admin-add-seats"
            type="number"
            min={1}
            step={1}
            required
            value={seatsInput}
            onChange={(e) => setSeatsInput(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
          {!isValid && (
            <p className="mt-1 text-xs text-red-600">Please enter a whole number of at least 1.</p>
          )}
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!isValid || isSubmitting}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50"
          >
            {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            Confirm Add Seats
          </button>
        </div>
      </form>
    </ModalDialog>
  );
};
