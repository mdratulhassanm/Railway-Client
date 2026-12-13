import { useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import type { Booking } from '../lib/types';
import { CheckIcon, CopyIcon, DownloadIcon, PrinterIcon, QrIcon, ShieldIcon, TrainIcon } from './icons';

export default function QrPass({ booking }: { booking: Booking }) {
  const passRef = useRef<HTMLDivElement>(null);
  const [copied, setCopied] = useState(false);

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(booking.ticketCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch { /* clipboard blocked; code is visible on the pass */ }
  };

  const downloadPass = () => {
    // Downloadable pass: standalone HTML file with the real QR svg embedded.
    const qrSvg = passRef.current?.querySelector('[data-qr] svg')?.outerHTML ?? '';
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>${booking.ticketCode}</title>
<style>body{font-family:system-ui,sans-serif;display:flex;justify-content:center;padding:32px;background:#edf1f5}
.pass{background:#fff;border-radius:18px;overflow:hidden;max-width:480px;width:100%;text-align:center;box-shadow:0 14px 36px rgba(13,44,75,.18)}
.stripe{height:8px;background:linear-gradient(90deg,#0d2c4b,#1463a6 60%,#d9511a)}
.inner{padding:28px}code{font-size:20px;font-weight:800;letter-spacing:2px}
.pill{display:inline-block;background:#d1fae5;color:#065f46;border-radius:999px;padding:4px 14px;font-weight:800;font-size:12px;letter-spacing:1px}</style></head><body>
<div class="pass"><div class="stripe"></div><div class="inner"><p>DIGITAL BOARDING PASS</p><h2>${booking.train.name} (${booking.train.number})</h2>
<p>${booking.train.origin} to ${booking.train.destination} · ${booking.journeyDate} · ${booking.train.departureTime}</p>
${qrSvg}
<p><code>${booking.ticketCode}</code></p>
<p>${booking.passengerName} · Coach ${booking.coach.code} (${booking.coach.classType}) · Seats ${booking.seatNumbers.join(', ')}</p>
<p>Total fare: ৳${booking.totalFare.toLocaleString()}</p>
<p><span class="pill">${booking.isCheckedIn ? 'CHECKED IN' : 'CONFIRMED'}</span></p></div></div></body></html>`;
    const url = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `boarding-pass-${booking.ticketCode}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const detail = (label: string, value: string) => (
    <p className="min-w-0">
      <span className="block text-[11px] font-extrabold uppercase tracking-[.1em] text-muted">{label}</span>
      <b className="mt-0.5 block break-words text-ink">{value}</b>
    </p>
  );

  return (
    <div className="pass-reveal mx-auto max-w-[900px]" style={{ perspective: '1300px' }}>
      <div ref={passRef}
        className="pass-tilt relative grid overflow-hidden rounded-[22px] border border-line bg-white shadow-card sm:grid-cols-[1.7fr_1fr]"
        onPointerMove={(e) => {
          if (e.pointerType !== 'mouse') return;
          const r = e.currentTarget.getBoundingClientRect();
          const x = (e.clientX - r.left) / r.width - 0.5;
          const y = (e.clientY - r.top) / r.height - 0.5;
          e.currentTarget.style.transform = `rotateY(${(x * 7).toFixed(2)}deg) rotateX(${(-y * 6).toFixed(2)}deg)`;
        }}
        onPointerLeave={(e) => { e.currentTarget.style.transform = ''; }}>
        <span aria-hidden className="absolute inset-x-0 top-0 z-[2] h-2"
          style={{ background: 'linear-gradient(90deg,#081f36 0%,#0d2c4b 34%,#1463a6 68%,#d9511a 100%)' }} />
        {/* Perforation notches at the stub junction */}
        <span aria-hidden className="no-print absolute -top-3 right-[calc(37.04%-12px)] z-[3] hidden h-6 w-6 rounded-full bg-pagebg ring-1 ring-line sm:block" />
        <span aria-hidden className="no-print absolute -bottom-3 right-[calc(37.04%-12px)] z-[3] hidden h-6 w-6 rounded-full bg-pagebg ring-1 ring-line sm:block" />
        <span aria-hidden className="no-print absolute -left-3 top-[calc(100%-190px)] z-[3] h-6 w-6 rounded-full bg-pagebg ring-1 ring-line sm:hidden" />
        <span aria-hidden className="no-print absolute -right-3 top-[calc(100%-190px)] z-[3] h-6 w-6 rounded-full bg-pagebg ring-1 ring-line sm:hidden" />

        <div className="p-6 pt-8 sm:p-8 sm:pt-9">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-navy px-3 py-1.5 text-[11.5px] font-extrabold uppercase tracking-[.1em] text-white">
              <QrIcon className="h-4 w-4" /> QR boarding pass
            </span>
            <span className="mono text-[13.5px] font-bold tracking-wide text-muted">{booking.ticketCode}</span>
            <span className={`ml-auto inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-extrabold tracking-wide ${
              booking.isCheckedIn ? 'bg-amber-100 text-amber-800 ring-1 ring-amber-300' : 'bg-emerald-100 text-emerald-800 ring-1 ring-emerald-300'}`}>
              {booking.isCheckedIn ? <ShieldIcon className="h-3.5 w-3.5" /> : <CheckIcon className="h-3.5 w-3.5" />}
              {booking.isCheckedIn ? 'CHECKED IN' : 'CONFIRMED'}
            </span>
          </div>

          <div className="my-7 grid grid-cols-[minmax(0,auto)_1fr_minmax(0,auto)] items-center gap-3 sm:gap-5">
            <div className="min-w-0">
              <p className="truncate text-[clamp(24px,4.5vw,38px)] font-extrabold leading-none tracking-tight text-navy">{booking.train.origin}</p>
              <p className="mono mt-2 font-bold text-muted">{booking.train.departureTime} · departs</p>
            </div>
            <div className="relative px-1" aria-hidden>
              <div className="border-t-2 border-dashed border-line2" />
              <span className="absolute left-0 top-1/2 h-2 w-2 -translate-y-1/2 rounded-full bg-railblue" />
              <span className="absolute right-0 top-1/2 h-2 w-2 -translate-y-1/2 rounded-full bg-signal" />
              <span className="absolute left-1/2 top-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-signal text-white shadow-md shadow-signal/40 ring-4 ring-signalsoft">
                <TrainIcon className="h-5 w-5" />
              </span>
            </div>
            <div className="min-w-0 text-right">
              <p className="truncate text-[clamp(24px,4.5vw,38px)] font-extrabold leading-none tracking-tight text-navy">{booking.train.destination}</p>
              <p className="mono mt-2 font-bold text-muted">{booking.train.arrivalTime} · arrives</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-x-4 gap-y-4 border-t border-dashed border-line2 pt-5 text-sm sm:grid-cols-3">
            {detail('Passenger', booking.passengerName)}
            {detail('Train', `${booking.train.name} (${booking.train.number})`)}
            {detail('Date', booking.journeyDate)}
            {detail('Coach', `${booking.coach.code} · ${booking.coach.classType}`)}
            {detail('Seats', booking.seatNumbers.join(' · '))}
            {detail('Total fare', `৳${booking.totalFare.toLocaleString()}`)}
          </div>

          <div className="no-print mt-7 flex flex-wrap gap-2">
            <button type="button" className="btn-ghost min-h-[48px]" onClick={copyCode} aria-live="polite">
              {copied ? <><CheckIcon className="h-5 w-5 text-emerald-600" /> Copied</> : <><CopyIcon className="h-5 w-5" /> Copy code</>}
            </button>
            <button type="button" className="btn-ghost min-h-[48px]" onClick={downloadPass}>
              <DownloadIcon className="h-5 w-5" /> Download pass
            </button>
            <button type="button" className="btn-navy min-h-[48px]" onClick={() => window.print()}>
              <PrinterIcon className="h-5 w-5" /> Print pass
            </button>
          </div>
        </div>

        {/* Stub */}
        <div className="relative flex flex-col items-center justify-center border-t-2 border-dashed border-line2 bg-gradient-to-b from-surface2 to-sky2/70 p-6 pt-8 text-center sm:border-l-2 sm:border-t-0 sm:pt-9">
          <div className="relative rounded-2xl bg-white p-3 shadow-cardsm ring-1 ring-line" data-qr>
            <span aria-hidden className="absolute -left-1 -top-1 h-5 w-5 rounded-tl-xl border-l-[3px] border-t-[3px] border-signal" />
            <span aria-hidden className="absolute -right-1 -top-1 h-5 w-5 rounded-tr-xl border-r-[3px] border-t-[3px] border-signal" />
            <span aria-hidden className="absolute -bottom-1 -left-1 h-5 w-5 rounded-bl-xl border-b-[3px] border-l-[3px] border-signal" />
            <span aria-hidden className="absolute -bottom-1 -right-1 h-5 w-5 rounded-br-xl border-b-[3px] border-r-[3px] border-signal" />
            <QRCodeSVG value={booking.ticketCode} size={176} />
          </div>
          <p className="mono mt-4 text-lg font-extrabold tracking-[.16em] text-navy">{booking.ticketCode}</p>
          <p className="hint mt-1 inline-flex items-center gap-1.5">
            <QrIcon className="h-4 w-4" /> Scan at the gate
          </p>
          <p className={`mt-4 inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-extrabold tracking-[.12em] ${
            booking.isCheckedIn ? 'bg-amber-500 text-white' : 'bg-emerald-600 text-white'}`}>
            {booking.isCheckedIn ? <ShieldIcon className="h-4 w-4" /> : <CheckIcon className="h-4 w-4" />}
            {booking.isCheckedIn ? 'CHECKED IN' : 'CONFIRMED'}
          </p>
        </div>
      </div>
    </div>
  );
}
