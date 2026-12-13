import type { Coach } from '../lib/types';
import { CheckIcon, LockIcon, TrainIcon, XIcon } from './icons';

export type SeatFilter = 'ALL' | 'WINDOW' | 'AISLE';

function Door({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-2" aria-hidden>
      <span className="h-7 w-9 rounded-t-lg border-2 border-b-0 border-navy/25 bg-gradient-to-b from-sky2 to-white shadow-inner" />
      <span className="text-[10px] font-extrabold tracking-[.18em] text-muted">{label}</span>
      <span className="h-7 w-9 rounded-t-lg border-2 border-b-0 border-navy/25 bg-gradient-to-b from-sky2 to-white shadow-inner" />
    </div>
  );
}

/** Coach-interior seat map: window bands, doors, aisle carpet, cushion seats. */
export default function SeatGrid({ coach, selected, onToggle, filter = 'ALL', perspective = false }: {
  coach: Coach;
  selected: string[];
  onToggle: (seatId: string) => void;
  filter?: SeatFilter;
  perspective?: boolean;
}) {
  const rows = [...new Set(coach.seats.map((s) => s.rowNumber))].sort((a, b) => a - b);
  const free = coach.seats.filter((s) => s.status === 'AVAILABLE').length;
  const pct = Math.round((free / coach.seats.length) * 100);

  return (
    <section
      aria-label={`Coach ${coach.code} seat map`}
      className={`relative mx-auto w-full max-w-[580px] overflow-hidden rounded-[2rem] border-4 border-navy bg-gradient-to-b from-surface2 via-white to-sky2/60 shadow-card ${perspective ? 'coach-perspective' : ''}`}
    >
      <div className="bg-gradient-to-r from-navy via-railblue to-navy px-4 pb-3 pt-4 text-white sm:px-6">
        <div className="flex items-center justify-between gap-2 text-[10px] font-extrabold tracking-[.18em] text-blue-200">
          <span>DOOR</span>
          <span className="inline-flex items-center gap-1.5 text-white">
            <TrainIcon className="h-4 w-4" /> ENGINE THIS WAY
          </span>
          <span>DOOR</span>
        </div>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-2">
          <p className="text-lg font-extrabold tracking-wide">
            COACH {coach.code} <span className="font-bold text-blue-200">· {coach.classType}</span>
          </p>
          <p className="mono text-xs font-bold text-blue-100">{free}/{coach.seats.length} free</p>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/20" aria-hidden>
          <div className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-signal transition-all duration-700" style={{ width: `${pct}%` }} />
        </div>
      </div>

      <div className="px-3 py-4 sm:px-5">
        <div className="mb-3 flex items-center justify-between">
          <Door label="ENTRY" />
          <span className="hidden text-[10px] font-extrabold tracking-[.18em] text-muted sm:block">FRONT OF COACH</span>
          <Door label="ENTRY" />
        </div>

        <div className="mb-1.5 flex items-center gap-1.5 px-0.5 text-[10px] font-extrabold tracking-[.14em] text-muted sm:gap-2" aria-hidden>
          <span className="w-5 shrink-0" /><span className="w-2 shrink-0" />
          <span className="flex-1 text-center">WINDOW</span>
          <span className="flex-1 text-center">AISLE</span>
          <span className="w-9 shrink-0 sm:w-11" />
          <span className="flex-1 text-center">AISLE</span>
          <span className="flex-1 text-center">WINDOW</span>
          <span className="w-2 shrink-0" /><span className="w-5 shrink-0" />
        </div>

        <div className="relative space-y-1.5 sm:space-y-2">
          <div aria-hidden className="pointer-events-none absolute inset-y-0 left-1/2 w-9 -translate-x-1/2 rounded-full bg-navy/[.06] sm:w-11"
            style={{ backgroundImage: 'repeating-linear-gradient(180deg, rgba(13,44,75,.14) 0 2px, transparent 2px 14px)' }} />
          {rows.map((row) => (
            <div key={row} className="relative flex items-center gap-1.5 sm:gap-2">
              <span className="mono w-5 shrink-0 text-right text-[11px] font-bold text-muted" aria-hidden>{row}</span>
              {coach.seats.filter((s) => s.rowNumber === row)
                .sort((a, b) => a.colPosition - b.colPosition)
                .map((seat) => {
                  const isSel = selected.includes(seat.id);
                  const dim = filter !== 'ALL' && seat.type !== filter && !isSel;
                  return (
                    <span key={seat.id} className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-2">
                      {seat.colPosition === 1 && (
                        <span title="Window" aria-hidden className="h-11 w-2 shrink-0 rounded-full bg-gradient-to-b from-sky-200 via-sky-300 to-sky-200 ring-1 ring-sky-400/40" />
                      )}
                      {seat.colPosition === 3 && (
                        <span aria-hidden className="w-9 shrink-0 text-center text-[9px] font-extrabold tracking-[.2em] text-navy/35 [writing-mode:vertical-rl] sm:w-11">AISLE</span>
                      )}
                      <button
                        type="button"
                        disabled={seat.status !== 'AVAILABLE' && !isSel}
                        onClick={() => onToggle(seat.id)}
                        aria-pressed={isSel}
                        aria-label={`Seat ${seat.seatNumber}, ${seat.type.toLowerCase()}, ${isSel ? 'selected' : seat.status.toLowerCase()}`}
                        title={`${seat.seatNumber} · ${seat.type} · ${isSel ? 'SELECTED' : seat.status}`}
                        className={`seat relative min-w-0 flex-1 flex-col gap-0 leading-none focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-signal/40 ${
                          isSel ? 'seat-selected animate-pop shadow-lg shadow-signal/30'
                          : seat.status === 'AVAILABLE' ? 'seat-available hover:-translate-y-0.5 hover:shadow-md active:translate-y-0'
                          : seat.status === 'LOCKED' ? 'seat-locked'
                          : 'seat-booked'} ${dim ? 'seat-dim' : ''}`}
                      >
                        <span className="text-[13px] font-extrabold tracking-wide">{seat.seatNumber}</span>
                        <span className={`mt-1 text-[8.5px] font-extrabold tracking-[.14em] ${isSel ? 'text-white/85' : 'opacity-60'}`}>
                          {seat.type === 'WINDOW' ? 'WINDOW' : 'AISLE'}
                        </span>
                        {isSel && (
                          <span className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-emerald-600 text-white ring-2 ring-white">
                            <CheckIcon className="h-3 w-3" />
                          </span>
                        )}
                        {!isSel && seat.status === 'LOCKED' && (
                          <span className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-amber-500 text-white ring-2 ring-white">
                            <LockIcon className="h-3 w-3" />
                          </span>
                        )}
                        {!isSel && seat.status === 'BOOKED' && (
                          <span className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-slate-400 text-white ring-2 ring-white">
                            <XIcon className="h-3 w-3" />
                          </span>
                        )}
                      </button>
                      {seat.colPosition === 4 && (
                        <span title="Window" aria-hidden className="h-11 w-2 shrink-0 rounded-full bg-gradient-to-b from-sky-200 via-sky-300 to-sky-200 ring-1 ring-sky-400/40" />
                      )}
                    </span>
                  );
                })}
              <span className="mono w-5 shrink-0 text-[11px] font-bold text-muted" aria-hidden>{row}</span>
            </div>
          ))}
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-dashed border-line2 pt-3">
          <Door label="EXIT" />
          <span className="hidden text-[10px] font-extrabold tracking-[.18em] text-muted sm:block">REAR OF COACH</span>
          <Door label="EXIT" />
        </div>

        <div className="mt-4 flex flex-wrap justify-center gap-x-4 gap-y-2 rounded-2xl bg-surface2 px-3 py-3 text-[13px] font-bold text-ink">
          <span className="inline-flex items-center gap-1.5"><i className="h-4 w-4 rounded border-2 border-railblue bg-sky2" />Available</span>
          <span className="inline-flex items-center gap-1.5"><i className="flex h-4 w-4 items-center justify-center rounded bg-signal text-white"><CheckIcon className="h-3 w-3" /></i>Selected</span>
          <span className="inline-flex items-center gap-1.5"><i className="flex h-4 w-4 items-center justify-center rounded border-2 border-amber-400 bg-amber-100 text-amber-700"><LockIcon className="h-3 w-3" /></i>Locked</span>
          <span className="inline-flex items-center gap-1.5"><i className="flex h-4 w-4 items-center justify-center rounded bg-[#d9e1e8] text-slate-500"><XIcon className="h-3 w-3" /></i>Booked</span>
        </div>
      </div>
    </section>
  );
}
