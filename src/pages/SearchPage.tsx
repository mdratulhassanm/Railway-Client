import { useEffect, useMemo, useState, type ComponentType } from 'react';
import Train3D from '../components/Train3D';
import {
  ArrowRightIcon, CheckIcon, ClockIcon, LockIcon, MapPinIcon, QrIcon,
  RadarIcon, SearchIcon, SeatIcon, ShieldIcon, SparkIcon, SwapIcon,
  TrainIcon, XIcon, type IconProps,
} from '../components/icons';
import { STATIONS, TRAINS } from '../lib/data';
import { allTrains, segmentFor, searchTrains } from '../lib/api';
import type { Coach, Train } from '../lib/types';

type SortMode = 'earliest' | 'fastest' | 'lowest';
const TIME_FILTERS: [string, string][] = [
  ['any', 'Any time'], ['morning', 'Morning'], ['afternoon', 'Afternoon'], ['evening', 'Evening'],
];
const POPULAR: [string, string][] = [
  ['Dhaka', 'Chattogram'], ['Dhaka', 'Sylhet'], ['Dhaka', 'Rajshahi'],
  ['Dhaka', 'Cox’s Bazar'], ['Dhaka', 'Khulna'],
];
const ASSURANCES: [ComponentType<IconProps>, string, string, string][] = [
  [LockIcon, '5-minute seat lock', 'Your seats are held for your session only — nobody else can take them.', 'bg-gradient-signal shadow-glow'],
  [QrIcon, 'QR boarding pass', 'Instant ticket with a scannable code, ready for the gate checker.', 'bg-gradient-navy shadow-glownavy'],
  [SeatIcon, 'Visual seat map', 'See the exact coach layout — window, aisle, locked and booked seats.', 'bg-gradient-rail shadow-[0_8px_20px_-8px_rgba(20,99,166,.65)]'],
  [RadarIcon, 'Live route tracker', 'Station by station progress with delay and revised ETAs.', 'bg-gradient-to-br from-emerald-500 to-emerald-700 shadow-[0_8px_20px_-8px_rgba(4,120,87,.65)]'],
];
const taka = (n: number) => `৳${n.toLocaleString()}`;

export default function SearchPage({ date, setDate, onSelectCoach }: {
  date: string;
  setDate: (d: string) => void;
  onSelectCoach: (train: Train, coach: Coach) => void;
}) {
  const [from, setFrom] = useState('Dhaka');
  const [to, setTo] = useState('Chattogram');
  const [classType, setClassType] = useState('');
  const [timeFilter, setTimeFilter] = useState('any');
  const [maxFare, setMaxFare] = useState(0);
  const [onTimeOnly, setOnTimeOnly] = useState(false);
  const [sort, setSort] = useState<SortMode>('earliest');
  const [loading, setLoading] = useState(true);
  const [openStops, setOpenStops] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    const id = setTimeout(() => setLoading(false), 450);
    return () => clearTimeout(id);
  }, [from, to, date]);

  const raw = useMemo(() => searchTrains(from, to), [from, to]);
  const results = useMemo(() => {
    let list = raw;
    if (onTimeOnly) list = list.filter((t) => t.status === 'ON_TIME');
    if (timeFilter !== 'any') {
      list = list.filter((t) => {
        const h = Number(segmentFor(t, from, to).dep.split(':')[0]);
        return timeFilter === 'morning' ? h < 12 : timeFilter === 'afternoon' ? h >= 12 && h < 18 : h >= 18;
      });
    }
    list = list
      .map((t) => ({
        ...t,
        coaches: t.coaches.filter(
          (c) => (!classType || c.classType === classType) && (!maxFare || c.fare <= maxFare),
        ),
      }))
      .filter((t) => t.coaches.length > 0);
    return [...list].sort((a, b) =>
      sort === 'earliest' ? segmentFor(a, from, to).dep.localeCompare(segmentFor(b, from, to).dep)
      : sort === 'fastest' ? segmentFor(a, from, to).durationMin - segmentFor(b, from, to).durationMin
      : Math.min(...a.coaches.map((c) => c.fare)) - Math.min(...b.coaches.map((c) => c.fare)));
  }, [raw, from, to, classType, timeFilter, maxFare, onTimeOnly, sort]);

  const fastestId = results.length
    ? [...results].sort((a, b) => segmentFor(a, from, to).durationMin - segmentFor(b, from, to).durationMin)[0].id : null;
  const cheapestId = results.length
    ? [...results].sort((a, b) =>
        Math.min(...a.coaches.map((c) => c.fare)) - Math.min(...b.coaches.map((c) => c.fare)))[0].id : null;
  const delayedTrains = allTrains().filter((t) => t.delayMinutes > 0);
  const filtersOn = timeFilter !== 'any' || maxFare > 0 || onTimeOnly || !!classType;
  const clearFilters = () => { setTimeFilter('any'); setMaxFare(0); setOnTimeOnly(false); setClassType(''); };

  return (
    <div>
      {/* ---------- hero: copy + interactive 3D train ---------- */}
      <section className="animate-rise relative mt-5 overflow-hidden rounded-[26px] bg-gradient-hero text-white shadow-lift ring-1 ring-navy2/40">
        <div className="hero-grid pointer-events-none absolute inset-0" aria-hidden />
        <div
          className="pointer-events-none absolute -left-24 top-1/3 h-72 w-72 rounded-full bg-railsky/25 blur-3xl"
          aria-hidden
        />
        <div
          className="pointer-events-none absolute right-[38%] top-0 h-40 w-64 rounded-full bg-signal3/20 blur-3xl"
          aria-hidden
        />
        <div className="relative grid lg:grid-cols-[0.82fr_1.35fr]">
          <div className="flex flex-col justify-center px-6 pb-16 pt-10 sm:px-9 lg:pb-20">
            <p className="mono mb-4 inline-flex w-fit items-center gap-2 rounded-full border border-white/15 bg-white/[.07] px-3 py-1.5 text-[10.5px] font-semibold tracking-[.16em] text-[#a9cbe8]">
              <span className="h-1.5 w-1.5 rounded-full bg-signal3" aria-hidden />
              INTERCITY · DHAKA — CHATTOGRAM — SYLHET — RAJSHAHI
            </p>
            <h1 className="text-[clamp(32px,3.8vw,48px)] font-black leading-[1.04] tracking-tight">
              Book your train ticket,{' '}
              <em className="text-gradient-signal not-italic">seat by seat.</em>
            </h1>
            <p className="mt-4 max-w-[410px] text-base font-medium leading-relaxed text-[#c2d6e8]">
              Pick the exact coach and seat on a visual map. We hold it for five minutes
              while you check out, then your QR boarding pass is ready for the gate.
            </p>
            <div className="mt-8 grid max-w-[440px] grid-cols-3 divide-x divide-white/12 border-t border-white/15 pt-5">
              <div className="pr-4">
                <b className="mono block text-[26px] font-bold leading-none">{TRAINS.length}</b>
                <span className="mt-1.5 block text-[11.5px] font-semibold leading-tight text-[#9dbcd8]">intercity trains in the timetable</span>
              </div>
              <div className="px-4">
                <b className="mono block text-[26px] font-bold leading-none">5:00</b>
                <span className="mt-1.5 block text-[11.5px] font-semibold leading-tight text-[#9dbcd8]">seat lock while you check out</span>
              </div>
              <div className="pl-4">
                <b className="mono block text-[26px] font-bold leading-none">0</b>
                <span className="mt-1.5 block text-[11.5px] font-semibold leading-tight text-[#9dbcd8]">double-bookings, by design</span>
              </div>
            </div>
            <p className="mt-6 hidden items-center gap-2 text-[13px] font-bold text-[#a9cbe8] lg:flex">
              <ShieldIcon className="h-4 w-4 text-emerald-300" />
              Atomic locking — one seat, one passenger, guaranteed.
            </p>
          </div>
          <Train3D />
        </div>
      </section>

      {/* ---------- search card: elevated glass, overlapping the hero ---------- */}
      <form
        className="glass animate-rise relative z-[2] mx-2 -mt-12 rounded-[22px] p-5 [animation-delay:90ms] sm:mx-6 sm:p-6"
        onSubmit={(e) => e.preventDefault()}
      >
        <div className="mb-4 flex flex-wrap items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-[11px] bg-gradient-signal text-white shadow-glow">
            <TrainIcon className="h-5 w-5" />
          </span>
          <h2 className="text-[17px] font-black tracking-tight text-navy">Where are you going?</h2>
          <span className="mono ml-auto hidden items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[.12em] text-muted sm:inline-flex">
            <LockIcon className="h-3.5 w-3.5 text-railblue" /> 5:00 seat lock included
          </span>
        </div>
        <div className="grid items-end gap-2.5 sm:grid-cols-[1.15fr_44px_1.15fr_1fr_.95fr_auto]">
          <div>
            <label className="label" htmlFor="f-from">
              <MapPinIcon className="h-3.5 w-3.5 text-railblue" /> From
            </label>
            <select id="f-from" className="input" value={from} onChange={(e) => setFrom(e.target.value)}>
              {STATIONS.map((s) => <option key={s}>{s}</option>)}
            </select>
          </div>
          <button
            type="button"
            aria-label="Swap origin and destination"
            title="Swap"
            className="group mx-auto flex h-11 w-11 items-center justify-center rounded-full border-[1.5px] border-line2 bg-white text-railblue shadow-cardsm transition-all duration-300 ease-spring hover:rotate-180 hover:border-signal hover:text-signal hover:shadow-glow active:scale-95"
            onClick={() => { setFrom(to); setTo(from); }}
          >
            <SwapIcon className="h-5 w-5" />
          </button>
          <div>
            <label className="label" htmlFor="f-to">
              <MapPinIcon className="h-3.5 w-3.5 text-signal" /> To
            </label>
            <select id="f-to" className="input" value={to} onChange={(e) => setTo(e.target.value)}>
              {STATIONS.map((s) => <option key={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="f-date">
              <ClockIcon className="h-3.5 w-3.5 text-railblue" /> Date
            </label>
            <input id="f-date" type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="f-class">
              <SeatIcon className="h-3.5 w-3.5 text-railblue" /> Class
            </label>
            <select id="f-class" className="input" value={classType} onChange={(e) => setClassType(e.target.value)}>
              <option value="">All classes</option>
              {['Snigdha', 'Shovon Chair', 'AC Berth'].map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
          <button className="btn-red min-h-[46px]" type="submit">
            <SearchIcon className="h-[18px] w-[18px]" strokeWidth={2.2} /> Search trains
          </button>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line/80 pt-4 text-sm font-semibold text-muted">
          <span className="inline-flex items-center gap-1.5">
            <SparkIcon className="h-4 w-4 text-signal" /> Popular routes
          </span>
          {POPULAR.map(([a, b]) => (
            <button
              key={`${a}-${b}`}
              type="button"
              className="chip"
              onClick={() => { setFrom(a); setTo(b); }}
            >
              {a}
              <ArrowRightIcon className="h-3.5 w-3.5 text-faint" />
              {b}
            </button>
          ))}
        </div>
      </form>

      {/* ---------- LIVE delay strip ---------- */}
      <div className="animate-rise mx-2 mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-2xl bg-gradient-navy px-5 py-3 text-[12.5px] text-[#c2d6e8] shadow-glownavy ring-1 ring-navy2/50 [animation-delay:150ms] sm:mx-6">
        <span className="mono inline-flex items-center gap-1.5 rounded-md bg-gradient-signal px-2 py-1 text-[11px] font-bold tracking-[.14em] text-white shadow-glow">
          <i className="blink h-[7px] w-[7px] rounded-full bg-white" aria-hidden /> LIVE
        </span>
        <RadarIcon className="h-4 w-4 text-railsky" />
        {delayedTrains.map((t) => (
          <span key={t.id} className="mono">
            <b className="text-white">{t.name} {t.number}</b>{' '}
            <span className="font-semibold text-[#ff9a5c]">+{t.delayMinutes} min late</span>
          </span>
        ))}
        <span className="mono">Everything else <b className="text-white">on time</b></span>
      </div>

      {/* ---------- assurances ---------- */}
      <div className="stagger mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {ASSURANCES.map(([Icon, title, body, tile]) => (
          <div key={title} className="card hover-lift flex items-start gap-3.5 p-4">
            <span className={`flex h-10 w-10 flex-none items-center justify-center rounded-[12px] text-white ${tile}`}>
              <Icon className="h-5 w-5" />
            </span>
            <p className="m-0">
              <b className="block text-sm font-extrabold leading-tight tracking-tight text-navy">{title}</b>
              <span className="mt-1 block text-[12.5px] font-medium leading-snug text-muted">{body}</span>
            </p>
          </div>
        ))}
      </div>

      {/* ---------- results ---------- */}
      <div className="section-head">
        <h2 className="flex flex-wrap items-center gap-x-2.5">
          {from}
          <ArrowRightIcon className="h-6 w-6 text-signal" strokeWidth={2.4} />
          {to}
        </h2>
        <span className="sub">
          {loading ? 'Searching trains…' : `${results.length}${results.length === 1 ? ' train' : ' trains'}${classType ? ` · ${classType}` : ''} · ${date}`}
        </span>
        <span className="ml-auto flex items-center gap-2">
          <label htmlFor="sort" className="text-[11px] font-extrabold uppercase tracking-[.09em] text-muted">Sort</label>
          <select id="sort" className="input min-h-[40px] w-auto py-2" value={sort} onChange={(e) => setSort(e.target.value as SortMode)}>
            <option value="earliest">Earliest first</option>
            <option value="fastest">Fastest first</option>
            <option value="lowest">Lowest fare</option>
          </select>
        </span>
      </div>

      {raw.length > 0 && (
        <div
          className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3 rounded-[18px] border border-line bg-white/85 px-4 py-3 shadow-cardsm backdrop-blur"
          aria-label="Filter trains"
        >
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="tb-label inline-flex items-center gap-1">
              <ClockIcon className="h-3.5 w-3.5" /> Departs
            </span>
            {TIME_FILTERS.map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={timeFilter === value}
                onClick={() => setTimeFilter(value)}
                className={`fchip ${timeFilter === value ? 'on' : ''}`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="filter-fare" className="tb-label">Max fare</label>
            <select
              id="filter-fare"
              className="input min-h-[38px] w-auto py-1.5"
              value={maxFare}
              onChange={(e) => setMaxFare(Number(e.target.value))}
            >
              {[[0, 'Any price'], [500, 'Up to ৳500'], [800, 'Up to ৳800'], [1200, 'Up to ৳1,200'], [1800, 'Up to ৳1,800']]
                .map(([v, label]) => <option key={v} value={v}>{label}</option>)}
            </select>
          </div>
          <button
            type="button"
            aria-pressed={onTimeOnly}
            onClick={() => setOnTimeOnly(!onTimeOnly)}
            className={`fchip ${onTimeOnly ? 'on' : ''}`}
          >
            <CheckIcon className="h-3.5 w-3.5" strokeWidth={2.6} /> On-time only
          </button>
          {filtersOn && (
            <button
              type="button"
              className="inline-flex items-center gap-1 text-sm font-extrabold text-signal transition-colors hover:text-signal2"
              onClick={clearFilters}
            >
              <XIcon className="h-4 w-4" strokeWidth={2.6} /> Clear filters
            </button>
          )}
        </div>
      )}

      <div className="stagger mt-4 space-y-4" aria-busy={loading}>
        {loading && [1, 2].map((i) => (
          <div key={i} className="card" aria-label="Loading trains">
            <div className="skel mb-3 h-6 w-1/3" />
            <div className="skel mb-3 h-4 w-1/2" />
            <div className="grid gap-3 sm:grid-cols-3">
              {[1, 2, 3].map((j) => <div key={j} className="skel h-24 rounded-xl" />)}
            </div>
          </div>
        ))}

        {!loading && raw.length === 0 && (
          <div className="card animate-rise px-6 py-12 text-center">
            <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-[20px] bg-sky2 text-railblue shadow-inner">
              <TrainIcon className="h-8 w-8" />
            </span>
            <h3 className="mt-4 text-lg font-black tracking-tight text-navy">No trains on this route</h3>
            <p className="hint mx-auto mt-1.5 max-w-md">
              Nothing runs {from} → {to} in the demo timetable.
              Try swapping the direction, or pick a popular route above.
            </p>
            <button
              type="button"
              className="btn-navy mt-5"
              onClick={() => { setFrom(to); setTo(from); }}
            >
              <SwapIcon className="h-[18px] w-[18px]" /> Swap to {to} → {from}
            </button>
          </div>
        )}

        {!loading && raw.length > 0 && results.length === 0 && (
          <div className="card animate-rise px-6 py-12 text-center">
            <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-[20px] bg-signalsoft text-signal shadow-inner">
              <SearchIcon className="h-8 w-8" />
            </span>
            <h3 className="mt-4 text-lg font-black tracking-tight text-navy">No trains match those filters</h3>
            <p className="hint mt-1.5">{raw.length} trains run {from} → {to} — relax the time, fare or class filter.</p>
            <button type="button" className="btn-red mt-5" onClick={clearFilters}>
              <XIcon className="h-[18px] w-[18px]" strokeWidth={2.6} /> Clear all filters
            </button>
          </div>
        )}

        {!loading && results.map((train) => {
          const seg = segmentFor(train, from, to);
          const stopsOpen = openStops === train.id;
          return (
            <article
              key={train.id}
              className={`card hover-lift relative overflow-hidden p-0 ${
                train.status === 'DELAYED' ? 'border-l-[6px] border-l-red-500' : 'border-l-[6px] border-l-navy'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3 px-5 pt-5 sm:px-6">
                <div className="min-w-[220px]">
                  <h3 className="flex flex-wrap items-center gap-2 text-xl font-black tracking-tight text-navy">
                    {train.name}
                    <span className="mono rounded-md bg-sky2 px-1.5 py-0.5 text-[12.5px] font-semibold text-railblue2">{train.number}</span>
                    {train.id === fastestId && (
                      <span className="badge bg-gradient-rail text-white">
                        <SparkIcon className="h-3 w-3" strokeWidth={2.4} /> Fastest
                      </span>
                    )}
                    {train.id === cheapestId && (
                      <span className="badge bg-gradient-to-b from-emerald-500 to-emerald-700 text-white">Lowest fare</span>
                    )}
                    {train.status === 'DELAYED'
                      ? (
                        <span className="badge bg-red-100 text-red-700 ring-1 ring-inset ring-red-200">
                          <ClockIcon className="h-3 w-3" strokeWidth={2.6} /> Delayed {train.delayMinutes} min
                        </span>
                      )
                      : (
                        <span className="badge bg-emerald-100 text-emerald-700 ring-1 ring-inset ring-emerald-200">
                          <CheckIcon className="h-3 w-3" strokeWidth={3} /> On time
                        </span>
                      )}
                  </h3>
                  <button
                    className="group mt-1.5 inline-flex items-center gap-1.5 text-sm font-extrabold text-railblue transition-colors hover:text-signal"
                    aria-expanded={stopsOpen}
                    onClick={() => setOpenStops(stopsOpen ? null : train.id)}
                  >
                    <MapPinIcon className="h-4 w-4" />
                    {seg.stops.length} stops
                    <ArrowRightIcon
                      className={`h-3.5 w-3.5 transition-transform duration-300 ease-spring ${stopsOpen ? '-rotate-90' : 'rotate-90'}`}
                      strokeWidth={2.6}
                    />
                  </button>
                </div>

                <div className="flex items-center gap-3 sm:gap-4">
                  <div className="text-right">
                    <p className="mono text-[27px] font-bold leading-none tracking-tight text-ink">{seg.dep}</p>
                    <p className="mt-1.5 text-sm font-bold text-muted">{seg.from}</p>
                  </div>
                  <div className="min-w-[96px] text-center sm:min-w-[120px]">
                    <p className="mono text-xs font-semibold text-muted">{seg.duration} · {seg.distanceKm} km</p>
                    <div className="relative my-2 h-[3px] rounded-full route-line" aria-hidden>
                      <span className="absolute -top-[3.5px] left-0 h-[10px] w-[10px] rounded-full border-2 border-white bg-railblue shadow" />
                      <TrainIcon className="absolute -top-[9px] left-1/2 h-[18px] w-[18px] -translate-x-1/2 rounded-full bg-white p-[2px] text-navy shadow-cardsm" />
                      <span className="absolute -top-[3.5px] right-0 h-[10px] w-[10px] rounded-full border-2 border-white bg-signal shadow" />
                    </div>
                    <p className="text-[11px] font-bold text-muted">
                      {seg.stops.length - 2 > 0 ? `${seg.stops.length - 2} stops between` : 'Non-stop'}
                    </p>
                  </div>
                  <div>
                    <p className="mono text-[27px] font-bold leading-none tracking-tight text-ink">{seg.arr}</p>
                    <p className="mt-1.5 text-sm font-bold text-muted">{seg.to}</p>
                  </div>
                </div>
              </div>

              {(seg.started || seg.continues) && (
                <p className="px-5 pt-2.5 text-[12.5px] font-semibold text-muted sm:px-6">
                  {[seg.started, seg.continues].filter(Boolean).join(' · ')}
                </p>
              )}

              {stopsOpen && (
                <div className="animate-rise mx-5 mt-4 overflow-x-auto rounded-2xl border border-line shadow-inner sm:mx-6">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="bg-gradient-to-b from-surface2 to-sky2/60 text-[11px] uppercase tracking-[.08em] text-muted">
                        <th className="px-4 py-2.5 font-extrabold">Station</th>
                        <th className="px-4 py-2.5 font-extrabold">Time</th>
                        <th className="px-4 py-2.5 font-extrabold">Distance</th>
                      </tr>
                    </thead>
                    <tbody>
                      {seg.stops.map((s, i) => (
                        <tr key={s.stationName} className="border-t border-line/80 transition-colors hover:bg-surface2/70">
                          <td className="px-4 py-2.5 font-bold text-ink">
                            <span className="mr-2 inline-block h-2 w-2 rounded-full bg-railsky align-middle" aria-hidden />
                            {s.stationName}
                            {i === 0 && <span className="ml-2 rounded-md bg-sky2 px-1.5 py-0.5 text-[10.5px] font-extrabold tracking-wide text-railblue2">BOARD</span>}
                            {i === seg.stops.length - 1 && <span className="ml-2 rounded-md bg-signalsoft px-1.5 py-0.5 text-[10.5px] font-extrabold tracking-wide text-signal2">ALIGHT</span>}
                          </td>
                          <td className="mono px-4 py-2.5 font-semibold">{s.departureTime ?? s.arrivalTime}</td>
                          <td className="mono px-4 py-2.5 text-muted">{s.distanceKm - seg.stops[0].distanceKm} km</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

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
                      <p className="mono mt-1.5 text-[26px] font-bold leading-none text-signal">{taka(coach.fare)}</p>
                      <p className={`mt-2 text-sm font-semibold ${available <= 6 ? 'text-red-600' : 'text-muted'}`}>
                        {available} of {coach.seats.length} seats available
                        {available <= 6 && available > 0 ? ' — filling fast' : ''}
                        {available === 0 ? ' — sold out' : ''}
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
        })}
      </div>
    </div>
  );
}
