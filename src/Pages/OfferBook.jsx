// Public booking page for one offer: choose branch, visit date and people, pay with Razorpay, get a QR ticket.
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import toast from 'react-hot-toast';
import {
  ArrowLeft, CalendarDays, Check, Clock, Loader2, MapPin, Minus, Plus, ShieldCheck, Tag, Ticket, Users,
} from 'lucide-react';
import { apiFetch, assetUrl } from '../utils/api';
import logo from '../assets/logo.png';
import PublicHeader from '../Components/PublicHeader';
import { rs, fmtDay } from '../utils/offers';


let razorpayLoading;
const loadRazorpay = () => {
  if (window.Razorpay) return Promise.resolve(true);
  razorpayLoading ||= new Promise((resolve) => {
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.onload = () => resolve(true);
    s.onerror = () => { razorpayLoading = null; resolve(false); };
    document.body.appendChild(s);
  });
  return razorpayLoading;
};

const field = 'w-full h-12 px-4 rounded-xl border border-[#DCD3BF] bg-white text-[#1E3932] placeholder:text-gray-400 outline-none focus:border-[#3F7D1F] focus:ring-4 focus:ring-[#3F7D1F]/10 transition';

export default function OfferBook() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [offer, setOffer] = useState(null);
  const [paymentsEnabled, setPaymentsEnabled] = useState(true);
  const [error, setError] = useState('');
  const [form, setForm] = useState({ branchId: '', visitDate: '', people: 2, name: '', email: '', mobile: '' });
  const [paying, setPaying] = useState(false);

  useEffect(() => {
    apiFetch(`/offers/public/${id}`)
      .then((res) => {
        setOffer(res.data);
        setPaymentsEnabled(res.paymentsEnabled);
        setForm((f) => ({
          ...f,
          branchId: res.data.branches.length === 1 ? res.data.branches[0]._id : '',
          visitDate: res.data.minDate === res.data.endDate ? res.data.minDate : '',
          people: Math.min(2, res.data.maxPeoplePerBooking),
        }));
      })
      .catch((e) => setError(e.message));
  }, [id]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const total = offer ? offer.pricePerPerson * form.people : 0;
  const branch = useMemo(() => offer?.branches.find((b) => b._id === form.branchId), [offer, form.branchId]);

  const pay = async (e) => {
    e.preventDefault();
    if (!form.branchId) return toast.error('Please choose a branch.');
    if (!form.visitDate) return toast.error('Please choose your visit date.');
    setPaying(true);
    try {
      const [loaded, res] = await Promise.all([
        loadRazorpay(),
        apiFetch(`/offers/public/${id}/book`, { method: 'POST', body: { ...form, people: Number(form.people) } }),
      ]);
      if (!loaded) throw new Error('Could not load the payment window. Check your connection and try again.');
      const { token, razorpay, prefill } = res.data;
      const rzp = new window.Razorpay({
        key: razorpay.keyId,
        order_id: razorpay.orderId,
        amount: razorpay.amount,
        currency: razorpay.currency,
        name: 'Ifrutico',
        description: `${offer.title} · ${form.people} ${form.people === 1 ? 'person' : 'people'}`,
        image: `${window.location.origin}${logo}`,
        prefill,
        notes: { booking: res.data.code },
        theme: { color: '#1E3932' },
        handler: async (r) => {
          try {
            await apiFetch('/offers/public/verify', {
              method: 'POST',
              body: { token, orderId: r.razorpay_order_id, paymentId: r.razorpay_payment_id, signature: r.razorpay_signature },
            });
            toast.success('Payment successful! Your ticket is on its way to your email.');
          } catch (err) {
            toast.error(err.message);
          } finally {
            navigate(`/offer-ticket/${token}`);
          }
        },
        modal: {
          ondismiss: () => { setPaying(false); toast('Payment cancelled. You can try again.', { icon: 'ℹ️' }); },
        },
      });
      rzp.on('payment.failed', (r) => toast.error(r?.error?.description || 'Payment failed. Please try again.'));
      rzp.open();
    } catch (err) {
      toast.error(err.message);
      setPaying(false);
    }
  };

  if (error) {
    return (
      <div className="min-h-screen bg-[#FBF8F1]">
        <PublicHeader />
        <div className="max-w-md mx-auto px-6 py-24 text-center">
          <Ticket className="w-12 h-12 mx-auto text-[#C9BFA8]" />
          <h1 className="mt-4 text-2xl font-bold text-[#1E3932]">Offer not available</h1>
          <p className="mt-2 text-gray-600">{error}</p>
          <Link to="/" className="mt-6 inline-flex h-11 px-5 items-center rounded-full bg-[#1E3932] text-white font-semibold">Back to home</Link>
        </div>
      </div>
    );
  }
  if (!offer) {
    return <div className="min-h-screen bg-[#FBF8F1] flex items-center justify-center"><Loader2 className="w-8 h-8 animate-spin text-[#3F7D1F]" /></div>;
  }

  const discount = offer.originalPrice > offer.pricePerPerson ? Math.round((1 - offer.pricePerPerson / offer.originalPrice) * 100) : 0;
  const oneDay = offer.minDate === offer.endDate;

  return (
    <div className="min-h-screen bg-[#FBF8F1] text-[#1E3932]">
      <Helmet><title>{`${offer.title} · Book now | Ifrutico`}</title></Helmet>
      <PublicHeader>
        <Link to="/" className="text-sm font-semibold text-[#1E3932]/70 hover:text-[#1E3932] inline-flex items-center gap-1.5"><ArrowLeft size={16} /> Back to site</Link>
      </PublicHeader>

      {/* Banner */}
      <section className="relative h-[42vh] min-h-[300px] max-h-[520px] overflow-hidden bg-[#1E3932]">
        <picture>
          {offer.mobileImage && <source media="(max-width: 767px)" srcSet={assetUrl(offer.mobileImage)} />}
          <img src={assetUrl(offer.image)} alt="" className="absolute inset-0 w-full h-full object-cover" />
        </picture>
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-black/10" />
        <div className="relative h-full max-w-6xl mx-auto px-4 sm:px-6 flex flex-col justify-end pb-8 sm:pb-10 text-white">
          <span className="self-start inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400 text-gray-950 text-[11px] font-bold uppercase tracking-[0.18em]">
            <Tag size={13} /> Limited offer{discount ? ` · ${discount}% off` : ''}
          </span>
          <h1 className="mt-3 font-outfit text-4xl sm:text-5xl font-extrabold tracking-tight leading-tight">{offer.title}</h1>
          {offer.tagline && <p className="mt-2 text-lg text-white/85 max-w-2xl">{offer.tagline}</p>}
        </div>
      </section>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12 grid lg:grid-cols-[1fr_420px] gap-8 lg:gap-12 items-start">
        {/* Details */}
        <div className="space-y-8 order-2 lg:order-1">
          <div className="grid grid-cols-3 gap-3">
            {[
              { icon: Ticket, label: 'Per person', value: rs(offer.pricePerPerson) },
              { icon: CalendarDays, label: oneDay ? 'Date' : 'Valid', value: oneDay ? fmtDay(offer.endDate, { day: 'numeric', month: 'short' }) : `${fmtDay(offer.minDate, { day: 'numeric', month: 'short' })} – ${fmtDay(offer.endDate, { day: 'numeric', month: 'short' })}` },
              { icon: MapPin, label: 'Branches', value: offer.branches.length },
            ].map((s) => (
              <div key={s.label} className="rounded-2xl bg-white border border-[#E8E1D0] p-4">
                <s.icon size={18} className="text-[#3F7D1F]" />
                <p className="mt-2 text-[11px] uppercase tracking-wider font-semibold text-gray-500">{s.label}</p>
                <p className="font-bold text-sm sm:text-base">{s.value}</p>
              </div>
            ))}
          </div>

          {offer.description && (
            <section>
              <h2 className="text-xl font-bold">About this offer</h2>
              <p className="mt-3 text-gray-700 leading-relaxed whitespace-pre-line">{offer.description}</p>
            </section>
          )}

          {offer.highlights.length > 0 && (
            <section>
              <h2 className="text-xl font-bold">What's included</h2>
              <ul className="mt-4 grid sm:grid-cols-2 gap-3">
                {offer.highlights.map((h) => (
                  <li key={h} className="flex items-start gap-3 rounded-xl bg-white border border-[#E8E1D0] p-3.5">
                    <span className="w-6 h-6 rounded-full bg-[#EEF5E6] text-[#3F7D1F] flex items-center justify-center shrink-0"><Check size={14} strokeWidth={3} /></span>
                    <span className="text-sm text-gray-800">{h}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {offer.terms && (
            <section className="rounded-2xl bg-[#F3EEE2] p-5">
              <h2 className="font-bold">Terms & conditions</h2>
              <p className="mt-2 text-sm text-gray-600 leading-relaxed whitespace-pre-line">{offer.terms}</p>
            </section>
          )}
        </div>

        {/* Booking card */}
        <form onSubmit={pay} className="order-1 lg:order-2 lg:sticky lg:top-24 rounded-3xl bg-white border border-[#E8E1D0] shadow-xl shadow-[#1E3932]/5 overflow-hidden">
          <div className="p-5 sm:p-6 border-b border-[#EFE9DC] flex items-end justify-between">
            <div>
              <p className="text-xs uppercase tracking-wider font-semibold text-gray-500">Reserve your spot</p>
              <p className="mt-1 flex items-baseline gap-2">
                <span className="font-outfit text-3xl font-extrabold">{rs(offer.pricePerPerson)}</span>
                <span className="text-gray-500 text-sm">/ person</span>
                {discount > 0 && <span className="text-gray-400 line-through text-sm">{rs(offer.originalPrice)}</span>}
              </p>
            </div>
          </div>

          <div className="p-5 sm:p-6 space-y-5">
            <fieldset>
              <legend className="text-sm font-semibold mb-2 flex items-center gap-1.5"><MapPin size={15} /> Branch</legend>
              <div className="space-y-2">
                {offer.branches.map((b) => {
                  const on = form.branchId === b._id;
                  return (
                    <label key={b._id} className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition ${on ? 'border-[#3F7D1F] bg-[#F4F9EF] ring-2 ring-[#3F7D1F]/15' : 'border-[#E8E1D0] hover:border-[#C9BFA8]'}`}>
                      <input type="radio" name="branch" value={b._id} checked={on} onChange={set('branchId')} className="sr-only" />
                      <span className={`mt-0.5 w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${on ? 'border-[#3F7D1F]' : 'border-gray-300'}`}>
                        {on && <span className="w-2.5 h-2.5 rounded-full bg-[#3F7D1F]" />}
                      </span>
                      <span className="min-w-0">
                        <span className="block font-semibold">{b.name}</span>
                        <span className="block text-xs text-gray-500 mt-0.5">{[b.area, b.city].filter(Boolean).join(', ') || b.address}</span>
                        {b.hours && <span className="mt-1 text-xs text-gray-500 flex items-center gap-1"><Clock size={12} /> {b.hours}</span>}
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="text-sm font-semibold mb-2 flex items-center gap-1.5"><CalendarDays size={15} /> Visit date</span>
                <input type="date" required min={offer.minDate} max={offer.endDate} value={form.visitDate} onChange={set('visitDate')} className={field} />
              </label>
              <div>
                <span className="text-sm font-semibold mb-2 flex items-center gap-1.5"><Users size={15} /> People</span>
                <div className="h-12 flex items-center rounded-xl border border-[#DCD3BF] bg-white">
                  <button type="button" aria-label="Fewer people" disabled={form.people <= 1}
                    onClick={() => setForm((f) => ({ ...f, people: f.people - 1 }))} className="w-11 h-full flex items-center justify-center text-[#1E3932] disabled:opacity-30"><Minus size={16} /></button>
                  <span className="flex-1 text-center font-bold tabular-nums" aria-live="polite">{form.people}</span>
                  <button type="button" aria-label="More people" disabled={form.people >= offer.maxPeoplePerBooking}
                    onClick={() => setForm((f) => ({ ...f, people: f.people + 1 }))} className="w-11 h-full flex items-center justify-center text-[#1E3932] disabled:opacity-30"><Plus size={16} /></button>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <p className="text-sm font-semibold">Your details</p>
              <input required autoComplete="name" placeholder="Full name" value={form.name} onChange={set('name')} className={field} />
              <input required type="email" autoComplete="email" placeholder="Email (ticket is sent here)" value={form.email} onChange={set('email')} className={field} />
              <input required inputMode="numeric" autoComplete="tel-national" maxLength={10} pattern="[6-9][0-9]{9}" title="10-digit mobile number"
                placeholder="Mobile number" value={form.mobile} onChange={(e) => setForm((f) => ({ ...f, mobile: e.target.value.replace(/\D/g, '').slice(0, 10) }))} className={field} />
            </div>

            <div className="rounded-2xl bg-[#FBF8F1] border border-[#EFE9DC] p-4 space-y-1.5 text-sm">
              <div className="flex justify-between text-gray-600"><span>{rs(offer.pricePerPerson)} × {form.people} {form.people === 1 ? 'person' : 'people'}</span><span>{rs(total)}</span></div>
              {branch && form.visitDate && (
                <div className="flex justify-between text-gray-500 text-xs"><span>{branch.name}</span><span>{fmtDay(form.visitDate, { weekday: 'short', day: 'numeric', month: 'short' })}</span></div>
              )}
              <div className="flex justify-between pt-2 mt-1 border-t border-dashed border-[#E3DBC9] font-bold text-base"><span>Total</span><span>{rs(total)}</span></div>
            </div>

            {!paymentsEnabled && (
              <p className="text-sm rounded-xl bg-amber-50 border border-amber-200 text-amber-800 p-3">Online booking is not available right now. Please contact the branch.</p>
            )}

            <button type="submit" disabled={paying || !paymentsEnabled}
              className="w-full h-14 rounded-2xl bg-[#1E3932] hover:bg-[#2A4D43] text-white font-bold text-base flex items-center justify-center gap-2 disabled:opacity-60 transition">
              {paying ? <Loader2 size={18} className="animate-spin" /> : <ShieldCheck size={18} />}
              {paying ? 'Opening secure payment…' : `Pay ${rs(total)} & book`}
            </button>
            <p className="text-[11px] text-center text-gray-500">Secure payment by Razorpay · UPI, cards, net banking & wallets. Your QR ticket is emailed instantly.</p>
          </div>
        </form>
      </main>
    </div>
  );
}
