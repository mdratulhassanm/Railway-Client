import { useState } from 'react';
import { CheckIcon, CodeIcon, CopyIcon, ShieldIcon } from '../components/icons';

const ENDPOINTS: [string, string, string, string][] = [
  ['P0', 'GET', '/api/trains?from=&to=&date=&classType=', 'Search & filter trains with live coach seat counts (Search page)'],
  ['P0', 'GET', '/api/trains/:trainId/seats?coachId=', 'Visual seat grid AVAILABLE/LOCKED/BOOKED (Seat map page)'],
  ['P0', 'POST', '/api/seats/lock', 'Atomic 5-minute seat hold, 409 SEAT_CONFLICT (Lock button)'],
  ['P2', 'POST', '/api/seats/release', 'Release lock on deselect/back'],
  ['P0', 'POST', '/api/bookings', 'Convert valid lock to booking + RLY- ticketCode (Checkout)'],
  ['P1', 'GET', '/api/bookings/verify/:ticketCode', 'Validate QR ticket, ?markCheckedIn=true (Checker page)'],
  ['P1', 'GET', '/api/trains/:trainId/live-status', 'Station timeline + delay status (Live tracker)'],
  ['—', 'GET', '/api/health', 'Server + database health check'],
];

const RULES: [string, React.ReactNode][] = [
  ['Seat lock', <>5-minute TTL tied to client <code>sessionId</code>; max 4 seats per booking.</>],
  ['Auto-release', 'Expired locks are released automatically on every seat read/lock.'],
  ['Atomic booking', 'Booking must verify locks inside a database transaction (conditional update + count check).'],
  ['Server fare', 'Fare is always computed on the server; the QR contains only the ticket code.'],
  ['Mock today, backend next', <>This frontend uses a mock API layer (<code>src/lib/api.ts</code>) with the exact contract shapes — swap each function body for <code>fetch(VITE_API_URL + …)</code> to connect the Express/Prisma backend.</>],
];

function CodeBlock({ title, tone, children }: { title: string; tone: string; children: string }) {
  return (
    <div className="overflow-hidden rounded-2xl bg-navy shadow-cardsm ring-1 ring-navy2">
      <div className="flex items-center gap-2 border-b border-white/10 bg-white/[.06] px-4 py-2.5">
        <span aria-hidden className="flex gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-red-400" />
          <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
        </span>
        <span className="text-xs font-extrabold uppercase tracking-[.12em] text-blue-200">{title}</span>
      </div>
      <pre className={`mono overflow-x-auto p-4 text-[13px] leading-relaxed ${tone}`}>{children}</pre>
    </div>
  );
}

export default function ApiPage() {
  const [copiedPath, setCopiedPath] = useState('');

  const copyPath = async (method: string, path: string) => {
    try {
      await navigator.clipboard.writeText(`${method} ${path}`);
      setCopiedPath(path);
      setTimeout(() => setCopiedPath(''), 1600);
    } catch { /* clipboard blocked; endpoint is visible */ }
  };

  return (
    <div className="stagger space-y-5">
      <section className="animate-rise relative overflow-hidden rounded-3xl bg-gradient-to-br from-navy2 via-navy to-railblue p-5 text-white shadow-card sm:p-7">
        <div aria-hidden className="pointer-events-none absolute -right-16 -top-24 h-60 w-60 rounded-full bg-signal/25 blur-3xl" />
        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/10 ring-1 ring-white/25">
              <CodeIcon className="h-6 w-6" />
            </span>
            <div>
              <h2 className="text-2xl font-extrabold tracking-tight">API Contract</h2>
              <p className="mt-1 max-w-xl font-semibold leading-relaxed text-blue-100">
                Frozen contract from <code className="mono rounded-md bg-white/15 px-1.5 py-0.5 text-[13px]">requirements.md</code> —
                single source of truth between frontend and backend.
              </p>
            </div>
          </div>
          <span className="mono inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-2 text-xs font-bold text-blue-100 ring-1 ring-white/20">
            <span className="blink h-2 w-2 rounded-full bg-emerald-400" />
            Base URL · http://localhost:5000
          </span>
        </div>
        <div className="relative mt-5 flex flex-wrap gap-2 text-sm font-extrabold">
          <span className="rounded-full bg-red-500/90 px-3 py-1.5">P0 · core booking loop</span>
          <span className="rounded-full bg-amber-500/90 px-3 py-1.5">P1 · checker + tracker</span>
          <span className="rounded-full bg-white/15 px-3 py-1.5 ring-1 ring-white/20">P2 · polish</span>
        </div>
      </section>

      <section className="card animate-rise !p-0 overflow-hidden">
        <ul className="stagger divide-y divide-line">
          {ENDPOINTS.map(([priority, method, path, usedBy]) => (
            <li key={path} className="animate-rise group flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-4 transition hover:bg-surface2 sm:px-5">
              <span className={`inline-flex min-w-[44px] items-center justify-center rounded-full px-2.5 py-1 text-xs font-extrabold text-white ${
                priority === 'P0' ? 'bg-red-500' : priority === 'P1' ? 'bg-amber-500' : 'bg-slate-400'}`}>
                {priority}
              </span>
              <span className={`mono inline-flex min-w-[58px] items-center justify-center rounded-lg px-2 py-1 text-[13px] font-extrabold ring-1 ${
                method === 'GET'
                  ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                  : 'bg-signalsoft text-signal2 ring-signal/30'}`}>
                {method}
              </span>
              <span className="mono min-w-0 flex-1 break-all text-[13.5px] font-bold text-navy">{path}</span>
              <button type="button" onClick={() => copyPath(method, path)}
                aria-label={`Copy ${method} ${path}`}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted transition hover:bg-sky2 hover:text-railblue">
                {copiedPath === path
                  ? <CheckIcon className="h-5 w-5 text-emerald-600" />
                  : <CopyIcon className="h-5 w-5" />}
              </button>
              <span className="w-full pl-1 text-sm font-semibold text-muted sm:pl-[172px]">{usedBy}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="grid gap-5 md:grid-cols-2">
        <div className="card animate-rise space-y-5">
          <CodeBlock title="Success envelope" tone="text-emerald-200">{`{
  "success": true,
  "data": { ... }
}`}</CodeBlock>
          <CodeBlock title="Lock seats request" tone="text-blue-100">{`POST /api/seats/lock
{
  "coachId": "cm4coach_ka",
  "seatIds": ["cm4seat_a1", "cm4seat_a2"],
  "sessionId": "sess_98a7bc65"
}`}</CodeBlock>
        </div>
        <div className="card animate-rise space-y-5">
          <CodeBlock title="Error envelope · 409" tone="text-red-200">{`{
  "success": false,
  "error": {
    "code": "SEAT_CONFLICT",
    "message": "Seat A2 is currently locked
      or booked by another passenger."
  }
}`}</CodeBlock>
          <CodeBlock title="Booking response · 201" tone="text-blue-100">{`{
  "success": true,
  "data": {
    "ticketCode": "RLY-8F92A1C4",
    "seatNumbers": ["A1", "A2"],
    "totalFare": 1710,
    "isCheckedIn": false
  }
}`}</CodeBlock>
        </div>
      </section>

      <section className="card animate-rise">
        <h3 className="inline-flex items-center gap-2 text-xl font-extrabold text-navy">
          <ShieldIcon className="h-6 w-6 text-signal" /> Core rules
        </h3>
        <ul className="stagger mt-4 grid gap-2 md:grid-cols-2">
          {RULES.map(([title, body]) => (
            <li key={title} className="animate-rise flex items-start gap-3 rounded-2xl bg-surface2 px-4 py-3.5 ring-1 ring-line transition hover:ring-railblue/40">
              <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-navy text-white">
                <CheckIcon className="h-3.5 w-3.5" />
              </span>
              <span className="min-w-0 font-medium leading-relaxed text-muted [&_code]:mono [&_code]:break-all [&_code]:rounded [&_code]:bg-white [&_code]:px-1 [&_code]:text-[12.5px] [&_code]:font-bold [&_code]:text-navy">
                <b className="block text-ink">{title}</b>
                {body}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
