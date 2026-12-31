// Public ticket for a paid offer booking (opened from the email or right after payment). The QR is what staff scan.
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import QRCode from 'qrcode';
import { CalendarDays, CheckCircle2, Clock, Loader2, MapPin, Navigation, Phone, Ticket, Users } from 'lucide-react';
import { apiFetch } from '../utils/api';
import PublicHeader from '../Components/PublicHeader';
import { fmtDay, rs } from '../utils/offers';

export default function OfferTicket() {
  const { token } = useParams();
  const [t, setT] = useState(null);
  const [error, setError] = useState('');
  const [qr, setQr] = useState('');

  useEffect(() => {
    let alive = true;
    let tries = 0;
    let timer;
    const load = () =>
      apiFetch(`/offers/public/ticket/${token}`)
        .then((res) => {
          if (!alive) return;
          setT(res.data);
          // Payment confirmations can lag a few seconds behind Checkout; keep checking for up to ~1 minute
          if (res.data.status === 'pending' && ++tries < 15) timer = setTimeout(load, 4000);
        })
        .catch((e) => alive && setError(e.message));
    load();
    return () => { alive = false; clearTimeout(timer); };
  }, [token]);

  useEffect(() => {
    QRCode.toDataURL(`${window.location.origin}/offer-ticket/${token}`, { width: 560, margin: 1, color: { dark: '#1E3932', light: '#FFFFFF' } })
      .then(setQr).catch(() => {});
  }, [token]);

  if (error) {
    return (
      <div className="min-h-screen bg-[#FBF8F1]"><PublicHeader />
        <div className="max-w-md mx-auto px-6 py-24 text-center">
          <Ticket className="w-12 h-12 mx-auto text-[#C9BFA8]" />
          <h1 className="mt-4 text-2xl font-bold text-[#1E3932]">Ticket not found</h1>
          <p className="mt-2 text-gray-600">Please use the link from your confirmation email.</p>
        </div>
      </div>
    );
  }
  if (!t) return <div className="min-h-screen bg-[#FBF8F1] flex items-center justify-center"><Loader2 className="w-8 h-8 animate-spin text-[#3F7D1F]" /></div>;

  const b = t.branch || {};
  const pending = t.status === 'pending';
  const used = Boolean(t.redeemedAt);

  return (
    <div className="min-h-screen bg-[#FBF8F1] text-[#1E3932]">
      <Helmet><title>{`Ticket ${t.code} | Ifrutico`}</title><meta name="robots" content="noindex" /></Helmet>
      <PublicHeader><Link to="/" className="text-sm font-semibold text-[#1E3932]/70 hover:text-[#1E3932]">ifrutico.com</Link></PublicHeader>

      <main className="max-w-md mx-auto px-4 py-8 sm:py-12">
        {pending ? (
          <div className="rounded-3xl bg-white border border-[#E8E1D0] p-8 text-center">
            <Loader2 className="w-10 h-10 mx-auto animate-spin text-[#3F7D1F]" />
            <h1 className="mt-4 text-xl font-bold">Confirming your payment…</h1>
            <p className="mt-2 text-sm text-gray-600">This usually takes a few seconds. If you did not complete the payment, no money was taken. Booking <span className="font-mono">{t.code}</span>.</p>
            <Link to="/" className="mt-6 inline-flex h-11 px-5 items-center rounded-full border border-[#DCD3BF] font-semibold text-sm">Back to home</Link>
          </div>
        ) : (
          <article className="relative rounded-[28px] bg-white border border-[#E8E1D0] shadow-xl shadow-[#1E3932]/10 overflow-hidden">
            <div className="bg-[#1E3932] text-white px-6 pt-6 pb-8">
              <p className={`inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.18em] ${used ? 'text-white/60' : 'text-amber-300'}`}>
                <CheckCircle2 size={14} /> {used ? 'Ticket used' : 'Booking confirmed'}
              </p>
              <h1 className="mt-2 font-outfit text-2xl font-extrabold leading-tight">{t.offerTitle}</h1>
              <p className="mt-1 text-sm text-white/70">For {t.customer.name}</p>
            </div>

            {/* QR */}
            <div className="relative -mt-4 mx-5 rounded-2xl bg-white border border-[#EFE9DC] p-5 text-center">
              <div className={`relative mx-auto w-56 h-56 ${used ? 'opacity-25 grayscale' : ''}`}>
                {qr ? <img src={qr} alt={`QR code for booking ${t.code}`} className="w-full h-full" /> : <div className="w-full h-full bg-gray-100 rounded-xl animate-pulse" />}
              </div>
              {used && (
                <span className="absolute left-1/2 top-[42%] -translate-x-1/2 -translate-y-1/2 -rotate-12 px-4 py-1.5 rounded-lg border-4 border-red-500 text-red-600 font-extrabold text-xl tracking-widest bg-white/80">REDEEMED</span>
              )}
              <p className="mt-3 font-mono text-xl font-bold tracking-[0.2em]">{t.code}</p>
              <p className="text-xs text-gray-500 mt-1">{used ? `Used on ${new Date(t.redeemedAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}` : 'Show this at the counter'}</p>
            </div>

            {/* Ticket tear line */}
            <div className="relative my-5 h-0 border-t-2 border-dashed border-[#E8E1D0]">
              <span className="absolute -left-3 -top-3 w-6 h-6 rounded-full bg-[#FBF8F1] border border-[#E8E1D0]" />
              <span className="absolute -right-3 -top-3 w-6 h-6 rounded-full bg-[#FBF8F1] border border-[#E8E1D0]" />
            </div>

            <dl className="px-6 pb-6 grid grid-cols-2 gap-x-4 gap-y-4 text-sm">
              <div className="col-span-2 flex gap-3">
                <CalendarDays size={18} className="text-[#3F7D1F] shrink-0 mt-0.5" />
                <div><dt className="text-[11px] uppercase tracking-wider text-gray-500 font-semibold">Visit date</dt>
                  <dd className="font-bold">{fmtDay(t.visitDate, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</dd></div>
              </div>
              <div className="col-span-2 flex gap-3">
                <MapPin size={18} className="text-[#3F7D1F] shrink-0 mt-0.5" />
                <div className="min-w-0"><dt className="text-[11px] uppercase tracking-wider text-gray-500 font-semibold">Branch</dt>
                  <dd className="font-bold">{b.name}</dd>
                  <dd className="text-gray-600 text-xs mt-0.5">{b.address || [b.area, b.city].filter(Boolean).join(', ')}</dd>
                  {b.hours && <dd className="text-gray-500 text-xs mt-1 flex items-center gap-1"><Clock size={12} /> {b.hours}</dd>}
                </div>
              </div>
              <div className="flex gap-3">
                <Users size={18} className="text-[#3F7D1F] shrink-0 mt-0.5" />
                <div><dt className="text-[11px] uppercase tracking-wider text-gray-500 font-semibold">People</dt><dd className="font-bold">{t.people}</dd></div>
              </div>
              <div className="flex gap-3">
                <Ticket size={18} className="text-[#3F7D1F] shrink-0 mt-0.5" />
                <div><dt className="text-[11px] uppercase tracking-wider text-gray-500 font-semibold">Total paid</dt><dd className="font-bold">{rs(t.amount)}</dd></div>
              </div>
              {t.paymentId && (
                <div className="col-span-2 text-xs text-gray-500">Payment ID <span className="font-mono">{t.paymentId}</span></div>
              )}
            </dl>

            {(b.mapLink || b.phone) && (
              <div className="px-6 pb-6 flex gap-2">
                {b.mapLink && <a href={b.mapLink} target="_blank" rel="noreferrer" className="flex-1 h-11 rounded-xl bg-[#1E3932] text-white font-semibold text-sm flex items-center justify-center gap-2"><Navigation size={16} /> Directions</a>}
                {b.phone && <a href={`tel:${b.phone}`} className="flex-1 h-11 rounded-xl border border-[#DCD3BF] font-semibold text-sm flex items-center justify-center gap-2"><Phone size={16} /> Call branch</a>}
              </div>
            )}
          </article>
        )}
        {!pending && <p className="mt-5 text-center text-xs text-gray-500">A copy of this ticket was emailed to {t.customer.email}. Keep the QR private: it can be used once.</p>}
      </main>
    </div>
  );
}
