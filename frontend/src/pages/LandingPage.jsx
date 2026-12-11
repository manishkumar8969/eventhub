import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CalendarCheck2,
  Lock,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';

const FEATURES = [
  {
    icon: Lock,
    title: 'Atomic Seat Reservation',
    description:
      'Transactional MongoDB inventory locking ensures seats are never double-booked even under heavy concurrent traffic.',
  },
  {
    icon: Search,
    title: 'Instant Multi-Filter Discovery',
    description:
      'Filter upcoming concerts, conferences, sports, and theatre events by venue, category, date window, and INR price range.',
  },
  {
    icon: RefreshCw,
    title: 'Hassle-Free Cancellations',
    description:
      'Cancel eligible confirmed bookings before event start time with guaranteed single-execution seat restoration.',
  },
  {
    icon: ShieldCheck,
    title: 'Role-Based Admin Controls',
    description:
      'Dedicated administrative workspace for event scheduling, live seat additions, and protected inventory management.',
  },
];

export const LandingPage = () => {
  const { isAuthenticated } = useAuth();

  return (
    <div>
      <section className="relative overflow-hidden bg-slate-900 py-20 text-white sm:py-28">
        <div
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,_rgba(79,70,229,0.32),_transparent_55%)]"
          aria-hidden="true"
        />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-indigo-400/30 bg-indigo-500/10 px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wider text-indigo-300">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Transaction-Safe Ticketing
            </div>
            <h1 className="text-4xl font-extrabold tracking-tight text-white sm:text-5xl lg:text-6xl">
              Discover &amp; Book Live Events with Confidence
            </h1>
            <p className="mt-6 text-lg leading-relaxed text-slate-300">
              EventHub gives attendees a fast, transparent booking experience with real-time seat
              availability, immutable price snapshots, and instant self-service cancellations.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-4">
              {isAuthenticated ? (
                <Link
                  to="/events"
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3.5 text-base font-semibold text-white shadow-sm transition hover:bg-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:ring-offset-2 focus:ring-offset-slate-900"
                >
                  Explore Upcoming Events
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              ) : (
                <>
                  <Link
                    to="/register"
                    className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3.5 text-base font-semibold text-white shadow-sm transition hover:bg-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:ring-offset-2 focus:ring-offset-slate-900"
                  >
                    Get Started Free
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                  <Link
                    to="/login"
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-600 bg-slate-800/80 px-6 py-3.5 text-base font-semibold text-slate-100 transition hover:bg-slate-800"
                  >
                    Sign In
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mb-12 max-w-2xl">
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Engineered for Reliability at Every Step
          </h2>
          <p className="mt-3 text-slate-600">
            Built around strict data consistency, clear pricing, and effortless management for both
            attendees and event organizers.
          </p>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <div
                key={feature.title}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-indigo-200 hover:shadow-md"
              >
                <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="text-base font-semibold text-slate-900">{feature.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{feature.description}</p>
              </div>
            );
          })}
        </div>

        <div className="mt-14 flex flex-col items-start justify-between gap-6 rounded-2xl border border-indigo-100 bg-indigo-50/70 p-8 sm:flex-row sm:items-center">
          <div className="flex items-start gap-4">
            <CalendarCheck2 className="mt-1 h-7 w-7 shrink-0 text-indigo-600" aria-hidden="true" />
            <div>
              <h3 className="text-lg font-bold text-slate-900">Ready to reserve your seats?</h3>
              <p className="mt-1 text-sm text-slate-600">
                Create an account in seconds to browse upcoming events and track all bookings in one
                place.
              </p>
            </div>
          </div>
          <Link
            to={isAuthenticated ? '/events' : '/register'}
            className="shrink-0 rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-800"
          >
            {isAuthenticated ? 'Browse Events' : 'Create Account'}
          </Link>
        </div>
      </section>
    </div>
  );
};
