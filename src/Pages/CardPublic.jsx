// Public page behind the QR on a loyalty card: the member's purchases, invoice PDFs and the offers open to them.
import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { FileText, Download, ChevronDown, TicketPercent, Copy, ShoppingBag, Wallet, BadgePercent, Loader2, CreditCard, Phone } from 'lucide-react';
import { apiFetch } from '../utils/api';
import { CardFront } from '../Components/LoyaltyCard';
import logo from '../assets/logo.png';

const rs = (n) => `₹${Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
const fmtDate = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const fmtTime = (d) => new Date(d).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
const BILL_TYPE = { retail: 'Shop', event: 'Event order', stall: 'Stall' };
const STATUS = { cancelled: 'Cancelled', refunded: 'Refunded', pending: 'Pending' };
const PAY = { cash: 'Cash', upi: 'UPI', card: 'Card' };

function Bill({ b, token }) {
  const [open, setOpen] = useState(false);
  const pdf = `/api/cards/public/${token}/bills/${b.id}/pdf`;
  const off = STATUS[b.status];
  return (
    <li className="bg-white rounded-2xl border border-[#E8E1D0] overflow-hidden">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="w-full p-4 flex items-center gap-3 text-left">
        <span className="w-11 h-11 rounded-xl bg-[#EEF5E6] text-[#1E3932] flex flex-col items-center justify-center shrink-0 leading-none">
          <span className="text-base font-extrabold">{new Date(b.date).getDate()}</span>
          <span className="text-[10px] font-semibold uppercase">{new Date(b.date).toLocaleDateString('en-IN', { month: 'short' })}</span>
        </span>
        <span className="flex-1 min-w-0">
          <span className="block font-semibold text-[#1E3932] truncate">{b.items.map((i) => i.name).join(', ')}</span>
          <span className="block text-xs text-gray-500 mt-0.5">
            {BILL_TYPE[b.billType] || 'Shop'} · {fmtTime(b.date)} · {b.items.length} item{b.items.length === 1 ? '' : 's'}
          </span>
        </span>
        <span className="text-right shrink-0">
          <span className={`block font-bold ${off ? 'text-gray-400 line-through' : 'text-[#1E3932]'}`}>{rs(b.total)}</span>
          {off ? <span className="text-[11px] font-semibold text-red-600">{off}</span>
            : b.saved > 0 && <span className="text-[11px] font-semibold text-[#3F7D1F]">Saved {rs(b.saved)}</span>}
        </span>
        <ChevronDown size={18} className={`text-gray-400 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="px-4 pb-4 border-t border-dashed border-[#E8E1D0]">
          <ul className="py-3 space-y-2">
            {b.items.map((i, k) => (
              <li key={k} className="flex justify-between gap-3 text-sm">
                <span className="min-w-0"><span className="text-gray-900">{i.name}</span> <span className="text-gray-500">· {i.qty}</span></span>
                <span className="text-gray-700 shrink-0">{rs(i.total)}</span>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-500 mb-3">
            <span className="font-mono">{b.invoiceNumber}</span>
            <span>Paid by {PAY[b.paymentMethod] || 'Cash'}</span>
            {b.couponCode && <span className="px-2 py-0.5 rounded-full bg-[#EEF5E6] text-[#1E3932] font-semibold">Coupon {b.couponCode}</span>}
          </div>
          <div className="flex gap-2">
            <a href={pdf} target="_blank" rel="noreferrer" className="flex-1 h-11 rounded-xl bg-[#1E3932] text-white font-semibold text-sm flex items-center justify-center gap-2"><FileText size={16} /> View invoice</a>
            <a href={`${pdf}?download=1`} className="h-11 px-4 rounded-xl border border-[#D9D1BE] text-[#1E3932] font-semibold text-sm flex items-center justify-center gap-2" aria-label="Download invoice PDF"><Download size={16} /> PDF</a>
          </div>
        </div>
      )}
    </li>
  );
}

function Offer({ o }) {
  const [copied, setCopied] = useState(false);
  const copy = () => navigator.clipboard?.writeText(o.code).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }, () => {});
  return (
    <li className="relative flex items-stretch rounded-2xl overflow-hidden bg-[#1E3932] text-white shadow-[0_8px_20px_-10px_rgba(30,57,50,.6)]">
      <div className="flex-1 p-4 min-w-0">
        <div className="text-xl font-extrabold leading-tight">{o.title}</div>
        {o.description && <div className="text-sm text-[#CFE3D8] mt-0.5">{o.description}</div>}
        <div className="text-[11px] text-[#A9C7B8] mt-2 space-x-2">
          {o.minBill > 0 && <span>Min. bill {rs(o.minBill)}</span>}
          <span>{o.validTo ? `Valid till ${fmtDate(o.validTo)}` : 'No expiry'}</span>
          {o.usesLeft != null && <span>· {o.usesLeft} use{o.usesLeft === 1 ? '' : 's'} left</span>}
        </div>
      </div>
      {/* ticket notches */}
      <span className="absolute right-[104px] -top-2 w-4 h-4 rounded-full bg-[#F7F3EA]" />
      <span className="absolute right-[104px] -bottom-2 w-4 h-4 rounded-full bg-[#F7F3EA]" />
      <button type="button" onClick={copy} className="w-28 shrink-0 border-l-2 border-dashed border-[#3D6B58] flex flex-col items-center justify-center gap-1 bg-[#8DC63F] text-[#1E3932]">
        <span className="font-mono font-extrabold text-sm tracking-wider px-1 break-all text-center">{o.code}</span>
        <span className="text-[10px] font-semibold flex items-center gap-1"><Copy size={11} /> {copied ? 'Copied' : 'Copy'}</span>
      </button>
    </li>
  );
}

export default function CardPublic() {
  const { token } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    apiFetch(`/cards/public/${encodeURIComponent(token)}`).then((d) => setData(d.data)).catch((e) => setError(e.message));
  }, [token]);

  const head = (
    <Helmet>
      <title>{data ? `${data.member.name} · Pure Joy Club` : 'Pure Joy Club card'}</title>
      <meta name="robots" content="noindex, nofollow" />
      <meta name="referrer" content="no-referrer" />
    </Helmet>
  );

  if (error) {
    return (
      <div className="min-h-screen bg-[#F7F3EA] flex items-center justify-center p-6">
        {head}
        <div className="max-w-sm w-full bg-white rounded-3xl p-8 text-center shadow-sm">
          <img src={logo} alt="Ifrutico" className="h-14 mx-auto" />
          <CreditCard size={36} strokeWidth={1.4} className="mx-auto mt-6 text-gray-300" />
          <h1 className="mt-3 text-xl font-bold text-[#1E3932]">Card not found</h1>
          <p className="mt-2 text-sm text-gray-500">{error}</p>
        </div>
      </div>
    );
  }
  if (!data) {
    return <div className="min-h-screen bg-[#F7F3EA] flex items-center justify-center text-[#1E3932]">{head}<Loader2 className="animate-spin" /></div>;
  }

  const { member, stats, bills, offers, shop } = data;
  const first = member.name.split(' ')[0];
  const shown = showAll ? bills : bills.slice(0, 10);

  return (
    <div className="min-h-screen bg-[#F7F3EA] text-gray-900" style={{ fontFamily: "Inter, 'Helvetica Neue', Arial, sans-serif" }}>
      {head}
      <header className="bg-[#1E3932] text-white pb-24 pt-5 px-5">
        <div className="max-w-xl mx-auto flex items-center justify-between">
          <span className="bg-[#FBF8F0] rounded-xl px-3 py-1.5"><img src={logo} alt="Ifrutico" className="h-8" /></span>
          <span className="text-[11px] font-bold tracking-[0.25em] text-[#8DC63F]">PURE JOY CLUB</span>
        </div>
        <div className="max-w-xl mx-auto mt-6">
          <p className="text-[#A9C7B8] text-sm">Welcome back,</p>
          <h1 className="text-3xl font-extrabold tracking-tight">{first} 🍦</h1>
          <p className="text-[#A9C7B8] text-sm mt-1">Member since {fmtDate(member.memberSince)} · {member.mobile}</p>
        </div>
      </header>

      <main className="max-w-xl mx-auto px-4 -mt-20 pb-12 space-y-6">
        <div className="rounded-[3.7%/5.9%] overflow-hidden shadow-[0_24px_50px_-18px_rgba(0,0,0,.55)]">
          <CardFront name={member.name} cardNumber={member.cardNumber} memberSince={member.memberSince} url={window.location.href} className="w-full h-auto block" />
        </div>

        <div className="grid grid-cols-3 gap-3">
          {[[<ShoppingBag key="i" size={18} className="mx-auto text-[#3F7D1F]" />, stats.orders, 'Purchases'], [<Wallet key="i" size={18} className="mx-auto text-[#3F7D1F]" />, rs(stats.spent), 'Spent'], [<BadgePercent key="i" size={18} className="mx-auto text-[#3F7D1F]" />, rs(stats.saved), 'You saved']].map(([icon, v, l]) => (
            <div key={l} className="bg-white rounded-2xl border border-[#E8E1D0] p-3 text-center">
              {icon}
              <div className="mt-1 text-lg font-extrabold text-[#1E3932] truncate">{v}</div>
              <div className="text-[11px] text-gray-500">{l}</div>
            </div>
          ))}
        </div>

        <section>
          <h2 className="flex items-center gap-2 text-lg font-bold text-[#1E3932] mb-3"><TicketPercent size={20} /> Offers for you</h2>
          {offers.length ? (
            <ul className="space-y-3">{offers.map((o) => <Offer key={o.code} o={o} />)}</ul>
          ) : (
            <p className="bg-white rounded-2xl border border-[#E8E1D0] p-5 text-sm text-gray-500 text-center">No offers right now — check back soon!</p>
          )}
          {offers.length > 0 && <p className="mt-2 text-xs text-gray-500 text-center">Show the code at billing to use an offer.</p>}
        </section>

        <section>
          <h2 className="flex items-center gap-2 text-lg font-bold text-[#1E3932] mb-3"><FileText size={20} /> Your purchases</h2>
          {bills.length ? (
            <>
              <ul className="space-y-3">{shown.map((b) => <Bill key={b.id} b={b} token={token} />)}</ul>
              {bills.length > 10 && !showAll && (
                <button type="button" onClick={() => setShowAll(true)} className="mt-3 w-full h-11 rounded-xl border border-[#D9D1BE] bg-white text-[#1E3932] font-semibold text-sm">
                  Show all {bills.length} purchases
                </button>
              )}
            </>
          ) : (
            <p className="bg-white rounded-2xl border border-[#E8E1D0] p-5 text-sm text-gray-500 text-center">No purchases yet.</p>
          )}
        </section>

        <footer className="pt-4 text-center text-xs text-gray-500 space-y-1">
          <p className="font-semibold text-[#1E3932]">{shop.name}</p>
          {shop.address && <p>{shop.address}</p>}
          {shop.phone && <p><a href={`tel:${shop.phone}`} className="inline-flex items-center gap-1 text-[#1E3932] font-medium"><Phone size={12} /> {shop.phone}</a></p>}
          <p className="pt-2">Lost your card? Call us and we'll block it and issue a new one.</p>
        </footer>
      </main>
    </div>
  );
}
