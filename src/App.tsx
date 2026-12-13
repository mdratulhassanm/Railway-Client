import { useCallback, useState, type ComponentType } from 'react';
import SearchPage from './pages/SearchPage';
import SeatMapPage from './pages/SeatMapPage';
import CheckoutPage from './pages/CheckoutPage';
import CheckerPage from './pages/CheckerPage';
import LiveStatusPage from './pages/LiveStatusPage';
import DemoQaPage from './pages/DemoQaPage';
import ApiPage from './pages/ApiPage';
import QrPass from './components/QrPass';
import {
  CheckIcon, CodeIcon, FlaskIcon, QrIcon, RadarIcon, TicketIcon, TrainIcon,
  type IconProps,
} from './components/icons';
import { confirmBooking, lockSeats, releaseSeats } from './lib/api';
import type { Booking, Coach, Train } from './lib/types';

type View = 'search' | 'seats' | 'checkout' | 'ticket' | 'checker' | 'live' | 'qa' | 'api';

const TABS: [View, ComponentType<IconProps>, string][] = [
  ['search', TrainIcon, 'Book tickets'],
  ['live', RadarIcon, 'Live tracker'],
  ['checker', QrIcon, 'Checker'],
  ['qa', FlaskIcon, 'Demo & QA'],
  ['api', CodeIcon, 'API contract'],
];
const STEPS = ['Search', 'Seats', 'Checkout', 'Boarding pass'];

export default function App() {
  const [view, setView] = useState<View>('search');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [train, setTrain] = useState<Train | null>(null);
  const [coach, setCoach] = useState<Coach | null>(null);
  const [seatIds, setSeatIds] = useState<string[]>([]);
  const [lockedUntil, setLockedUntil] = useState('');
  const [booking, setBooking] = useState<Booking | null>(null);
  const [toast, setToast] = useState('');

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(''), 4200);
  };

  const selectCoach = (t: Train, c: Coach) => { setTrain(t); setCoach(c); setView('seats'); };

  const handleLock = (ids: string[]) => {
    const { lockedUntil: until } = lockSeats(coach!, ids); // throws SEAT_CONFLICT
    setSeatIds(ids);
    setLockedUntil(until);
    setView('checkout');
    showToast(`Seats locked for 5:00.`);
  };

  const handleExpire = useCallback(() => {
    if (coach && seatIds.length) releaseSeats(coach, seatIds);
    showToast('Your 5-minute lock expired — the seats are back on the map.');
    setView('seats');
  }, [coach, seatIds]);

  const handleConfirm = (name: string, phone: string, email: string) => {
    const b = confirmBooking({
      train: train!, coach: coach!, seatIds, journeyDate: date,
      passengerName: name, passengerPhone: phone, passengerEmail: email || undefined,
    });
    setBooking(b);
    setView('ticket');
  };

  const activeTab: View = ['seats', 'checkout', 'ticket'].includes(view) ? 'search' : view;
  const stepIndex = view === 'search' ? 0 : view === 'seats' ? 1 : view === 'checkout' ? 2 : view === 'ticket' ? 3 : -1;

  return (
    <div className="flex min-h-screen flex-col">
      {/* ---------- premium sticky glass header ---------- */}
      <header className="no-print sticky top-0 z-40 text-white">
        <div className="absolute inset-0 bg-gradient-navy opacity-[.97]" aria-hidden />
        <div className="hero-grid pointer-events-none absolute inset-0 opacity-60" aria-hidden />
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-px"
          style={{ background: 'linear-gradient(90deg, transparent, rgba(242,118,46,.85) 30%, rgba(61,139,201,.7) 70%, transparent)' }}
          aria-hidden
        />
        <div className="wrap relative flex flex-wrap items-center gap-x-5 gap-y-3 py-3">
          {/* brand */}
          <button
            type="button"
            onClick={() => setView('search')}
            className="group flex items-center gap-3 rounded-xl text-left"
            aria-label="Advanced Railway Ticket Management System — home"
          >
            <span className="relative flex h-11 w-11 flex-none items-center justify-center rounded-[13px] bg-gradient-signal text-white shadow-glow ring-1 ring-white/30 transition-transform duration-300 ease-spring group-hover:-translate-y-0.5">
              <TrainIcon className="h-6 w-6" strokeWidth={2} />
              <span className="pointer-events-none absolute inset-0 rounded-[13px] bg-gradient-to-b from-white/25 to-transparent" aria-hidden />
            </span>
            <span className="leading-tight">
              <span className="block text-[17px] font-black tracking-tight">
                Railway <span className="text-gradient-signal">Ticket</span> System
              </span>
              <span className="mono mt-0.5 block text-[10px] font-semibold uppercase tracking-[.16em] text-[#9dbcd8]">
                Advanced · seat by seat
              </span>
            </span>
          </button>

          {/* tabs */}
          <nav
            className="order-3 flex w-full flex-wrap gap-1 rounded-2xl border border-white/10 bg-white/[.06] p-1 lg:order-none lg:ml-auto lg:w-auto"
            aria-label="Main"
          >
            {TABS.map(([v, Icon, label]) => {
              const active = activeTab === v;
              return (
                <button
                  key={v}
                  onClick={() => setView(v)}
                  aria-current={active ? 'page' : undefined}
                  className={`relative inline-flex min-h-[40px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-3.5 py-2 text-sm font-extrabold tracking-[-.01em] transition-all duration-300 ease-spring sm:flex-none ${
                    active
                      ? 'bg-gradient-signal text-white shadow-glow'
                      : 'text-blue-100/85 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon className={`h-[18px] w-[18px] flex-none transition-transform duration-300 ease-spring ${active ? 'scale-110' : ''}`} />
                  {label}
                  <span
                    aria-hidden
                    className={`absolute inset-x-4 -bottom-[5px] h-[3px] rounded-full bg-signal3 transition-all duration-300 ease-spring ${
                      active ? 'scale-x-100 opacity-100' : 'scale-x-0 opacity-0'
                    }`}
                  />
                </button>
              );
            })}
          </nav>

          <span className="mono ml-auto inline-flex items-center gap-2 rounded-full border border-emerald-300/25 bg-emerald-400/10 px-3 py-1.5 text-[11.5px] font-semibold text-emerald-100 lg:ml-0">
            <span className="relative flex h-2 w-2">
              <span className="blink absolute inline-flex h-full w-full rounded-full bg-emerald-300" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
            </span>
            Mock API · backend contract ready
          </span>
        </div>
      </header>

      <main className="wrap w-full flex-1 pb-12">
        {stepIndex >= 0 && view !== 'search' && (
          <ol className="steps animate-rise" aria-label="Booking steps">
            {STEPS.map((s, i) => (
              <li
                key={s}
                aria-current={i === stepIndex ? 'step' : undefined}
                className={i === stepIndex ? 'on' : i < stepIndex ? 'done' : ''}
              >
                <span
                  className={`flex h-5 w-5 flex-none items-center justify-center rounded-full text-[11px] font-black ${
                    i === stepIndex
                      ? 'bg-white/20 text-white'
                      : i < stepIndex
                        ? 'bg-emerald-600 text-white'
                        : 'bg-sky2 text-muted'
                  }`}
                  aria-hidden
                >
                  {i < stepIndex ? <CheckIcon className="h-3 w-3" strokeWidth={3} /> : i + 1}
                </span>
                {s}
              </li>
            ))}
          </ol>
        )}

        {view === 'search' && <SearchPage date={date} setDate={setDate} onSelectCoach={selectCoach} />}
        {view === 'seats' && train && coach && (
          <SeatMapPage train={train} coach={coach} setCoach={setCoach} date={date}
            onLock={handleLock} onBack={() => setView('search')} />
        )}
        {view === 'checkout' && train && coach && (
          <CheckoutPage train={train} coach={coach} seatIds={seatIds} lockedUntil={lockedUntil}
            onConfirm={handleConfirm} onExpire={handleExpire} />
        )}
        {view === 'ticket' && booking && (
          <div className="space-y-5 pt-2">
            <div className="animate-pop mx-auto flex max-w-[900px] items-center gap-3.5 rounded-[18px] border border-emerald-200 bg-gradient-to-r from-emerald-50 to-teal-50/60 p-4 shadow-cardsm sm:p-5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-b from-emerald-500 to-emerald-700 text-white shadow-[0_8px_20px_-8px_rgba(4,120,87,.7)] ring-4 ring-emerald-100">
                <CheckIcon className="h-5 w-5" strokeWidth={2.6} />
              </span>
              <p className="font-extrabold tracking-tight text-emerald-950">
                Seats {booking.seatNumbers.join(' · ')} are yours, {booking.passengerName.split(' ')[0]}.
                <span className="mt-0.5 block text-sm font-semibold text-emerald-700">Show the QR boarding pass at the gate.</span>
              </p>
              <TicketIcon className="ml-auto hidden h-8 w-8 flex-none text-emerald-300 sm:block" />
            </div>
            <QrPass booking={booking} />
            <p className="no-print flex flex-wrap justify-center gap-2.5 pt-1">
              <button className="btn-ghost" onClick={() => setView('checker')}>
                <QrIcon className="h-[18px] w-[18px]" /> Verify in Checker
              </button>
              <button className="btn-ghost" onClick={() => setView('live')}>
                <RadarIcon className="h-[18px] w-[18px]" /> Live route status
              </button>
              <button className="btn-red" onClick={() => setView('search')}>
                <TrainIcon className="h-[18px] w-[18px]" /> Book another ticket
              </button>
            </p>
          </div>
        )}
        {view === 'checker' && <CheckerPage />}
        {view === 'live' && <LiveStatusPage />}
        {view === 'qa' && <DemoQaPage />}
        {view === 'api' && <ApiPage />}
      </main>

      <footer className="no-print border-t border-line/70 bg-white/50">
        <div className="wrap flex flex-col items-center gap-3 py-7 text-center">
          <span className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-gradient-navy text-white shadow-glownavy">
              <TrainIcon className="h-[18px] w-[18px]" />
            </span>
            <span className="text-sm font-black tracking-tight text-navy">
              Advanced Railway Ticket Management System
            </span>
          </span>
          <p className="max-w-xl text-[13px] font-medium leading-relaxed text-muted">
            Visual seat maps · atomic 5-minute seat lock · QR boarding pass · live route tracker.
            Demo timetable — fares and timings are illustrative.
          </p>
          <p className="mono text-[11px] font-semibold uppercase tracking-[.14em] text-faint">
            Hackathon build · Mock API · Backend contract ready
          </p>
        </div>
      </footer>

      {toast && (
        <div className="no-print pointer-events-none fixed inset-x-0 bottom-5 z-50 flex justify-center px-4">
          <div
            key={toast}
            role="status"
            aria-live="polite"
            className="animate-slide-up glass-dark pointer-events-auto flex max-w-md items-center gap-2.5 rounded-2xl px-5 py-3.5 font-bold text-white"
          >
            <span className="flex h-6 w-6 flex-none items-center justify-center rounded-full bg-emerald-500/90">
              <CheckIcon className="h-3.5 w-3.5" strokeWidth={3} />
            </span>
            {toast}
          </div>
        </div>
      )}
    </div>
  );
}
