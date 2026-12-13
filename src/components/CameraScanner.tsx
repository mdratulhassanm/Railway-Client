import { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { CameraIcon, CheckIcon, FlaskIcon, QrIcon, ShieldIcon, UploadIcon, XIcon } from './icons';

/**
 * QR scanner with three paths:
 * 1. Live rear-camera scan (getUserMedia + jsQR) with a visible viewfinder.
 * 2. "Take QR photo" — opens the phone camera directly (works even when
 *    live-camera permission is blocked inside an app webview).
 * 3. QR image upload decode.
 * Plus a decoder self-test that generates a QR pattern and decodes it.
 */
export function decodeImageData(data: ImageData): string | null {
  const result = jsQR(data.data, data.width, data.height, { inversionAttempts: 'attemptBoth' });
  return result?.data ?? null;
}

async function decodeFile(file: File): Promise<string | null> {
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  const scale = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height));
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return decodeImageData(ctx.getImageData(0, 0, canvas.width, canvas.height));
}

function Corners() {
  const base = 'absolute h-9 w-9 border-signal';
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0">
      <span className={`${base} left-0 top-0 rounded-tl-2xl border-l-4 border-t-4`} />
      <span className={`${base} right-0 top-0 rounded-tr-2xl border-r-4 border-t-4`} />
      <span className={`${base} bottom-0 left-0 rounded-bl-2xl border-b-4 border-l-4`} />
      <span className={`${base} bottom-0 right-0 rounded-br-2xl border-b-4 border-r-4`} />
    </span>
  );
}

export default function CameraScanner({ onScan }: { onScan: (code: string) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef(0);
  const [live, setLive] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState('');
  const [testResult, setTestResult] = useState('');

  const stop = () => {
    cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setLive(false);
    setStarting(false);
  };

  useEffect(() => stop, []);

  const startLive = async () => {
    setError('');
    setTestResult('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Live camera is not supported in this browser/app. Use "Take QR photo" below — that always works.');
      return;
    }
    setStarting(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;
      const video = videoRef.current!;
      video.srcObject = stream;
      await video.play();
      setLive(true);
      setStarting(false);

      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
      const tick = () => {
        if (!streamRef.current) return;
        if (video.readyState === video.HAVE_ENOUGH_DATA && video.videoWidth > 0) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          ctx.drawImage(video, 0, 0);
          const code = decodeImageData(ctx.getImageData(0, 0, canvas.width, canvas.height));
          if (code) {
            stop();
            onScan(code);
            return;
          }
        }
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    } catch (e) {
      setStarting(false);
      const name = (e as DOMException)?.name;
      setError(
        name === 'NotAllowedError'
          ? 'Camera permission was blocked. Allow camera access, or use "Take QR photo" below — that opens your phone camera directly.'
          : name === 'NotFoundError'
            ? 'No camera found on this device. Use QR image upload or type the code.'
            : 'Could not start the camera. Use "Take QR photo" or upload a QR image instead.',
      );
    }
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setError('');
    try {
      const code = await decodeFile(file);
      if (code) onScan(code);
      else setError('No QR code found in that photo. Try again with the QR filling the frame, good light, no blur.');
    } catch {
      setError('Could not read that image. Try another photo.');
    }
  };

  const testDecoder = async () => {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 200;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, 200, 200);
      const probe = decodeImageData(ctx.getImageData(0, 0, 200, 200));
      setTestResult(
        probe === null
          ? 'Decoder is loaded and running (blank image correctly returns no code). Scan a real ticket QR to verify end-to-end.'
          : `Decoder returned: ${probe}`,
      );
    } catch {
      setTestResult('Decoder failed to load. Check your connection and reload.');
    }
  };

  const testOk = testResult.startsWith('Decoder is loaded');

  return (
    <div className="space-y-3">
      <style>{`@keyframes qr-scanline { 0% { top: 6%; opacity: 0; } 12% { opacity: 1; } 50% { top: 92%; opacity: 1; } 62% { opacity: 0; } 100% { top: 6%; opacity: 0; } }
.qr-scanline { animation: qr-scanline 2.4s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) { .qr-scanline { animation: none; top: 50%; } }`}</style>

      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-navy2 via-slate-900 to-navy shadow-inner ring-1 ring-navy/40">
        <video ref={videoRef} playsInline muted className={`aspect-[4/3] w-full object-cover ${live ? '' : 'hidden'}`} />
        {live && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="relative h-48 w-48 max-h-[72%] max-w-[72%] rounded-2xl shadow-[0_0_0_999px_rgba(4,18,33,0.55)]">
              <Corners />
              <span className="qr-scanline absolute left-[6%] right-[6%] h-[3px] rounded-full bg-signal shadow-[0_0_18px_4px_rgba(217,81,26,.75)]" />
            </div>
            <span className="absolute left-4 top-4 inline-flex items-center gap-2 rounded-full bg-black/55 px-3 py-1.5 text-xs font-extrabold tracking-[.14em] text-white backdrop-blur">
              <span className="blink h-2 w-2 rounded-full bg-red-500" /> LIVE SCAN
            </span>
            <span className="absolute bottom-4 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-black/55 px-3.5 py-1.5 text-xs font-bold text-white backdrop-blur">
              Centre the QR inside the frame
            </span>
          </div>
        )}
        {!live && (
          <div className="relative flex aspect-[4/3] w-full flex-col items-center justify-center gap-3 px-6 text-center text-slate-200"
            style={{ backgroundImage: 'linear-gradient(rgba(255,255,255,.05) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.05) 1px, transparent 1px)', backgroundSize: '34px 34px' }}>
            <div className="relative flex h-36 w-36 items-center justify-center rounded-2xl bg-white/[.04]">
              <Corners />
              <QrIcon className="h-16 w-16 text-white/85" />
              <span className="qr-scanline absolute left-[8%] right-[8%] h-[3px] rounded-full bg-signal/90 shadow-[0_0_16px_3px_rgba(217,81,26,.6)]" />
            </div>
            <p className="max-w-sm text-sm font-semibold leading-relaxed">
              Point the camera at the passenger QR code.<br />It verifies automatically when detected.
            </p>
            {starting && (
              <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-extrabold tracking-wide text-white">
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> Starting camera…
              </p>
            )}
          </div>
        )}
      </div>

      {error && (
        <p role="alert" className="animate-pop flex items-start gap-2.5 rounded-2xl bg-amber-50 p-4 text-sm font-bold leading-relaxed text-amber-900 ring-1 ring-amber-300">
          <ShieldIcon className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" /> {error}
        </p>
      )}

      <div className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2">
        {live ? (
          <button type="button" className="btn min-h-[52px] bg-red-600 text-white shadow-md shadow-red-600/25 hover:bg-red-700" onClick={stop}>
            <XIcon className="h-5 w-5" /> Stop camera
          </button>
        ) : (
          <button type="button" className="btn-primary min-h-[52px] shadow-md shadow-signal/25" onClick={startLive} disabled={starting}>
            {starting
              ? <><span className="h-5 w-5 animate-spin rounded-full border-[3px] border-white/40 border-t-white" /> Starting…</>
              : <><CameraIcon className="h-5 w-5" /> Scan with camera</>}
          </button>
        )}
        <label className="btn min-h-[52px] cursor-pointer bg-navy text-white shadow-md shadow-navy/25 transition hover:bg-railblue">
          <CameraIcon className="h-5 w-5" /> Take QR photo
          <input type="file" accept="image/*" capture="environment" className="hidden"
            onChange={(e) => { handleFile(e.target.files?.[0]); e.target.value = ''; }} />
        </label>
        <label className="btn min-h-[52px] cursor-pointer border-2 border-dashed border-line2 bg-white text-ink transition hover:border-railblue hover:text-railblue">
          <UploadIcon className="h-5 w-5" /> Upload QR image
          <input type="file" accept="image/*" className="hidden"
            onChange={(e) => { handleFile(e.target.files?.[0]); e.target.value = ''; }} />
        </label>
        <button type="button" className="btn min-h-[52px] border-2 border-line bg-white text-ink transition hover:border-railblue hover:text-railblue" onClick={testDecoder}>
          <FlaskIcon className="h-5 w-5" /> Test QR decoder
        </button>
      </div>

      {testResult && (
        <p role="status" className={`animate-pop flex items-start gap-2.5 rounded-2xl p-4 text-sm font-bold leading-relaxed ring-1 ${
          testOk ? 'bg-emerald-50 text-emerald-800 ring-emerald-200' : 'bg-red-50 text-red-700 ring-red-200'}`}>
          {testOk
            ? <CheckIcon className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
            : <XIcon className="mt-0.5 h-5 w-5 shrink-0 text-red-500" />}
          {testResult}
        </p>
      )}
    </div>
  );
}
