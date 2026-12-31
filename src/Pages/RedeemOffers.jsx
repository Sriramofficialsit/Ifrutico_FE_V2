// Staff + admin counter screen: scan the customer's QR (or type the code), check the booking, redeem it once.
import { useCallback, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import {
  AlertTriangle, Camera, CameraOff, CheckCircle2, Keyboard, Loader2, MapPin, ScanLine, Ticket, Users, XCircle, CalendarDays,
} from 'lucide-react';
import { apiFetch } from '../utils/api';

const rs = (n) => `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const fmtDay = (ymd) => new Date(`${ymd}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
const fmtTime = (d) => new Date(d).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });

// Camera QR scanner: native BarcodeDetector where available, jsQR (loaded on demand) everywhere else
function Scanner({ onCode, paused }) {
  const videoRef = useRef(null);
  const [state, setState] = useState('off'); // off | starting | on | error
  const [err, setErr] = useState('');
  const stopRef = useRef(() => {});
  const pausedRef = useRef(paused);
  useEffect(() => { pausedRef.current = paused; }, [paused]);

  const stop = useCallback(() => { stopRef.current(); stopRef.current = () => {}; setState('off'); }, []);

  const start = async () => {
    setState('starting');
    setErr('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
      const video = videoRef.current;
      video.srcObject = stream;
      await video.play();
      let detector = null;
      if ('BarcodeDetector' in window) {
        try { detector = new window.BarcodeDetector({ formats: ['qr_code'] }); } catch { detector = null; }
      }
      const jsQR = detector ? null : (await import('jsqr')).default;
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      let alive = true;
      let last = '';
      const tick = async () => {
        if (!alive) return;
        if (!pausedRef.current && video.readyState >= 2) {
          let text = '';
          try {
            if (detector) {
              const [hit] = await detector.detect(video);
              text = hit?.rawValue || '';
            } else {
              const w = Math.min(640, video.videoWidth);
              const h = Math.round((video.videoHeight / video.videoWidth) * w);
              canvas.width = w; canvas.height = h;
              ctx.drawImage(video, 0, 0, w, h);
              text = jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'dontInvert' })?.data || '';
            }
          } catch { /* frame not ready */ }
          if (text && text !== last) { last = text; onCode(text); setTimeout(() => { last = ''; }, 4000); }
        }
        setTimeout(tick, 220);
      };
      tick();
      stopRef.current = () => { alive = false; stream.getTracks().forEach((t) => t.stop()); video.srcObject = null; };
      setState('on');
    } catch (e) {
      setState('error');
      setErr(e?.name === 'NotAllowedError' ? 'Camera permission was denied. Allow it in the browser, or type the code below.' : 'No camera available. Type the code below instead.');
    }
  };

  useEffect(() => () => stopRef.current(), []);

  return (
    <div className="relative aspect-[4/3] rounded-2xl overflow-hidden bg-gray-900">
      <video ref={videoRef} playsInline muted className={`absolute inset-0 w-full h-full object-cover ${state === 'on' ? '' : 'hidden'}`} />
      {state === 'on' ? (
        <>
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="w-56 h-56 sm:w-64 sm:h-64 rounded-3xl border-[3px] border-white/90 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
          </div>
          <p className="absolute top-3 inset-x-0 text-center text-white text-sm font-medium drop-shadow">Point the camera at the ticket QR</p>
          <button onClick={stop} className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/90 text-gray-800 text-xs font-semibold"><CameraOff className="w-4 h-4" />Stop</button>
        </>
      ) : (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-center px-6">
          <ScanLine className="w-12 h-12 text-white/40" />
          {err && <p className="text-sm text-orange-200 max-w-xs">{err}</p>}
          <button onClick={start} disabled={state === 'starting'} className="inline-flex items-center gap-2 h-11 px-5 rounded-xl bg-emerald-500 text-white font-semibold text-sm hover:bg-emerald-600 disabled:opacity-60">
            {state === 'starting' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Camera className="w-4 h-4" />}Start camera
          </button>
        </div>
      )}
    </div>
  );
}

function Result({ b, onRedeem, busy, onClear }) {
  const br = b.branch || {};
  const used = Boolean(b.redeemedAt);
  const unpaid = b.status !== 'paid';
  const otherDay = !b.isToday;
  const tone = unpaid || used ? 'red' : otherDay ? 'amber' : 'emerald';
  const head = {
    red: 'bg-red-50 border-red-200 text-red-700',
    amber: 'bg-amber-50 border-amber-200 text-amber-800',
    emerald: 'bg-emerald-50 border-emerald-200 text-emerald-700',
  }[tone];
  const Icon = tone === 'red' ? XCircle : tone === 'amber' ? AlertTriangle : CheckCircle2;
  const title = unpaid ? 'Not paid: do not redeem'
    : used ? `Already redeemed ${fmtTime(b.redeemedAt)}${b.redeemedByName ? ` by ${b.redeemedByName}` : ''}`
    : otherDay ? `Booked for ${fmtDay(b.visitDate)}, not today`
    : 'Valid ticket for today';

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
      <div className={`flex items-center gap-3 px-5 py-4 border-b ${head}`}>
        <Icon className="w-7 h-7 shrink-0" />
        <p className="font-bold">{title}</p>
      </div>
      <div className="p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="font-mono text-lg font-bold tracking-wider text-gray-900">{b.code}</p>
            <p className="text-sm text-gray-500 truncate">{b.offerTitle}</p>
          </div>
          <div className="text-right shrink-0">
            <p className="text-3xl font-extrabold text-gray-900 leading-none flex items-center gap-1.5 justify-end"><Users className="w-6 h-6 text-emerald-600" />{b.people}</p>
            <p className="text-xs text-gray-400 mt-1">{b.people === 1 ? 'person' : 'people'}</p>
          </div>
        </div>
        <dl className="grid grid-cols-2 gap-3 text-sm">
          <div className="rounded-xl bg-gray-50 p-3"><dt className="text-[11px] uppercase tracking-wider text-gray-400 flex items-center gap-1"><CalendarDays className="w-3 h-3" />Visit</dt><dd className={`font-semibold ${otherDay ? 'text-amber-700' : 'text-gray-800'}`}>{b.isToday ? 'Today' : fmtDay(b.visitDate)}</dd></div>
          <div className="rounded-xl bg-gray-50 p-3"><dt className="text-[11px] uppercase tracking-wider text-gray-400 flex items-center gap-1"><MapPin className="w-3 h-3" />Branch</dt><dd className="font-semibold text-gray-800 truncate">{br.name}</dd></div>
          <div className="rounded-xl bg-gray-50 p-3"><dt className="text-[11px] uppercase tracking-wider text-gray-400">Customer</dt><dd className="font-semibold text-gray-800 truncate">{b.customer.name}</dd><dd className="text-xs text-gray-500">{b.customer.mobile}</dd></div>
          <div className="rounded-xl bg-gray-50 p-3"><dt className="text-[11px] uppercase tracking-wider text-gray-400">Paid</dt><dd className="font-semibold text-gray-800">{unpaid ? '—' : rs(b.amount)}</dd></div>
        </dl>
        <div className="flex gap-2">
          <button onClick={onClear} className="h-12 px-4 rounded-xl border border-gray-200 text-sm font-semibold text-gray-600 hover:bg-gray-50">Scan next</button>
          {!unpaid && !used && (
            <button onClick={() => onRedeem(otherDay)} disabled={busy}
              className={`flex-1 h-12 rounded-xl text-white font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-60 ${otherDay ? 'bg-amber-500 hover:bg-amber-600' : 'bg-emerald-500 hover:bg-emerald-600'}`}>
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-5 h-5" />}
              {otherDay ? 'Redeem anyway' : `Redeem for ${b.people} ${b.people === 1 ? 'person' : 'people'}`}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default function RedeemOffers() {
  const [code, setCode] = useState('');
  const [booking, setBooking] = useState(null);
  const [looking, setLooking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [recent, setRecent] = useState([]);

  const loadRecent = () => apiFetch('/offers/redeem/recent').then((r) => setRecent(r.data)).catch(() => {});
  useEffect(() => { loadRecent(); }, []);

  const lookup = useCallback(async (value) => {
    const v = String(value || '').trim();
    if (!v) return;
    setLooking(true);
    try {
      const r = await apiFetch(`/offers/redeem/lookup?q=${encodeURIComponent(v)}`);
      setBooking(r.data);
      navigator.vibrate?.(80);
    } catch (e) {
      toast.error(e.message);
    } finally {
      setLooking(false);
    }
  }, []);

  const redeem = async (otherDay) => {
    if (otherDay && !window.confirm(`This ticket is for ${fmtDay(booking.visitDate)}, not today. Redeem it anyway?`)) return;
    setBusy(true);
    try {
      const r = await apiFetch(`/offers/redeem/${booking._id}`, { method: 'POST', body: { force: otherDay } });
      toast.success(r.message);
      setBooking(r.data);
      loadRecent();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 tracking-tight">Redeem Offer Tickets</h1>
        <p className="text-sm text-gray-500 mt-1">Scan the customer's QR code or type the booking code from their email.</p>
      </div>

      <div className="grid lg:grid-cols-2 gap-6 items-start">
        <div className="space-y-4">
          <Scanner onCode={lookup} paused={Boolean(booking) || looking} />
          <form onSubmit={(e) => { e.preventDefault(); lookup(code); }} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
            <label htmlFor="redeem-code" className="text-sm font-semibold text-gray-700 flex items-center gap-1.5 mb-2"><Keyboard className="w-4 h-4" />Booking code</label>
            <div className="flex gap-2">
              <input id="redeem-code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="FR-XXXX-XXXX" autoComplete="off" spellCheck={false}
                className="flex-1 min-w-0 h-12 px-4 rounded-xl border border-gray-200 font-mono text-lg tracking-wider uppercase outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15" />
              <button type="submit" disabled={looking || !code.trim()} className="h-12 px-5 rounded-xl bg-emerald-500 text-white font-semibold text-sm hover:bg-emerald-600 disabled:opacity-50 inline-flex items-center gap-2">
                {looking && <Loader2 className="w-4 h-4 animate-spin" />}Check
              </button>
            </div>
          </form>
        </div>

        <div className="space-y-4">
          {booking ? (
            <Result b={booking} busy={busy} onRedeem={redeem} onClear={() => { setBooking(null); setCode(''); }} />
          ) : (
            <div className="bg-white rounded-2xl border border-dashed border-gray-200 p-10 text-center">
              <Ticket className="w-10 h-10 mx-auto text-gray-300" />
              <p className="mt-3 font-semibold text-gray-700">Waiting for a ticket</p>
              <p className="text-sm text-gray-400 mt-1">The booking appears here once scanned. Check the date and number of people before redeeming.</p>
            </div>
          )}

          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm">
            <p className="px-5 py-3 border-b border-gray-100 text-sm font-semibold text-gray-700">Redeemed today <span className="text-gray-400 font-normal">· {recent.length}</span></p>
            {recent.length === 0 ? <p className="px-5 py-6 text-sm text-gray-400 text-center">None yet today.</p> : (
              <ul className="divide-y divide-gray-50 max-h-80 overflow-y-auto">
                {recent.map((r) => (
                  <li key={r._id} className="px-5 py-3 flex items-center gap-3 text-sm">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                    <span className="font-mono font-semibold text-gray-800">{r.code}</span>
                    <span className="text-gray-500 truncate flex-1">{r.customer.name} · {r.people} {r.people === 1 ? 'person' : 'people'}</span>
                    <span className="text-xs text-gray-400 shrink-0">{new Date(r.redeemedAt).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
