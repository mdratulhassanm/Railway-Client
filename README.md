# Railway Ticket Frontend (React)

Advanced Railway Ticket Management System — complete frontend in clean,
separate React + TypeScript files. Navy / rail-blue / signal-orange
official ticketing theme, mobile responsive.

## Run

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # production build (type-check + Vite)
npm run preview  # preview the production build
```

No backend needed to demo: the app runs on a mock API layer
(`src/lib/api.ts`) that mirrors the frozen contract in `requirements.md`
exactly (success/error envelope, seat lock, RLY- ticket codes).
To connect the real Express/Prisma backend, set `VITE_API_URL`
(see `.env.example`) and swap each mock function body for a `fetch` call —
the shapes already match.

## Features

- **Home + 3D train** — interactive Three.js evening Dhaka-station scene:
  locomotive with headlight, KA/KHA/GA coaches with lit windows, platform,
  canopy, signal; drag to rotate, auto-rotate, coach chips fly the camera
  to that coach, reset view, WebGL fallback message.
- **Search** — direction-aware station search (intermediate stops work),
  filters (departure time, class, max fare, on-time only), sorting
  (earliest / fastest / lowest fare), Fastest & Lowest-fare badges,
  all-stops tables, live delay strip, skeleton / empty / error states.
- **Seat booking** — journey banner, clickable train rake coach selector,
  coach-interior seat map (doors, windows, cushion seats, aisle),
  quick pick (best pair, 2 windows), window/aisle filter, picked-seat
  cards, fare breakdown, sticky mobile lock bar, refresh, max 4 seats,
  3D perspective toggle.
- **Atomic 5-minute seat lock** — countdown from server `lockedUntil`,
  lock expiry handling, release on back, and a runnable
  second-passenger **409 SEAT_CONFLICT** test proving no double-booking.
- **Checkout** — validated passenger name, Bangladeshi phone, optional email.
- **QR boarding pass** — `qrcode.react`, `RLY-XXXXXXXX` code, print,
  downloadable pass file, copy-code button, hover tilt.
- **Ticket Checker** — live rear-camera QR scan (`getUserMedia` + `jsqr`)
  with viewfinder, **Take QR photo** fallback (opens phone camera directly),
  QR image upload decode, permission error messages, decoder self-test,
  manual code entry, valid/invalid result, mark boarded.
- **Live tracker** — station timeline (completed / current / upcoming),
  delay banner, revised ETAs, demo controls to move the train and
  change the delay during the pitch.
- **Demo & QA** — 14 runnable end-to-end tests with PASS/FAIL, PDF feature
  coverage list, timed 3-minute pitch script.
- **API Contract** — frozen endpoints, priority, envelope examples, core rules.

## Project structure

```
src/
  App.tsx                 # shell, navigation, booking flow state
  main.tsx
  index.css               # Tailwind + theme classes
  lib/
    types.ts              # API contract types
    data.ts               # demo trains/coaches/seats seed
    api.ts                # mock API layer (lock, booking, verify, QA helpers)
  components/
    Train3D.tsx           # Three.js 3D train scene
    CameraScanner.tsx     # camera QR scan + photo/upload decode (jsqr)
    SeatGrid.tsx          # coach-interior seat map
    TrainCard.tsx         # train result card
    QrPass.tsx            # QR boarding pass
  pages/
    SearchPage.tsx        # hero, 3D, filters, results
    SeatMapPage.tsx       # seat booking
    CheckoutPage.tsx      # checkout + lock countdown
    CheckerPage.tsx       # ticket verification
    LiveStatusPage.tsx    # live tracker + demo controls
    DemoQaPage.tsx        # runnable tests, coverage, pitch script
    ApiPage.tsx           # API contract
```

## Tech

React 18 · Vite · TypeScript · Tailwind CSS · Three.js · jsQR · qrcode.react

Demo timetable/fares are sample data, not the real Bangladesh Railway schedule.

## Why this wins the demo (for judges)

- **The double-booking proof is runnable live**: lock seats, then hit the
  second-passenger test on the checkout screen — the API answers
  `409 SEAT_CONFLICT` in front of the judges.
- **A real product feel**: premium design system (Libre Franklin, navy /
  rail-blue / signal-orange), inline SVG iconography, motion with
  `prefers-reduced-motion` support, glass header, animated seat selection,
  countdown urgency states, boarding-pass reveal.
- **Interactive 3D Dhaka station** (Three.js): dusk sky shader, stars, moon,
  catenary wires, signals, canopy lamps, detailed locomotive with volumetric
  headlight — drag to rotate, coach chips fly the camera to KA/KHA/GA.
- **Gate-ready verification**: live camera QR scan with photo fallback,
  seeded demo ticket `RLY-8F92A1C4` for instant checker demo.
- **Self-testing**: Demo & QA tab runs 14 end-to-end tests in the browser.

## 3-minute demo flow

1. Home: rotate the 3D train, tap Coach KA chip (camera flies to it).
2. Search Dhaka → Chattogram, open Suborno Express 701, coach KA.
3. Quick-pick best pair (A1 + A2, ৳1,710), lock seats — 5:00 countdown.
4. Checkout: run the second-passenger test → 409 SEAT_CONFLICT. Confirm.
5. QR boarding pass appears; open Checker, scan/enter the code → VALID,
   mark boarded. Try a fake code → INVALID.
6. Live tracker: advance the train, add delay, show revised ETAs.
7. Demo & QA tab: run all tests → PASS. API tab: contract ready for backend.

## Screenshots

> Add screenshots here before submission (home 3D hero, seat map,
> boarding pass, checker verdict, live tracker).
>
> `docs/screenshots/home.png` · `docs/screenshots/seat-map.png` ·
> `docs/screenshots/boarding-pass.png` · `docs/screenshots/checker.png`
