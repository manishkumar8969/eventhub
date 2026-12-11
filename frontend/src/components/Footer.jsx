import { Ticket } from 'lucide-react';

export const Footer = () => {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-6 text-sm text-slate-500 sm:flex-row sm:px-6 lg:px-8">
        <div className="flex items-center gap-2 font-medium text-slate-700">
          <Ticket className="h-4 w-4 text-indigo-600" aria-hidden="true" />
          <span>EventHub</span>
          <span className="text-slate-300">|</span>
          <span className="font-normal text-slate-500">Reliable Event Ticketing Platform</span>
        </div>
        <p className="text-xs text-slate-500">
          All timestamps displayed in IST (Asia/Kolkata). Prices in INR.
        </p>
      </div>
    </footer>
  );
};
