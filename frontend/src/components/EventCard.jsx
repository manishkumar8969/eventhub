import { Calendar, MapPin, Tag, Ticket, Users } from 'lucide-react';
import { formatEventDateIST, formatPaiseToINR } from '../utils/formatters';

const CATEGORY_STYLES = {
  concert: 'bg-purple-50 text-purple-700 border-purple-200',
  conference: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  sports: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  theatre: 'bg-amber-50 text-amber-700 border-amber-200',
  workshop: 'bg-sky-50 text-sky-700 border-sky-200',
  other: 'bg-slate-100 text-slate-700 border-slate-200',
};

export const EventCard = ({ event, onBookClick }) => {
  const isStarted = new Date(event.dateTime).getTime() <= Date.now();
  const isSoldOut = event.seatsAvailable <= 0;
  const isBookable = !isStarted && !isSoldOut;

  const badgeStyle = CATEGORY_STYLES[event.category] || CATEGORY_STYLES.other;

  return (
    <article className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-indigo-200 hover:shadow-md">
      <div>
        <div className="mb-4 flex items-center justify-between gap-2">
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${badgeStyle}`}
          >
            <Tag className="h-3 w-3" aria-hidden="true" />
            {event.category}
          </span>
          <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-600">
            {event.eventCode}
          </span>
        </div>

        <h3 className="text-lg font-bold text-slate-900">{event.name}</h3>

        <dl className="mt-4 space-y-2.5 text-sm text-slate-600">
          <div className="flex items-start gap-2">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
            <dd>{event.venue}</dd>
          </div>
          <div className="flex items-start gap-2">
            <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
            <dd>{formatEventDateIST(event.dateTime)}</dd>
          </div>
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
            <dd>
              {isSoldOut ? (
                <span className="font-semibold text-red-600">Sold out</span>
              ) : (
                <span
                  className={
                    event.seatsAvailable <= 10
                      ? 'font-semibold text-amber-700'
                      : 'font-medium text-slate-700'
                  }
                >
                  {event.seatsAvailable} seats available
                </span>
              )}
            </dd>
          </div>
        </dl>
      </div>

      <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Ticket Price</p>
          <p className="text-lg font-bold text-slate-900">{formatPaiseToINR(event.ticketPrice)}</p>
        </div>

        <button
          type="button"
          disabled={!isBookable}
          onClick={() => onBookClick(event)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
        >
          <Ticket className="h-4 w-4" aria-hidden="true" />
          {isStarted ? 'Event Started' : isSoldOut ? 'Sold Out' : 'Book Tickets'}
        </button>
      </div>
    </article>
  );
};
