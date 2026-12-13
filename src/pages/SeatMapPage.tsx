import { useMemo, useState } from 'react';
import SeatGrid, { type SeatFilter } from '../components/SeatGrid';
import { getTrain, secondPassengerConflictTest } from '../lib/api';
import type { Coach, Train } from '../lib/types';
import {
  ArrowRightIcon, CheckIcon, ClockIcon, FlaskIcon, LockIcon,
  MapPinIcon, RefreshIcon, SeatIcon, ShieldIcon, SparkIcon, TrainIcon, XIcon,
} from '../components/icons';

export default function SeatMapPage({ train, coach, setCoach, date, onLock, onBack }: {
  train: Train;
  coach: Coach;
  setCoach: (c: Coach) => void;
  date: string;
  onLock: (seatIds: string[]) => void;
  onBack: () => void;
}) {
  const [selected, setSelected] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<SeatFilter>('ALL');
  const [perspective, setPerspective] = useState(false);
  const [conflictMsg, setConflictMsg] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [locking, setLocking] = useState(false);
  const [, setRefreshTick] = useState(0);

  const picked = useMemo(
    () => coach.seats.filter((s) => selected.includes(s.id))
      .sort((a, b) => a.seatNumber.localeCompare(b.seatNumber, undefined, { numeric: true })),
    [coach, selected],
  );
  const availableCount = coach.seats.filter((s) => s.status === 'AVAILABLE').length;
  const windowFree = coach.seats.filter((s) => s.status === 'AVAILABLE' && s.type === 'WINDOW').length;
  const total = coach.fare * picked.length;

  const toggle = (id: string) => {
    setError('');
    setConflictMsg('');
    setSelected((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 4) { setError('Maximum 4 seats per booking.'); return prev; }
      return [...prev, id];
    });
  };

  const quickPick = (mode: 'pair' | 'windows') => {
    setError('');
    setConflictMsg('');
    const avail = coach.seats.filter((s) => s.status === 'AVAILABLE');
    if (mode === 'windows') {
      const wins = avail.filter((s) => s.type === 'WINDOW').slice(0, 2);
      if (wins.length < 2) { setError('Not enough window seats available.'); return; }
      setSelected(wins.map((s) => s.id));
      return;
    }
    for (const seat of avail) {
      const partner = avail.find(
        (s) => s.rowNumber === seat.rowNumber &&
          Math.abs(s.colPosition - seat.colPosition) === 1 &&
          Math.floor((s.colPosition - 1) / 2) === Math.floor((seat.colPosition - 1) / 2),
      );
      if (partner) { setSelected([seat.id, partner.id]); return; }
    }
    setError('No adjacent pair available in this coach.');
  };

  const refresh = () => {
    setRefreshing(true);
    window.setTimeout(() => {
      const fresh = getTrain(train.id);
      const freshCoach = fresh.coaches.find((c) => c.id === coach.id);
      if (freshCoach) setCoach(freshCoach);
      setSelected((prev) => prev.filter((id) =>
        freshCoach?.seats.find((s) => s.id === id)?.status === 'AVAILABLE'));
      setRefreshTick((t) => t + 1);
      setRefreshing(false);
    }, 450);
  };

  const runConflictTest = () => {
    try {
      if (!selected.length) { setConflictMsg('Select seats first, then run the conflict test.'); return; }
      setConflictMsg(secondPassengerConflictTest(coach, selected));
    } catch (e) {
      setConflictMsg((e as Error).message);
    }
  };

  const lock = () => {
    if (!picked.length || locking) return;
    setLocking(true);
    setError('');
    window.setTimeout(() => {
      try { onLock(selected); }
      catch (e) { setError((e as Error).message); setLocking(false); }
    }, 420);
  };

  return (
    <div className="stagger space-y-5 pb-28 lg:pb-0">
      <button className="back" onClick={onBack}>
        <ArrowRightIcon className="h-4 w-4 rotate-180" /> Back to trains
      </button>

      {/* Journey banner */}
      <section className="animate-rise relative overflow-hidden rounded-3xl bg-gradient-to-br from-navy2 via-navy to-railblue p-5 text-white shadow-card sm:p-7">
        <div aria-hidden className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full bg-signal/25 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute -bottom-32 left-1/3 h-56 w-56 rounded-full bg-sky-400/20 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-10 opacity-[.14]"
          style={{ backgroundImage: 'repeating-linear-gradient(90deg, #fff 0 2px, transparent 2px 26px)' }} />

        <div className="relative flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-extrabold uppercase tracking-[.12em] text-blue-100 ring-1 ring-white/20">
            <TrainIcon className="h-4 w-4" /> {train.name} · {train.number}
          </span>
          <span className="mono rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-blue-100 ring-1 ring-white/20">{date}</span>
          {train.status === 'DELAYED'
            ? <span className="inline-flex items-center gap-1.5 rounded-full bg-red-600 px-3 py-1 text-xs font-extrabold"><ClockIcon className="h-3.5 w-3.5" /> Delayed {train.delayMinutes} min</span>
            : <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3 py-1 text-xs font-extrabold"><span className="blink h-1.5 w-1.5 rounded-full bg-white" /> On time</span>}
        </div>

        {/* Route visual */}
        <div className="relative mt-6 grid grid-cols-[minmax(0,auto)_1fr_minmax(0,auto)] items-center gap-3 sm:gap-6">
          <div className="min-w-0">
            <p className="truncate text-[clamp(24px,5vw,42px)] font-extrabold leading-none tracking-tight">{train.origin}</p>
            <p className="mono mt-2 text-sm font-bold text-blue-200">{train.departureTime} · departs</p>
          </div>
          <div className="relative px-1" aria-hidden>
            <div className="border-t-2 border-dashed border-white/40" />
            <span className="absolute left-0 top-1/2 h-2.5 w-2.5 -translate-y-1/2 rounded-full bg-white ring-4 ring-white/20" />
            <span className="absolute right-0 top-1/2 h-2.5 w-2.5 -translate-y-1/2 rounded-full bg-signal ring-4 ring-signal/30" />
            <span className="absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center gap-1.5 whitespace-nowrap rounded-full bg-navy2/80 px-3 py-1.5 text-xs font-extrabold text-white ring-1 ring-white/25 backdrop-blur">
              <TrainIcon className="h-4 w-4 text-signal" /> {train.duration}
            </span>
          </div>
          <div className="min-w-0 text-right">
            <p className="truncate text-[clamp(24px,5vw,42px)] font-extrabold leading-none tracking-tight">{train.destination}</p>
            <p className="mono mt-2 text-sm font-bold text-blue-200">{train.arrivalTime} · arrives</p>
          </div>
        </div>

        {/* Clickable train rake */}
        <p className="relative mt-7 text-[11px] font-extrabold uppercase tracking-[.16em] text-blue-200">
          Choose your coach — tap a carriage
        </p>
        <div className="relative mt-2 flex items-stretch gap-1.5 overflow-x-auto pb-2 pt-1" aria-label="Train coaches">
          <div className="flex shrink-0 flex-col items-center justify-center gap-1 rounded-l-[2rem] rounded-r-xl bg-gradient-to-b from-emerald-600 to-emerald-800 px-4 py-3 font-extrabold shadow-lg">
            <TrainIcon className="h-6 w-6" />
            <span className="text-[10px] tracking-[.16em]">ENGINE</span>
          </div>
          {train.coaches.map((c) => {
            const avail = c.seats.filter((s) => s.status === 'AVAILABLE').length;
            const isActive = c.id === coach.id;
            const pct = Math.round((avail / c.seats.length) * 100);
            return (
              <button key={c.id} type="button" aria-pressed={isActive}
                onClick={() => { setCoach(c); setSelected([]); setError(''); setConflictMsg(''); }}
                className={`hover-lift group relative min-w-[168px] shrink-0 overflow-hidden rounded-xl px-4 py-3 text-left ring-1 transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/50 ${
                  isActive
                    ? 'bg-gradient-to-br from-signal to-signal2 text-white shadow-xl shadow-signal/30 ring-white/40'
                    : 'bg-white/10 text-white ring-white/15 hover:bg-white/20'}`}>
                <span className="flex items-center justify-between gap-2">
                  <span className="text-base font-extrabold">{c.code} · {c.classType}</span>
                  {isActive && <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white text-signal"><CheckIcon className="h-3.5 w-3.5" /></span>}
                </span>
                <span className="mt-0.5 block text-xs font-bold opacity-90">
                  ৳{c.fare.toLocaleString()} / seat · {avail} of {c.seats.length} free
                </span>
                <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-black/25" aria-hidden>
                  <span className={`block h-full rounded-full transition-all duration-700 ${isActive ? 'bg-white' : 'bg-emerald-400'}`} style={{ width: `${pct}%` }} />
                </span>
                <span aria-hidden className="mt-2 flex gap-1">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <span key={i} className={`h-2.5 flex-1 rounded-sm ${isActive ? 'bg-white/35' : 'bg-sky-300/50'}`} />
                  ))}
                </span>
              </button>
            );
          })}
          <div aria-hidden className="flex shrink-0 items-center rounded-l-xl rounded-r-[2rem] bg-white/10 px-3 text-[10px] font-extrabold tracking-[.16em] text-blue-200 ring-1 ring-white/15 [writing-mode:vertical-rl]">
            REAR
          </div>
        </div>
      </section>

      {/* Controls */}
      <section className="card animate-rise flex flex-wrap items-center gap-x-3 gap-y-3">
        <span className="tb-label inline-flex items-center gap-1"><SeatIcon className="h-4 w-4" /> Show</span>
        <div className="flex gap-1.5" role="group" aria-label="Seat type filter">
          {(['ALL', 'WINDOW', 'AISLE'] as SeatFilter[]).map((f) => (
            <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)}
              className={`quick-btn min-h-[44px] ${filter === f ? 'on' : ''}`}>
              {f === 'ALL' ? 'All seats' : f === 'WINDOW' ? 'Window' : 'Aisle'}
            </button>
          ))}
        </div>
        <span className="tb-label inline-flex items-center gap-1"><SparkIcon className="h-4 w-4" /> Quick pick</span>
        <button type="button" className="quick-btn min-h-[44px]" onClick={() => quickPick('pair')}>
          <SeatIcon className="h-4 w-4" /> Best pair for 2
        </button>
        <button type="button" className="quick-btn min-h-[44px]" onClick={() => quickPick('windows')}>
          <MapPinIcon className="h-4 w-4" /> 2 windows
        </button>
        <button type="button" className="quick-btn min-h-[44px]" onClick={refresh} disabled={refreshing}>
          <RefreshIcon className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
          {refreshing ? 'Refreshing…' : 'Refresh'}
        </button>
        <label className="ml-auto flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full border-[1.5px] border-line2 bg-white px-3.5 text-sm font-extrabold transition hover:border-railblue">
          <input type="checkbox" checked={perspective} onChange={(e) => setPerspective(e.target.checked)}
            className="h-5 w-5 accent-[#d9511a]" />
          3D view
        </label>
        <p className="flex w-full flex-wrap items-center gap-2 text-sm font-semibold text-muted">
          <span className="chip pointer-events-none">Coach {coach.code} · {coach.classType}</span>
          <span className="chip pointer-events-none">{availableCount} free</span>
          <span className="chip pointer-events-none">{windowFree} windows free</span>
          <span>Tap a blue seat to pick it — up to 4 per booking.</span>
        </p>
      </section>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_370px]">
        <div key={coach.id} className="animate-rise">
          <SeatGrid coach={coach} selected={selected} onToggle={toggle} filter={filter} perspective={perspective} />
        </div>

        {/* Summary rail */}
        <aside className="card animate-rise lg:sticky lg:top-20">
          <div className="flex items-center justify-between gap-2">
            <h3 className="inline-flex items-center gap-2 text-lg font-extrabold text-navy">
              <TicketSummaryIcon /> Your seats
            </h3>
            {picked.length > 0 && (
              <button type="button" className="text-sm font-extrabold text-muted transition hover:text-signal"
                onClick={() => { setSelected([]); setConflictMsg(''); }}>
                Clear all
              </button>
            )}
          </div>

          {picked.length === 0 ? (
            <div className="mt-4 rounded-2xl border-2 border-dashed border-line2 bg-surface2 px-4 py-7 text-center">
              <SeatIcon className="mx-auto h-9 w-9 text-railblue" />
              <p className="mt-2 font-extrabold text-navy">No seats picked yet</p>
              <p className="hint mt-1">Pick up to 4 blue seats in coach {coach.code}, or use a quick pick above.</p>
              <div className="mt-4 flex justify-center gap-1.5" aria-hidden>
                {[0, 1, 2, 3].map((i) => (
                  <span key={i} className="flex h-9 w-9 items-center justify-center rounded-t-xl rounded-b-md border-2 border-dashed border-line2 text-xs font-extrabold text-muted">{i + 1}</span>
                ))}
              </div>
            </div>
          ) : (
            <>
              <div className="mt-3 space-y-2">
                {picked.map((s) => (
                  <div key={s.id} className="animate-pop flex items-center gap-3 rounded-2xl bg-gradient-to-r from-signalsoft to-white px-3.5 py-3 ring-1 ring-signal/25">
                    <span className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-t-xl rounded-b-md bg-signal font-extrabold leading-none text-white shadow-md shadow-signal/30">
                      <span className="text-sm">{s.seatNumber}</span>
                      <span className="mt-0.5 text-[8px] tracking-[.14em] text-white/85">{s.type}</span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-extrabold text-ink">
                        {s.type === 'WINDOW' ? 'Window seat' : 'Aisle seat'} · Coach {coach.code}
                      </span>
                      <span className="block text-sm font-semibold text-muted">{coach.classType} · Row {s.rowNumber}</span>
                    </span>
                    <span className="font-extrabold text-navy">৳{coach.fare.toLocaleString()}</span>
                    <button type="button" onClick={() => toggle(s.id)} aria-label={`Remove seat ${s.seatNumber}`}
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted transition hover:bg-red-50 hover:text-red-600">
                      <XIcon className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>

              <dl className="mt-4 space-y-1.5 border-t border-dashed border-line2 pt-3 text-sm font-semibold">
                <div className="flex justify-between"><dt className="text-muted">Base fare × {picked.length}</dt><dd>৳{total.toLocaleString()}</dd></div>
                <div className="flex justify-between"><dt className="text-muted">Service charge</dt><dd className="font-extrabold text-emerald-700">৳0</dd></div>
                <div className="flex items-baseline justify-between pt-1 text-lg font-extrabold text-navy">
                  <dt>Total</dt><dd className="text-2xl">৳{total.toLocaleString()}</dd>
                </div>
              </dl>
              <p className="mt-2 flex items-start gap-1.5 text-[13px] font-semibold text-muted">
                <ShieldIcon className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                Locking holds these seats for your session for 5:00 — nobody else can take them.
              </p>
            </>
          )}

          <div className="mt-5 rounded-2xl border-2 border-dashed border-amber-300 bg-amber-50/70 p-4">
            <h4 className="flex items-center gap-2 font-extrabold text-amber-900">
              <FlaskIcon className="h-5 w-5 text-amber-600" /> Judge demo — 409 guard
            </h4>
            <p className="mt-1 text-sm font-semibold text-amber-800">
              Simulate a second passenger grabbing the same seats. The API must refuse with
              {' '}<span className="mono font-bold">409 SEAT_CONFLICT</span> once locked.
            </p>
            <button type="button" className="btn-ghost mt-3 min-h-[44px] w-full text-sm" onClick={runConflictTest}>
              <FlaskIcon className="h-4 w-4" /> Second passenger tries these seats
            </button>
            {conflictMsg && (
              <p role="status" className="animate-pop mono mt-3 break-words rounded-xl bg-white p-3 text-[13px] font-bold text-amber-900 ring-1 ring-amber-300">
                {conflictMsg}
              </p>
            )}
          </div>
        </aside>
      </div>

      {error && (
        <p role="alert" className="animate-pop flex items-center gap-2 rounded-2xl bg-red-50 p-4 font-bold text-red-700 ring-1 ring-red-200">
          <XIcon className="h-5 w-5 shrink-0" /> {error}
        </p>
      )}

      {/* Sticky glass lock dock */}
      <div className="fixed inset-x-3 bottom-3 z-20 flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-navy/90 px-4 py-3 text-white shadow-2xl ring-1 ring-white/20 backdrop-blur-xl sm:px-5 lg:sticky lg:inset-x-auto lg:bottom-4"
        style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}>
        <div className="min-w-0">
          <p className="truncate font-extrabold">
            {picked.length
              ? `${picked.map((s) => s.seatNumber).join(' · ')} — Coach ${coach.code}`
              : `Coach ${coach.code} · ${coach.classType}`}
          </p>
          <p className="text-sm font-semibold text-blue-200">
            {picked.length
              ? `${picked.length} seat${picked.length > 1 ? 's' : ''} · total ৳${total.toLocaleString()} · held 5:00 after locking`
              : `${availableCount} seats free · ৳${coach.fare.toLocaleString()} per seat`}
          </p>
        </div>
        <button type="button" className="btn-primary min-h-[52px] shrink-0 px-6 text-base shadow-lg shadow-signal/40"
          disabled={!picked.length || locking} onClick={lock}>
          {locking
            ? <><span className="h-5 w-5 animate-spin rounded-full border-[3px] border-white/40 border-t-white" /> Locking…</>
            : <><LockIcon className="h-5 w-5" /> {picked.length ? `Lock seats · ৳${total.toLocaleString()}` : 'Pick seats first'}</>}
        </button>
      </div>
    </div>
  );
}

function TicketSummaryIcon() {
  return <SeatIcon className="h-6 w-6 text-signal" />;
}
