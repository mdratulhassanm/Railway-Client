import { useState } from 'react';
import CameraScanner from '../components/CameraScanner';
import { markCheckedIn, verifyTicket } from '../lib/api';
import type { Booking } from '../lib/types';
import { ArrowRightIcon, CheckIcon, QrIcon, ShieldIcon, SparkIcon, TrainIcon, XIcon } from '../components/icons';

export default function CheckerPage() {
  const [code, setCode] = useState('');
  const [result, setResult] = useState<Booking | null | undefined>(undefined);
  const [scanned, setScanned] = useState('');
  const [attempt, setAttempt] = useState(0);

  const verify = (value: string) => {
    const clean = value.trim().toUpperCase();
    const match = clean.match(/RLY-[0-9A-F]{8}/);
    const finalCode = match ? match[0] : clean;
    setCode(finalCode);
    setResult(verifyTicket(finalCode));
    setAttempt((a) => a + 1);
  };

  const onScan = (value: string) => {
    setScanned(value);
    verify(value);
  };

  const board = () => {
    if (!result) return;
    setResult(markCheckedIn(result.ticketCode));
    setAttempt((a) => a + 1);
  };

  return (
    <div className="stagger mx-auto max-w-3xl">
      <div className="section-head animate-rise">
        <h2 className="inline-flex items-center gap-2.5">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-navy text-white shadow-md shadow-navy/25">
            <QrIcon className="h-6 w-6" />
          </span>
          Ticket checker
        </h2>
        <span className="sub">Gate screen · <span className="mono">GET /api/bookings/verify/:ticketCode</span></span>
      </div>

      <div className="mt-4 space-y-5">
        <section className="card animate-rise space-y-4">
          <div>
            <h3 className="text-lg font-extrabold text-navy">Scan the QR, or type the code</h3>
            <p className="hint mt-1">
              Point the camera at the boarding pass, upload a screenshot of its QR, or type the code underneath.
              Verifying is read-only — boarding happens only on the explicit button.
            </p>
          </div>
          <CameraScanner onScan={onScan} />
          {scanned && (
            <p className="animate-pop flex flex-wrap items-center gap-2 rounded-2xl bg-surface2 p-3.5 text-sm font-bold text-ink ring-1 ring-line">
              <QrIcon className="h-4 w-4 text-railblue" /> Scanned:
              <span className="mono break-all">{scanned}</span>
            </p>
          )}
          <div>
            <label className="label" htmlFor="ticket-code">Ticket code</label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative flex-1">
                <QrIcon className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-muted" />
                <input id="ticket-code" className="input mono min-h-[54px] pl-11 text-base uppercase tracking-[.12em]"
                  value={code} autoComplete="off" autoCapitalize="characters" spellCheck={false}
                  onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="RLY-XXXXXXXX"
                  onKeyDown={(e) => e.key === 'Enter' && verify(code)} />
              </div>
              <button type="button" className="btn-navy min-h-[54px] shrink-0 px-6" onClick={() => verify(code)}>
                <ShieldIcon className="h-5 w-5" /> Verify
              </button>
            </div>
            <button type="button" onClick={() => verify('RLY-8F92A1C4')}
              className="quick-btn mt-3 min-h-[44px]">
              <SparkIcon className="h-4 w-4" /> Try the seeded demo ticket
              <span className="mono text-xs">RLY-8F92A1C4</span>
            </button>
          </div>
        </section>

        {result === null && (
          <section key={`invalid-${attempt}`} role="alert"
            className="animate-pop overflow-hidden rounded-3xl bg-gradient-to-br from-red-700 via-red-600 to-red-500 p-6 text-center text-white shadow-card sm:p-8">
            <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-white/15 ring-4 ring-white/25">
              <XIcon className="h-11 w-11" />
            </span>
            <p className="mt-4 text-3xl font-extrabold tracking-tight">INVALID TICKET</p>
            <p className="mt-1.5 font-semibold text-red-100">
              No passenger details for <span className="mono font-bold text-white">{code || 'this code'}</span>. Do not board.
            </p>
          </section>
        )}

        {result && (
          <section key={`${result.ticketCode}-${result.isCheckedIn}-${attempt}`} role="status"
            className={`animate-pop overflow-hidden rounded-3xl text-white shadow-card ${
              result.isCheckedIn
                ? 'bg-gradient-to-br from-amber-700 via-amber-600 to-amber-500'
                : 'bg-gradient-to-br from-emerald-800 via-emerald-600 to-emerald-500'}`}>
            <div className="p-6 text-center sm:p-8">
              <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-white/15 ring-4 ring-white/25">
                {result.isCheckedIn ? <ShieldIcon className="h-11 w-11" /> : <CheckIcon className="h-11 w-11" />}
              </span>
              <p className="mt-4 text-[clamp(26px,5vw,36px)] font-extrabold leading-tight tracking-tight">
                {result.isCheckedIn ? 'VALID · ALREADY BOARDED' : 'VALID TICKET'}
              </p>
              <p className="mono mt-1 text-sm font-bold tracking-[.16em] text-white/85">{result.ticketCode}</p>
            </div>

            <div className="mx-4 mb-4 rounded-2xl bg-white p-5 text-ink sm:mx-6 sm:mb-6">
              <div className="grid grid-cols-2 gap-x-4 gap-y-4 text-sm sm:grid-cols-3">
                <p className="min-w-0"><span className="block text-[11px] font-extrabold uppercase tracking-[.1em] text-muted">Passenger</span><b className="mt-0.5 block break-words">{result.passengerName}</b></p>
                <p className="min-w-0"><span className="block text-[11px] font-extrabold uppercase tracking-[.1em] text-muted">Phone</span><b className="mono mt-0.5 block break-all text-[13px]">{result.passengerPhone}</b></p>
                <p className="min-w-0"><span className="block text-[11px] font-extrabold uppercase tracking-[.1em] text-muted">Date</span><b className="mt-0.5 block">{result.journeyDate}</b></p>
                <p className="min-w-0"><span className="block text-[11px] font-extrabold uppercase tracking-[.1em] text-muted">Train</span>
                  <b className="mt-0.5 flex items-center gap-1.5"><TrainIcon className="h-4 w-4 shrink-0 text-railblue" />{result.train.name} ({result.train.number})</b></p>
                <p className="min-w-0"><span className="block text-[11px] font-extrabold uppercase tracking-[.1em] text-muted">Route</span>
                  <b className="mt-0.5 flex flex-wrap items-center gap-1">{result.train.origin} <ArrowRightIcon className="h-3.5 w-3.5 text-signal" /> {result.train.destination}</b></p>
                <p className="min-w-0"><span className="block text-[11px] font-extrabold uppercase tracking-[.1em] text-muted">Coach · Seats</span>
                  <b className="mt-0.5 block">{result.coach.code} ({result.coach.classType}) · {result.seatNumbers.join(', ')}</b></p>
              </div>
              <p className="mt-4 flex items-baseline justify-between border-t border-dashed border-line2 pt-3 font-extrabold text-navy">
                <span>Total fare</span><span className="text-xl">৳{result.totalFare.toLocaleString()}</span>
              </p>

              {result.isCheckedIn
                ? <p className="mt-4 flex items-start gap-2 rounded-2xl bg-amber-50 p-4 text-center font-bold text-amber-900 ring-1 ring-amber-200 sm:text-left">
                    <ShieldIcon className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                    This ticket was already marked boarded — a second scan never boards twice.
                  </p>
                : <button type="button" className="btn-green mt-4 min-h-[56px] w-full text-base shadow-lg shadow-emerald-600/25" onClick={board}>
                    <CheckIcon className="h-5 w-5" /> Mark passenger boarded
                  </button>}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
