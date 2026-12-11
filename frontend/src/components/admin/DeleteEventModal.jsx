import { useEffect, useState } from 'react';
import { AlertTriangle, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { ModalDialog } from '../ModalDialog';
import { deleteEvent } from '../../services/eventService';
import { parseApiError } from '../../utils/formatters';

export const DeleteEventModal = ({ event, isOpen, onClose, onDeleted }) => {
  const [errorMessage, setErrorMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setErrorMessage('');
      setIsSubmitting(false);
    }
  }, [isOpen, event?._id]);

  if (!event) return null;

  const handleConfirmDelete = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    setErrorMessage('');

    try {
      await deleteEvent(event._id);
      toast.success(`Deleted ${event.name}.`);
      onDeleted();
      onClose();
    } catch (err) {
      setErrorMessage(parseApiError(err, 'Unable to delete event.').message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <ModalDialog isOpen={isOpen} isBusy={isSubmitting} onClose={onClose} title="Delete Event">
      <div className="space-y-4">
        <p className="text-sm text-slate-600">
          Are you sure you want to delete{' '}
          <span className="font-semibold text-slate-900">{event.name}</span> ({event.eventCode})?
          Events with active confirmed bookings cannot be deleted.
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
            type="button"
            disabled={isSubmitting}
            onClick={handleConfirmDelete}
            className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-red-700 disabled:opacity-50"
          >
            {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            Confirm Delete
          </button>
        </div>
      </div>
    </ModalDialog>
  );
};
