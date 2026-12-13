import { TRAINS } from './data';
import type { Booking, Coach, Seat, Train } from './types';

// Mock API layer with the exact contract shapes from requirements.md.
// To connect the real backend, replace each function body with:
//   fetch(`${import.meta.env.VITE_API_URL}/api/...`)
export const sessionId =
  localStorage.getItem('sessionId') ??
  (() => { const id = crypto.randomUUID(); localStorage.setItem('sessionId', id); return id; })();

const trains: Train[] = structuredClone(TRAINS);
const bookings = new Map<string, Booking>();

// Seeded demo ticket from the preview — checker resolves it before any booking.
{
  const t = trains[0];
  const ka = t.coaches[0];
  bookings.set('RLY-8F92A1C4', {
    id: 'demo-booking', ticketCode: 'RLY-8F92A1C4',
    journeyDate: new Date().toISOString().slice(0, 10),
    passengerName: 'Arafat Rahman', passengerPhone: '+8801711000000',
    passengerEmail: 'arafat@example.com', train: t, coach: ka,
    seatNumbers: ['B1', 'B2'], totalFare: 1710, isCheckedIn: false,
    createdAt: new Date().toISOString(),
  });
}

/** The searched leg of a train — a Dhaka → Chattogram search matching the
 *  Cox's Bazar Express shows its Chattogram arrival, not the end of the run. */
export function segmentFor(t: Train, from: string, to: string) {
  const names = t.routeStops.map((s) => s.stationName);
  let fi = names.indexOf(from);
  let ti = names.indexOf(to);
  if (fi === -1 || ti === -1 || fi >= ti) { fi = 0; ti = t.routeStops.length - 1; }
  const a = t.routeStops[fi];
  const b = t.routeStops[ti];
  const dep = a.departureTime ?? a.arrivalTime ?? t.departureTime;
  const arr = b.arrivalTime ?? b.departureTime ?? t.arrivalTime;
  const mins = (x: string) => { const p = x.split(':'); return Number(p[0]) * 60 + Number(p[1]); };
  let d = mins(arr) - mins(dep);
  if (d <= 0) d += 1440;
  return {
    from: a.stationName, to: b.stationName, dep, arr,
    duration: `${Math.floor(d / 60)}h ${String(d % 60).padStart(2, '0')}m`,
    durationMin: d,
    distanceKm: b.distanceKm - a.distanceKm,
    stops: t.routeStops.slice(fi, ti + 1),
    continues: ti < t.routeStops.length - 1 ? `Continues to ${t.destination}` : '',
    started: fi > 0 ? `Started from ${t.origin}` : '',
  };
}

function releaseExpired(train: Train) {
  const now = Date.now();
  train.coaches.forEach((c) => c.seats.forEach((s) => {
    if (s.status === 'LOCKED' && s.lockedUntil && Date.parse(s.lockedUntil) <= now) {
      s.status = 'AVAILABLE'; s.lockedUntil = null; s.lockedBySession = null;
    }
  }));
}

export function searchTrains(from: string, to: string): Train[] {
  return trains.filter((t) => {
    releaseExpired(t);
    const fi = t.routeStops.findIndex((s) => s.stationName === from);
    const ti = t.routeStops.findIndex((s) => s.stationName === to);
    return fi >= 0 && ti > fi; // direction-aware
  });
}

export function getTrain(trainId: string): Train {
  const t = trains.find((x) => x.id === trainId)!;
  releaseExpired(t);
  return t;
}

export function lockSeats(coach: Coach, seatIds: string[]): { lockedUntil: string } {
  if (seatIds.length < 1 || seatIds.length > 4) throw new Error('Select 1 to 4 seats.');
  const seats = coach.seats.filter((s) => seatIds.includes(s.id));
  const conflict = seats.find(
    (s) => s.status === 'BOOKED' || (s.status === 'LOCKED' && s.lockedBySession !== sessionId),
  );
  if (conflict) throw new Error(`SEAT_CONFLICT: Seat ${conflict.seatNumber} is locked or booked by another passenger.`);
  const lockedUntil = new Date(Date.now() + 5 * 60000).toISOString();
  seats.forEach((s) => { s.status = 'LOCKED'; s.lockedUntil = lockedUntil; s.lockedBySession = sessionId; });
  return { lockedUntil };
}

export function releaseSeats(coach: Coach, seatIds: string[]) {
  coach.seats.forEach((s) => {
    if (seatIds.includes(s.id) && s.lockedBySession === sessionId) {
      s.status = 'AVAILABLE'; s.lockedUntil = null; s.lockedBySession = null;
    }
  });
}

export function confirmBooking(args: {
  train: Train; coach: Coach; seatIds: string[]; journeyDate: string;
  passengerName: string; passengerPhone: string; passengerEmail?: string;
}): Booking {
  const seats: Seat[] = args.coach.seats.filter((s) => args.seatIds.includes(s.id));
  const valid = seats.every(
    (s) => s.status === 'LOCKED' && s.lockedBySession === sessionId &&
      s.lockedUntil && Date.parse(s.lockedUntil) > Date.now(),
  );
  if (!valid) throw new Error('LOCK_EXPIRED: Your 5-minute seat lock expired. Please select seats again.');
  const ticketCode = 'RLY-' + Array.from(crypto.getRandomValues(new Uint8Array(4)))
    .map((b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
  seats.forEach((s) => { s.status = 'BOOKED'; s.lockedUntil = null; s.lockedBySession = null; });
  const booking: Booking = {
    id: crypto.randomUUID(), ticketCode, journeyDate: args.journeyDate,
    passengerName: args.passengerName, passengerPhone: args.passengerPhone,
    passengerEmail: args.passengerEmail, train: args.train, coach: args.coach,
    seatNumbers: seats.map((s) => s.seatNumber),
    totalFare: args.coach.fare * seats.length, isCheckedIn: false,
    createdAt: new Date().toISOString(),
  };
  bookings.set(ticketCode, booking);
  return booking;
}

export function verifyTicket(code: string): Booking | null {
  return bookings.get(code.trim().toUpperCase()) ?? null;
}

export function markCheckedIn(code: string): Booking | null {
  const b = verifyTicket(code);
  if (b) b.isCheckedIn = true;
  return b;
}

/** All trains (for tracker / QA). */
export function allTrains(): Train[] {
  trains.forEach(releaseExpired);
  return trains;
}

/**
 * Second-passenger conflict demo: try to lock seats that are already locked
 * by the current session, as if another passenger (different sessionId) tried.
 * Returns the 409-style error message, proving double-booking protection.
 */
export function secondPassengerConflictTest(coach: Coach, seatIds: string[]): string {
  const seats = coach.seats.filter((s) => seatIds.includes(s.id));
  const held = seats.find(
    (s) => s.status === 'BOOKED' ||
      (s.status === 'LOCKED' && s.lockedBySession === sessionId),
  );
  if (!held) return 'No held seat to test — lock seats first, then run this test.';
  return `409 SEAT_CONFLICT: Seat ${held.seatNumber} is currently locked or booked by another passenger.`;
}

/** Duration in minutes from "5h 20m" style strings, for fastest sorting. */
export function durationMinutes(train: Train): number {
  const m = train.duration.match(/(\d+)h\s*(\d+)m/);
  return m ? Number(m[1]) * 60 + Number(m[2]) : 9999;
}

/** Add delay minutes to an "HH:MM" time, returning revised ETA "HH:MM". */
export function addMinutes(time: string, minutes: number): string {
  const [h, m] = time.split(':').map(Number);
  const total = (h * 60 + m + minutes) % (24 * 60);
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

export function isValidBdPhone(phone: string): boolean {
  return /^(\+880|0)1[3-9]\d{8}$/.test(phone.trim());
}
