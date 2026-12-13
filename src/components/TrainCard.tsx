import type { Coach, Train } from '../lib/types';
import { ArrowRightIcon, CheckIcon, ClockIcon, SeatIcon } from './icons';

// Standalone train summary card (SearchPage renders its richer inline card;
// this stays design-system-consistent for reuse elsewhere).
export default function TrainCard({ train, onSelectCoach }: {
  train: Train;
  onSelectCoach: (train: Train, coach: Coach) => void;
}) {
  const delayed = train.status === 'DELAYED';
  return (
    <article className={`card hover-lift relative overflow-hidden p-0 ${delayed ? 'border-l-[6px] border-l-red-500' : 'border-l-[6px] border-l-navy'}`}>
      <div className="flex flex-wrap items-start justify-between gap-3 px-5 pt-5 sm:px-6">
        <div>
          <h3 className="flex flex-wrap items-center gap-2 text-xl font-black tracking-tight text-navy">
            {train.name}
            <span className="mono rounded-md bg-sky2 px-1.5 py-0.5 text-[12.5px] font-semibold text-railblue2">{train.number}</span>
          </h3>
          <p className="mt-1 flex items-center gap-1.5 font-semibold text-muted">
            {train.origin}
            <ArrowRightIcon className="h-4 w-4 text-signal" strokeWidth={2.4} />
            {train.destination}
            <span className="mono text-sm">· {train.duration}</span>
          </p>
        </div>
        <div className="text-right">
          <p className="mono text-[24px] font-bold leading-none tracking-tight text-ink">
            {train.departureTime} <span className="text-faint">→</span> {train.arrivalTime}
          </p>
          {delayed
            ? (
              <span className="badge mt-2 bg-red-100 text-red-700 ring-1 ring-inset ring-red-200">
                <ClockIcon className="h-3 w-3" strokeWidth={2.6} /> Delayed {train.delayMinutes} min
              </span>
            )
            : (
              <span className="badge mt-2 bg-emerald-100 text-emerald-700 ring-1 ring-inset ring-emerald-200">
                <CheckIcon className="h-3 w-3" strokeWidth={3} /> On time
              </span>
            )}
        </div>
      </div>
      <div className="grid gap-3 px-5 pb-5 pt-4 sm:grid-cols-3 sm:px-6 sm:pb-6">
        {train.coaches.map((coach) => {
          const available = coach.seats.filter((s) => s.status === 'AVAILABLE').length;
          const pct = Math.round((available / coach.seats.length) * 100);
          const stripe = coach.code === 'KA'
            ? 'before:bg-gradient-rail'
            : coach.code === 'KHA'
              ? 'before:bg-gradient-to-r from-emerald-500 to-emerald-700'
              : 'before:bg-gradient-signal';
          return (
            <button
              key={coach.id}
              onClick={() => onSelectCoach(train, coach)}
              className={`group relative overflow-hidden rounded-2xl border-[1.5px] border-line bg-gradient-to-b from-white to-surface2/70 p-4 pt-5 text-left shadow-cardsm transition-all duration-300 ease-spring before:absolute before:inset-x-0 before:top-0 before:h-[5px] hover:-translate-y-1 hover:border-signal/60 hover:shadow-lift active:scale-[.985] ${stripe}`}
            >
              <p className="flex items-center justify-between gap-2 font-extrabold tracking-tight text-navy">
                Coach {coach.code} · {coach.classType}
                <SeatIcon className="h-[18px] w-[18px] flex-none text-faint transition-colors group-hover:text-signal" />
              </p>
              <p className="mono mt-1.5 text-[26px] font-bold leading-none text-signal">
                ৳{coach.fare.toLocaleString()}
              </p>
              <p className={`mt-2 text-sm font-semibold ${available <= 6 ? 'text-red-600' : 'text-muted'}`}>
                {available} of {coach.seats.length} seats available
              </p>
              <div
                className="mt-2.5 h-2 overflow-hidden rounded-full bg-slate-200/90 shadow-inner"
                role="img"
                aria-label={`${pct}% of seats available in coach ${coach.code}`}
              >
                <div
                  className={`h-full rounded-full transition-[width] duration-700 ease-spring ${
                    available <= 6
                      ? 'bg-gradient-to-r from-red-500 to-signal3'
                      : 'bg-gradient-to-r from-emerald-600 to-emerald-400'
                  }`}
                  style={{ width: `${pct}%` }}
                />
              </div>
              <p className="mt-3 inline-flex items-center gap-1.5 text-sm font-extrabold text-railblue transition-colors group-hover:text-signal">
                View seat map
                <ArrowRightIcon className="h-4 w-4 transition-transform duration-300 ease-spring group-hover:translate-x-1" strokeWidth={2.4} />
              </p>
            </button>
          );
        })}
      </div>
    </article>
  );
}
