import { useState } from 'react';
import { addMinutes, allTrains } from '../lib/api';
import {
  ArrowRightIcon, CheckIcon, ClockIcon, FlaskIcon, MapPinIcon,
  RadarIcon, RefreshIcon, TrainIcon,
} from '../components/icons';

export default function LiveStatusPage() {
  const trains = allTrains();
  const [trainId, setTrainId] = useState(trains[1].id);
  const train = trains.find((t) => t.id === trainId)!;
  const [demoIndex, setDemoIndex] = useState<number | null>(null);
  const [demoDelay, setDemoDelay] = useState<number | null>(null);

  const currentIndex = demoIndex ?? train.currentStationIndex;
  const delay = demoDelay ?? train.delayMinutes;
  const stops = train.routeStops;
  const current = stops[currentIndex];
  const next = stops[currentIndex + 1];
  const progress = stops.length > 1 ? (currentIndex / (stops.length - 1)) * 100 : 100;
  const revisedArrival = addMinutes(train.arrivalTime, delay);

  const selectTrain = (id: string) => {
    setTrainId(id);
    setDemoIndex(null);
    setDemoDelay(null);
  };

  return (
    <div className="stagger mx-auto max-w-3xl space-y-5">
      {/* Header board */}
      <section className="animate-rise relative overflow-hidden rounded-3xl bg-gradient-to-br from-navy2 via-navy to-railblue p-5 text-white shadow-card sm:p-7">
        <div aria-hidden className="pointer-events-none absolute -right-16 -top-24 h-60 w-60 rounded-full bg-signal/25 blur-3xl" />
        <div className="relative flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="inline-flex items-center gap-2.5 text-2xl font-extrabold tracking-tight">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/10 ring-1 ring-white/25">
                <RadarIcon className="h-6 w-6" />
              </span>
              Live route tracker
            </h2>
            <p className="mt-2 text-sm font-semibold text-blue-200">
              Station by station, from <span className="mono">GET /api/trains/:trainId/live-status</span>
            </p>
          </div>
          <span className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-extrabold tracking-[.12em] ring-1 ${
            delay > 0 ? 'bg-red-600 text-white ring-red-300/50' : 'bg-emerald-600 text-white ring-emerald-300/50'}`}>
            <span className="blink h-2 w-2 rounded-full bg-white" />
            LIVE{delay > 0 ? ` · ${delay} MIN LATE` : ' · ON TIME'}
          </span>
        </div>

        <label className="label relative mt-5 !text-blue-200" htmlFor="tracker-train">Train</label>
        <select id="tracker-train" className="input relative min-h-[54px] text-base" value={trainId}
          onChange={(e) => selectTrain(e.target.value)}>
          {trains.map((t) => (
            <option key={t.id} value={t.id}>{t.name} ({t.number}) — {t.origin} to {t.destination}</option>
          ))}
        </select>

        <div className="relative mt-5 grid grid-cols-[minmax(0,auto)_1fr_minmax(0,auto)] items-center gap-3 sm:gap-5">
          <div className="min-w-0">
            <p className="truncate text-xl font-extrabold sm:text-2xl">{train.origin}</p>
            <p className="mono mt-1 text-xs font-bold text-blue-200">{train.departureTime} · departed</p>
          </div>
          <div className="relative px-1" aria-hidden>
            <div className="h-1.5 overflow-hidden rounded-full bg-white/20">
              <div className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-signal transition-all duration-700 ease-out"
                style={{ width: `${progress}%` }} />
            </div>
            <span className="absolute top-1/2 flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-signal text-white shadow-lg shadow-signal/40 ring-4 ring-white/20 transition-all duration-700 ease-out"
              style={{ left: `${Math.max(4, Math.min(96, progress))}%` }}>
              <TrainIcon className="h-[18px] w-[18px]" />
            </span>
          </div>
          <div className="min-w-0 text-right">
            <p className="truncate text-xl font-extrabold sm:text-2xl">{train.destination}</p>
            <p className="mono mt-1 text-xs font-bold text-blue-200">
              {delay > 0
                ? <><span className="line-through opacity-70">{train.arrivalTime}</span> {revisedArrival} · revised</>
                : `${train.arrivalTime} · arrival`}
            </p>
          </div>
        </div>

        <div className="relative mt-5 flex flex-wrap gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-2 text-sm font-extrabold ring-1 ring-white/20">
            <MapPinIcon className="h-4 w-4 text-signal" /> Now at {current.stationName}
          </span>
          {next
            ? <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-2 text-sm font-extrabold ring-1 ring-white/20">
                <ArrowRightIcon className="h-4 w-4 text-emerald-300" /> Next: {next.stationName}
                {next.arrivalTime && <span className="mono text-xs text-blue-200">ETA {delay > 0 ? addMinutes(next.arrivalTime, delay) : next.arrivalTime}</span>}
              </span>
            : <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600/80 px-3.5 py-2 text-sm font-extrabold ring-1 ring-emerald-300/50">
                <CheckIcon className="h-4 w-4" /> Final station reached
              </span>}
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-2 text-sm font-extrabold ring-1 ring-white/20">
            <ClockIcon className="h-4 w-4 text-amber-300" />
            {delay > 0 ? `${delay} min late · revised arrival ${revisedArrival}` : 'Running on schedule'}
          </span>
          <span className="mono inline-flex items-center rounded-full bg-white/10 px-3.5 py-2 text-sm font-extrabold ring-1 ring-white/20">
            {Math.round(progress)}% of route
          </span>
        </div>
      </section>

      {/* Demo controls */}
      <section className="animate-rise rounded-3xl border-2 border-dashed border-line2 bg-white p-5 shadow-cardsm">
        <h3 className="inline-flex items-center gap-2 font-extrabold text-navy">
          <FlaskIcon className="h-5 w-5 text-signal" /> Demo controls
          <span className="text-sm font-semibold text-muted">— move the train live for the judges</span>
        </h3>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className="btn-ghost min-h-[48px] px-4 text-sm"
            disabled={currentIndex === 0}
            onClick={() => setDemoIndex(Math.max(0, currentIndex - 1))}>
            <ArrowRightIcon className="h-4 w-4 rotate-180" /> Move back
          </button>
          <button type="button" className="btn-navy min-h-[48px] px-4 text-sm"
            disabled={currentIndex >= stops.length - 1}
            onClick={() => setDemoIndex(Math.min(stops.length - 1, currentIndex + 1))}>
            Advance to next station <ArrowRightIcon className="h-4 w-4" />
          </button>
          <button type="button" className="btn-ghost min-h-[48px] px-4 text-sm"
            disabled={delay === 0}
            onClick={() => setDemoDelay(Math.max(0, delay - 5))}>
            <ClockIcon className="h-4 w-4" /> Delay −5 min
          </button>
          <button type="button" className="btn-ghost min-h-[48px] px-4 text-sm"
            onClick={() => setDemoDelay(delay + 5)}>
            <ClockIcon className="h-4 w-4" /> Add 5 minutes of delay
          </button>
          <button type="button" className="btn min-h-[48px] px-4 text-sm font-extrabold text-railblue transition hover:bg-sky2"
            onClick={() => { setDemoIndex(null); setDemoDelay(null); }}>
            <RefreshIcon className="h-4 w-4" /> Reset this train
          </button>
        </div>
      </section>

      {/* Timeline */}
      <section className="card animate-rise" aria-label={`${train.name} station timeline`}>
        <div className="relative">
          {/* Track + animated progress line */}
          <div aria-hidden className="absolute bottom-8 left-[21px] top-3 w-1.5 -translate-x-1/2 rounded-full bg-line" />
          <div aria-hidden className="absolute left-[21px] top-3 w-1.5 -translate-x-1/2 rounded-full bg-gradient-to-b from-emerald-500 via-emerald-400 to-signal transition-all duration-700 ease-out"
            style={{ height: `calc((100% - 44px) * ${stops.length > 1 ? currentIndex / (stops.length - 1) : 1})` }} />

          {stops.map((stop, i) => {
            const state = i < currentIndex ? 'COMPLETED' : i === currentIndex ? 'CURRENT' : 'UPCOMING';
            return (
              <div key={stop.stationName} className="relative flex gap-4">
                <div className="z-[1] flex w-[42px] shrink-0 justify-center">
                  {state === 'CURRENT' ? (
                    <span key={`here-${currentIndex}`}
                      className="animate-pop flex h-[42px] w-[42px] items-center justify-center rounded-full bg-signal text-white shadow-lg shadow-signal/40 ring-4 ring-signalsoft">
                      <TrainIcon className="h-5 w-5" />
                    </span>
                  ) : state === 'COMPLETED' ? (
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-500 text-white ring-4 ring-emerald-50">
                      <CheckIcon className="h-[18px] w-[18px]" />
                    </span>
                  ) : (
                    <span className="mono flex h-9 w-9 items-center justify-center rounded-full bg-white text-sm font-extrabold text-muted ring-2 ring-line">
                      {i + 1}
                    </span>
                  )}
                </div>
                <div className={`min-w-0 flex-1 pb-6 ${state === 'CURRENT' ? '-mt-1 rounded-2xl bg-signalsoft/70 px-4 py-3 ring-1 ring-signal/25' : 'pt-1'}`}>
                  <p className="flex flex-wrap items-center gap-2 font-extrabold text-navy">
                    <span className={state === 'UPCOMING' ? 'text-muted' : ''}>{stop.stationName}</span>
                    <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold tracking-wide ${
                      state === 'CURRENT' ? 'bg-signal text-white'
                      : state === 'COMPLETED' ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-surface2 text-muted ring-1 ring-line'}`}>
                      {state === 'CURRENT' ? 'TRAIN HERE' : state}
                    </span>
                    <span className="mono text-xs font-bold text-muted">{stop.distanceKm} km</span>
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5 text-[13px] font-semibold">
                    {stop.arrivalTime && (
                      <span className="mono rounded-lg bg-surface2 px-2.5 py-1 ring-1 ring-line">
                        Arr {stop.arrivalTime}
                        {delay > 0 && state !== 'COMPLETED' && (
                          <span className="font-extrabold text-red-600"> → {addMinutes(stop.arrivalTime, delay)}</span>
                        )}
                      </span>
                    )}
                    {stop.departureTime && (
                      <span className="mono rounded-lg bg-surface2 px-2.5 py-1 ring-1 ring-line">
                        Dep {stop.departureTime}
                        {delay > 0 && state !== 'COMPLETED' && (
                          <span className="font-extrabold text-red-600"> → {addMinutes(stop.departureTime, delay)}</span>
                        )}
                      </span>
                    )}
                    {state === 'CURRENT' && next?.arrivalTime && (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-navy px-2.5 py-1 font-extrabold text-white">
                        <ClockIcon className="h-3.5 w-3.5" /> ETA {next.stationName} {delay > 0 ? addMinutes(next.arrivalTime, delay) : next.arrivalTime}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
