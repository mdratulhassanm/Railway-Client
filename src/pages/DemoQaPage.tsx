import { useState } from 'react';
import { decodeImageData } from '../components/CameraScanner';
import {
  addMinutes, confirmBooking, durationMinutes, getTrain, isValidBdPhone,
  lockSeats, markCheckedIn, releaseSeats, searchTrains,
  secondPassengerConflictTest, verifyTicket,
} from '../lib/api';
import { CheckIcon, ClockIcon, FlaskIcon, ShieldIcon, SparkIcon, XIcon } from '../components/icons';

interface TestResult { name: string; pass: boolean; detail: string }

function runTests(): TestResult[] {
  const results: TestResult[] = [];
  const check = (name: string, fn: () => string) => {
    try {
      results.push({ name, pass: true, detail: fn() });
    } catch (e) {
      results.push({ name, pass: false, detail: (e as Error).message });
    }
  };
  const assert = (cond: boolean, msg: string) => { if (!cond) throw new Error(msg); };

  check('1. Direction search Dhaka to Chattogram finds Suborno', () => {
    const list = searchTrains('Dhaka', 'Chattogram');
    assert(list.some((t) => t.number === '701'), 'Suborno 701 missing');
    return `${list.length} train(s) found`;
  });
  check('2. Reverse route Chattogram to Dhaka excludes Suborno', () => {
    const list = searchTrains('Chattogram', 'Dhaka');
    assert(!list.some((t) => t.number === '701'), 'Reverse direction leaked');
    return 'Direction-aware';
  });
  check('3. Intermediate stops Brahmanbaria to Cumilla', () => {
    const list = searchTrains('Brahmanbaria', 'Cumilla');
    assert(list.length >= 2, 'Intermediate leg not found');
    return `${list.length} train(s) serve this leg`;
  });
  check('4. Fare calculation KA x 2 = ৳1,710', () => {
    const ka = getTrain('cm4train701').coaches[0];
    assert(ka.fare * 2 === 1710, `Got ৳${ka.fare * 2}`);
    return `৳${ka.fare} x 2 = ৳1,710`;
  });
  check('5. Max 4 seats enforced', () => {
    const coach = getTrain('cm4train701').coaches[1];
    const ids = coach.seats.filter((s) => s.status === 'AVAILABLE').slice(0, 5).map((s) => s.id);
    let threw = false;
    try { lockSeats(coach, ids); } catch { threw = true; }
    assert(threw, 'Locking 5 seats did not throw');
    return '5-seat lock rejected';
  });
  check('6. Second-passenger conflict returns 409', () => {
    const coach = getTrain('cm4train709').coaches[1];
    const seat = coach.seats.find((s) => s.status === 'AVAILABLE')!;
    lockSeats(coach, [seat.id]);
    const msg = secondPassengerConflictTest(coach, [seat.id]);
    releaseSeats(coach, [seat.id]);
    assert(msg.startsWith('409 SEAT_CONFLICT'), msg);
    return msg;
  });
  check('7. Expired lock auto-releases', () => {
    const train = getTrain('cm4train761');
    const seat = train.coaches[1].seats.find((s) => s.status === 'AVAILABLE')!;
    seat.status = 'LOCKED';
    seat.lockedBySession = 'someone-else';
    seat.lockedUntil = new Date(Date.now() - 1000).toISOString();
    searchTrains('Dhaka', 'Rajshahi');
    assert((seat.status as string) === 'AVAILABLE', `Seat still ${seat.status}`);
    return 'Expired lock freed on read';
  });
  check('8. Invalid QR code rejected', () => {
    assert(verifyTicket('RLY-00000000') === null, 'Fake code verified');
    return 'RLY-00000000 returns INVALID';
  });
  check('9. BD phone validation', () => {
    assert(isValidBdPhone('01711000000'), 'Valid phone rejected');
    assert(isValidBdPhone('+8801711000000'), 'Valid +880 phone rejected');
    assert(!isValidBdPhone('12345'), 'Invalid phone accepted');
    return '01XXXXXXXXX and +880 formats accepted';
  });
  check('10. Revised ETA with delay', () => {
    assert(addMinutes('12:20', 15) === '12:35', addMinutes('12:20', 15));
    return '12:20 + 15 min = 12:35';
  });
  check('11. Fastest train by duration', () => {
    const list = searchTrains('Dhaka', 'Chattogram');
    const fastest = [...list].sort((a, b) => durationMinutes(a) - durationMinutes(b))[0];
    assert(fastest.number === '701', `Fastest was ${fastest.number}`);
    return `Suborno 701 · ${fastest.duration}`;
  });
  check('12. Seat layout window/aisle types', () => {
    const seats = getTrain('cm4train701').coaches[0].seats;
    const a1 = seats.find((s) => s.seatNumber === 'A1')!;
    const a2 = seats.find((s) => s.seatNumber === 'A2')!;
    assert(a1.type === 'WINDOW' && a2.type === 'AISLE', 'Types wrong');
    return 'A1 window, A2 aisle';
  });
  check('13. Full booking loop + QR verify + check-in', () => {
    const train = getTrain('cm4train717');
    const coach = train.coaches[1];
    const seat = coach.seats.find((s) => s.status === 'AVAILABLE')!;
    lockSeats(coach, [seat.id]);
    const booking = confirmBooking({
      train, coach, seatIds: [seat.id],
      journeyDate: new Date().toISOString().slice(0, 10),
      passengerName: 'QA Tester', passengerPhone: '01711000000',
    });
    assert(/^RLY-[0-9A-F]{8}$/.test(booking.ticketCode), booking.ticketCode);
    assert(verifyTicket(booking.ticketCode)?.ticketCode === booking.ticketCode, 'Verify failed');
    assert(markCheckedIn(booking.ticketCode)?.isCheckedIn === true, 'Check-in failed');
    return `${booking.ticketCode} verified + checked in`;
  });
  check('14. QR decoder runs (blank image = no code)', () => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 120;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, 120, 120);
    assert(decodeImageData(ctx.getImageData(0, 0, 120, 120)) === null, 'Blank decoded');
    return 'jsQR loaded, blank correctly null';
  });

  return results;
}

const PDF_COVERAGE = [
  'Interactive visual coach seat map (AVAILABLE / LOCKED / BOOKED, classes, fare)',
  'Atomic 5-minute seat locking — double-booking prevention with 409 conflict',
  'Smart digital QR boarding pass (printable / downloadable)',
  'Ticket Checker QR validation (camera scan, photo, upload, manual code)',
  'Live route tracker with station timeline, delay and revised ETA',
  'Search with filters (departure time, coach class, price) and sorting',
  'Passenger checkout with countdown timer',
  'Loading / empty / error states, mobile responsive',
  'Two-browser concurrency demo (second-passenger conflict test)',
  '3-minute live demo script below',
];

const PITCH: [string, string, string][] = [
  ['0:00', 'The problem', '“Booking a train seat online should never sell the same seat twice. Watch.” Search Dhaka to Chattogram, open Suborno Express.'],
  ['0:30', 'Atomic lock', 'Coach KA, select A1 + A2. “The moment I continue, these seats lock for 5 minutes — atomically.” Show the countdown.'],
  ['1:00', '409 proof', 'Run the second-passenger conflict test: 409 SEAT_CONFLICT. “That is double-booking prevention, live.”'],
  ['1:30', 'QR pass', 'Checkout name + phone, confirm. QR boarding pass appears, ৳1,710.'],
  ['2:15', 'Gate check', 'Checker: scan the QR for green VALID. Fake code for red INVALID. Mark boarded.'],
  ['2:40', 'Live track', 'Live tracker: Sonar Bangla delayed 15 min, revised ETA, move the train with demo controls. Close: “Search, lock, book, verify, track — one loop.”'],
];

export default function DemoQaPage() {
  const [results, setResults] = useState<TestResult[]>([]);
  const [running, setRunning] = useState(false);
  const passed = results.filter((r) => r.pass).length;
  const allPass = results.length > 0 && passed === results.length;

  const run = () => {
    if (running) return;
    setRunning(true);
    window.setTimeout(() => {
      setResults(runTests());
      setRunning(false);
    }, 500);
  };

  return (
    <div className="stagger space-y-5">
      <section className="card animate-rise">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-navy to-railblue text-white shadow-md shadow-navy/25">
              <FlaskIcon className="h-6 w-6" />
            </span>
            <div>
              <h2 className="text-2xl font-extrabold tracking-tight text-navy">Demo &amp; QA</h2>
              <p className="hint mt-0.5">Runnable end-to-end tests against the mock API layer — same contract shapes as the backend.</p>
            </div>
          </div>
          <button type="button" className="btn-primary min-h-[52px] px-6 shadow-md shadow-signal/25" onClick={run} disabled={running}>
            {running
              ? <><span className="h-5 w-5 animate-spin rounded-full border-[3px] border-white/40 border-t-white" /> Running tests…</>
              : <><SparkIcon className="h-5 w-5" /> Run all tests</>}
          </button>
        </div>

        {results.length === 0 && !running && (
          <div className="mt-5 rounded-2xl border-2 border-dashed border-line2 bg-surface2 px-4 py-8 text-center">
            <ShieldIcon className="mx-auto h-9 w-9 text-railblue" />
            <p className="mt-2 font-extrabold text-navy">14 checks, one tap</p>
            <p className="hint mx-auto mt-1 max-w-md">
              Direction search, fare math, lock limits, 409 conflict, lock expiry, QR verify, phone rules, ETA and the full booking loop.
            </p>
          </div>
        )}

        {results.length > 0 && (
          <div key={`${passed}-${results.length}`}>
            <div className={`animate-pop mt-5 flex flex-wrap items-center gap-4 rounded-3xl p-5 ring-1 ${
              allPass ? 'bg-gradient-to-r from-emerald-600 to-emerald-500 text-white ring-emerald-300' : 'bg-red-50 text-red-700 ring-red-200'}`}>
              <span className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-full ${allPass ? 'bg-white/20 ring-4 ring-white/25' : 'bg-red-100'}`}>
                {allPass ? <CheckIcon className="h-8 w-8" /> : <XIcon className="h-8 w-8" />}
              </span>
              <div className="min-w-[180px] flex-1">
                <p className="text-2xl font-extrabold leading-none">{passed}/{results.length} PASS</p>
                <p className={`mt-1 text-sm font-semibold ${allPass ? 'text-emerald-50' : 'text-red-600'}`}>
                  {allPass ? 'Every contract check is green — ready for the judges.' : 'Some checks failed — details below.'}
                </p>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-black/15 sm:w-48" aria-hidden>
                <div className={`h-full rounded-full transition-all duration-700 ${allPass ? 'bg-white' : 'bg-red-500'}`}
                  style={{ width: `${(passed / results.length) * 100}%` }} />
              </div>
            </div>

            <ul className="stagger mt-3 divide-y divide-line">
              {results.map((r) => (
                <li key={r.name} className="animate-rise flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-xl px-2 py-3 transition hover:bg-surface2">
                  <span className={`inline-flex min-w-[74px] items-center justify-center gap-1 rounded-full px-2.5 py-1 text-xs font-extrabold text-white ${
                    r.pass ? 'bg-emerald-600' : 'bg-red-600'}`}>
                    {r.pass ? <CheckIcon className="h-3.5 w-3.5" /> : <XIcon className="h-3.5 w-3.5" />}
                    {r.pass ? 'PASS' : 'FAIL'}
                  </span>
                  <span className="min-w-0 flex-1 font-bold text-ink">{r.name}</span>
                  <span className="mono w-full break-words pl-[86px] text-[13px] font-semibold text-muted sm:w-auto sm:max-w-[46%] sm:pl-0 sm:text-right">
                    {r.detail}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section className="card animate-rise">
        <h3 className="inline-flex items-center gap-2 text-xl font-extrabold text-navy">
          <ShieldIcon className="h-6 w-6 text-emerald-600" /> PDF feature coverage
        </h3>
        <ul className="stagger mt-4 grid gap-2 sm:grid-cols-2">
          {PDF_COVERAGE.map((item) => (
            <li key={item} className="animate-rise flex items-start gap-2.5 rounded-2xl bg-surface2 px-3.5 py-3 font-semibold text-ink ring-1 ring-line transition hover:ring-emerald-300">
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white">
                <CheckIcon className="h-3 w-3" />
              </span>
              {item}
            </li>
          ))}
        </ul>
      </section>

      <section className="card animate-rise">
        <h3 className="inline-flex items-center gap-2 text-xl font-extrabold text-navy">
          <ClockIcon className="h-6 w-6 text-signal" /> 3-minute pitch script
        </h3>
        <ol className="relative mt-5 space-y-0">
          <span aria-hidden className="absolute bottom-5 left-[27px] top-2 w-0.5 rounded bg-line" />
          {PITCH.map(([time, title, body], i) => (
            <li key={time} className="animate-rise relative flex gap-4 pb-5 last:pb-0">
              <span className="mono z-[1] flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-2xl bg-navy text-sm font-extrabold leading-none text-white shadow-md shadow-navy/25 ring-4 ring-white">
                {time}
                <span className="mt-1 text-[9px] tracking-[.14em] text-blue-300">STEP {i + 1}</span>
              </span>
              <div className="min-w-0 pt-1">
                <p className="font-extrabold text-navy">{title}</p>
                <p className="mt-0.5 font-medium leading-relaxed text-muted">{body}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
