import { Link } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';

export const ForbiddenPage = () => {
  return (
    <div className="mx-auto flex max-w-lg flex-col items-center px-4 py-20 text-center">
      <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-red-600">
        <ShieldAlert className="h-7 w-7" aria-hidden="true" />
      </div>
      <p className="text-xs font-semibold uppercase tracking-widest text-red-600">Error 403</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">Access Denied</h1>
      <p className="mt-3 text-sm leading-relaxed text-slate-600">
        You do not have administrator permissions to view this page.
      </p>
      <div className="mt-7 flex gap-3">
        <Link
          to="/events"
          className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
        >
          Browse Events
        </Link>
        <Link
          to="/"
          className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          Go Home
        </Link>
      </div>
    </div>
  );
};
