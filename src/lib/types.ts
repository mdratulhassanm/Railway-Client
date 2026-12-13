// API contract types — mirrors requirements.md exactly.
export type SeatStatus = 'AVAILABLE' | 'LOCKED' | 'BOOKED';
export type TrainStatus = 'ON_TIME' | 'DELAYED' | 'DEPARTED' | 'ARRIVED';

export interface RouteStop {
  stationName: string;
  arrivalTime: string | null;
  departureTime: string | null;
  stopOrder: number;
  distanceKm: number;
}

export interface Seat {
  id: string;
  seatNumber: string;
  rowNumber: number;
  colPosition: number; // 1..4, aisle after 2
  type: 'WINDOW' | 'AISLE';
  status: SeatStatus;
  lockedUntil: string | null;
  lockedBySession: string | null;
}

export interface Coach {
  id: string;
  code: string; // KA, KHA, GA
  classType: string; // Shovon Chair, Snigdha, AC Berth
  fare: number; // BDT
  seats: Seat[];
}

export interface Train {
  id: string;
  name: string;
  number: string;
  origin: string;
  destination: string;
  departureTime: string;
  arrivalTime: string;
  duration: string;
  status: TrainStatus;
  delayMinutes: number;
  currentStationIndex: number;
  routeStops: RouteStop[];
  coaches: Coach[];
}

export interface Booking {
  id: string;
  ticketCode: string; // RLY-XXXXXXXX
  journeyDate: string;
  passengerName: string;
  passengerPhone: string;
  passengerEmail?: string;
  train: Train;
  coach: Coach;
  seatNumbers: string[];
  totalFare: number;
  isCheckedIn: boolean;
  createdAt: string;
}

export interface ApiOk<T> { success: true; data: T }
export interface ApiErr { success: false; error: { code: string; message: string } }
