import type { Coach, Seat, Train } from './types';

// Demo timetable matching the live preview: 12 intercity trains.
// Times/fares are demo data in the frozen API contract shapes.

export const STATIONS = ['Dhaka','Chattogram','Sylhet','Rajshahi','Khulna','Rangpur','Cox’s Bazar','Cumilla','Sreemangal','Ishwardi','Jashore','Bogura'];


const ROW_LETTERS = 'ABCDEFGHIJKL';
function hash(str: string) { let h = 0; for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0; return h; }

// Deterministic seed state: ~30% BOOKED, a few LOCKED by other passengers.
// Suborno 701 coach KA keeps A1+A2 free so the demo script always works.
function makeSeats(trainId: string, coachCode: string, rows: number): Seat[] {
  const seats: Seat[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 1; c <= 4; c++) {
      const seatNumber = `${ROW_LETTERS[r]}${c}`;
      const demoFree = trainId === 'cm4train701' && coachCode === 'KA' && (seatNumber === 'A1' || seatNumber === 'A2');
      const h = hash(`${trainId}|${coachCode}|${seatNumber}`) % 100;
      const status = demoFree ? 'AVAILABLE' : h < 30 ? 'BOOKED' : h < 36 ? 'LOCKED' : 'AVAILABLE';
      seats.push({
        id: `${trainId}_${coachCode.toLowerCase()}-${seatNumber.toLowerCase()}`,
        seatNumber, rowNumber: r + 1, colPosition: c,
        type: c === 1 || c === 4 ? 'WINDOW' : 'AISLE',
        status,
        lockedUntil: status === 'LOCKED' ? new Date(Date.now() + 4 * 60000).toISOString() : null,
        lockedBySession: status === 'LOCKED' ? 'other-passenger' : null,
      });
    }
  }
  return seats;
}

function coaches(trainId: string, base: number): Coach[] {
  return [
    { id: `${trainId}_ka`, code: 'KA', classType: 'Snigdha', fare: Math.round(base * 1.9 / 5) * 5, seats: makeSeats(trainId, 'KA', 10) },
    { id: `${trainId}_kha`, code: 'KHA', classType: 'Shovon Chair', fare: base, seats: makeSeats(trainId, 'KHA', 12) },
    { id: `${trainId}_ga`, code: 'GA', classType: 'AC Berth', fare: Math.round(base * 2.7 / 5) * 5, seats: makeSeats(trainId, 'GA', 8) },
  ];
}

type StopTuple = [string, string, number];
function stops(list: StopTuple[]): Train['routeStops'] {
  return list.map(([stationName, time, distanceKm], i) => ({
    stationName,
    arrivalTime: i === 0 ? null : time,
    departureTime: i === list.length - 1 ? null : time,
    distanceKm, stopOrder: i,
  }));
}

export const TRAINS: Train[] = [
  { id:'cm4train701', name:'Suborno Express', number:'701', origin:'Dhaka', destination:'Chattogram', departureTime:'07:00', arrivalTime:'12:20', duration:'5h 20m', status:'ON_TIME', delayMinutes:0, currentStationIndex:2, routeStops: stops([['Dhaka','07:00',0],['Biman Bandar','07:22',15],['Bhairab Bazar','08:35',83],['Brahmanbaria','09:08',109],['Cumilla','10:05',162],['Laksam','10:42',193],['Feni','11:18',233],['Chattogram','12:20',321]]), coaches: coaches('cm4train701', 450) },
  { id:'cm4train787', name:'Sonar Bangla Express', number:'787', origin:'Dhaka', destination:'Chattogram', departureTime:'07:30', arrivalTime:'12:55', duration:'5h 25m', status:'DELAYED', delayMinutes:15, currentStationIndex:3, routeStops: stops([['Dhaka','07:30',0],['Biman Bandar','07:52',15],['Bhairab Bazar','09:05',83],['Brahmanbaria','09:40',109],['Cumilla','10:38',162],['Laksam','11:15',193],['Feni','11:52',233],['Chattogram','12:55',321]]), coaches: coaches('cm4train787', 450) },
  { id:'cm4train813', name:'Cox’s Bazar Express', number:'813', origin:'Dhaka', destination:'Cox’s Bazar', departureTime:'22:30', arrivalTime:'07:20', duration:'8h 50m', status:'ON_TIME', delayMinutes:0, currentStationIndex:1, routeStops: stops([['Dhaka','22:30',0],['Biman Bandar','22:52',15],['Cumilla','01:10',162],['Feni','02:35',233],['Chattogram','03:50',321],['Dohazari','05:10',367],['Ramu','06:40',441],['Cox’s Bazar','07:20',471]]), coaches: coaches('cm4train813', 745) },
  { id:'cm4train709', name:'Parabat Express', number:'709', origin:'Dhaka', destination:'Sylhet', departureTime:'06:20', arrivalTime:'13:00', duration:'6h 40m', status:'ON_TIME', delayMinutes:0, currentStationIndex:4, routeStops: stops([['Dhaka','06:20',0],['Biman Bandar','06:42',15],['Bhairab Bazar','07:55',83],['Azampur','09:05',140],['Shaistaganj','09:55',180],['Sreemangal','10:45',215],['Kulaura','11:35',260],['Sylhet','13:00',319]]), coaches: coaches('cm4train709', 375) },
  { id:'cm4train717', name:'Jayantika Express', number:'717', origin:'Dhaka', destination:'Sylhet', departureTime:'11:15', arrivalTime:'18:25', duration:'7h 10m', status:'DELAYED', delayMinutes:25, currentStationIndex:2, routeStops: stops([['Dhaka','11:15',0],['Biman Bandar','11:37',15],['Bhairab Bazar','12:50',83],['Azampur','14:05',140],['Shaistaganj','14:58',180],['Sreemangal','15:50',215],['Kulaura','16:45',260],['Sylhet','18:25',319]]), coaches: coaches('cm4train717', 375) },
  { id:'cm4train761', name:'Silk City Express', number:'761', origin:'Dhaka', destination:'Rajshahi', departureTime:'14:40', arrivalTime:'20:20', duration:'5h 40m', status:'ON_TIME', delayMinutes:0, currentStationIndex:3, routeStops: stops([['Dhaka','14:40',0],['Biman Bandar','15:02',15],['Joydebpur','15:25',35],['Bangabandhu Bridge East','16:35',98],['Ishwardi','17:55',178],['Abdulpur','18:35',211],['Rajshahi','20:20',266]]), coaches: coaches('cm4train761', 405) },
  { id:'cm4train769', name:'Dhumketu Express', number:'769', origin:'Dhaka', destination:'Rajshahi', departureTime:'06:00', arrivalTime:'11:40', duration:'5h 40m', status:'ON_TIME', delayMinutes:0, currentStationIndex:5, routeStops: stops([['Dhaka','06:00',0],['Biman Bandar','06:22',15],['Joydebpur','06:45',35],['Bangabandhu Bridge East','07:55',98],['Ishwardi','09:15',178],['Abdulpur','09:55',211],['Rajshahi','11:40',266]]), coaches: coaches('cm4train769', 405) },
  { id:'cm4train763', name:'Chitra Express', number:'763', origin:'Dhaka', destination:'Khulna', departureTime:'19:00', arrivalTime:'04:50', duration:'9h 50m', status:'ON_TIME', delayMinutes:0, currentStationIndex:2, routeStops: stops([['Dhaka','19:00',0],['Biman Bandar','19:22',15],['Bangabandhu Bridge East','20:55',98],['Ishwardi','22:20',178],['Kushtia Court','23:40',233],['Jashore','02:10',338],['Khulna','04:50',404]]), coaches: coaches('cm4train763', 560) },
  { id:'cm4train771', name:'Rangpur Express', number:'771', origin:'Dhaka', destination:'Rangpur', departureTime:'09:10', arrivalTime:'18:30', duration:'9h 20m', status:'DELAYED', delayMinutes:35, currentStationIndex:4, routeStops: stops([['Dhaka','09:10',0],['Biman Bandar','09:32',15],['Bangabandhu Bridge East','11:05',98],['Shahid M Monsur Ali','11:45',127],['Bogura','14:20',229],['Gaibandha','16:05',304],['Rangpur','18:30',372]]), coaches: coaches('cm4train771', 505) },
  { id:'cm4train702', name:'Suborno Express', number:'702', origin:'Chattogram', destination:'Dhaka', departureTime:'15:00', arrivalTime:'20:25', duration:'5h 25m', status:'ON_TIME', delayMinutes:0, currentStationIndex:2, routeStops: stops([['Chattogram','15:00',0],['Feni','16:05',88],['Laksam','16:45',128],['Cumilla','17:25',159],['Brahmanbaria','18:25',212],['Bhairab Bazar','19:00',238],['Biman Bandar','20:02',306],['Dhaka','20:25',321]]), coaches: coaches('cm4train702', 450) },
  { id:'cm4train710', name:'Parabat Express', number:'710', origin:'Sylhet', destination:'Dhaka', departureTime:'15:45', arrivalTime:'22:30', duration:'6h 45m', status:'ON_TIME', delayMinutes:0, currentStationIndex:1, routeStops: stops([['Sylhet','15:45',0],['Kulaura','17:05',59],['Sreemangal','17:55',104],['Shaistaganj','18:45',139],['Azampur','19:35',179],['Bhairab Bazar','20:45',236],['Biman Bandar','22:08',304],['Dhaka','22:30',319]]), coaches: coaches('cm4train710', 375) },
  { id:'cm4train762', name:'Silk City Express', number:'762', origin:'Rajshahi', destination:'Dhaka', departureTime:'07:40', arrivalTime:'13:20', duration:'5h 40m', status:'ON_TIME', delayMinutes:0, currentStationIndex:3, routeStops: stops([['Rajshahi','07:40',0],['Abdulpur','09:05',55],['Ishwardi','09:50',88],['Bangabandhu Bridge East','11:10',168],['Joydebpur','12:35',231],['Biman Bandar','12:58',251],['Dhaka','13:20',266]]), coaches: coaches('cm4train762', 405) },
];
