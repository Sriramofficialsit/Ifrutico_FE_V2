// Admin → Coupons → Loyalty cards: issue a printable QR card per customer and reprint / replace it.
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import { CreditCard, Search, X, Printer, Download, Link2, ExternalLink, RefreshCw, Loader2, RotateCcw } from 'lucide-react';
import { apiFetch } from '../utils/api';
import { CardFront, CardBack } from './LoyaltyCard';
import { printCard, downloadCardPng } from '../utils/loyaltyCard';

const rs = (n) => `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');

function CardDialog({ mobile, onClose, onChanged }) {
  const [card, setCard] = useState(null);
  const [shop, setShop] = useState({});
  const [busy, setBusy] = useState(false);
  const [flipped, setFlipped] = useState(false);
  const [confirmReissue, setConfirmReissue] = useState(false);
  const printFront = useRef(null);
  const printBack = useRef(null);

  useEffect(() => {
    apiFetch(`/cards/${mobile}`).then((d) => setCard(d.data)).catch((e) => { toast.error(e.message); onClose(); });
    apiFetch('/settings').then((d) => {
      const s = d.data || d.settings || d;
      setShop({ name: s?.shopName, phone: s?.phoneNumber, address: s?.address });
    }).catch(() => {});
  }, [mobile, onClose]);

  const issue = async (reissue = false) => {
    setBusy(true);
    try {
      const d = await apiFetch(`/cards/${mobile}/issue`, { method: 'POST', body: { reissue } });
      setCard(d.data);
      toast.success(d.message);
      setConfirmReissue(false);
      onChanged();
    } catch (e) { toast.error(e.message); } finally { setBusy(false); }
  };

  const fileBase = card ? `Ifrutico_Card_${card.name.replace(/[^a-z0-9]+/gi, '_')}_${card.cardNumber?.slice(-4)}` : 'card';
  const savePng = async () => {
    try {
      await downloadCardPng(printFront.current, `${fileBase}_front.png`, 2);
      await downloadCardPng(printBack.current, `${fileBase}_back.png`, 2);
    } catch { toast.error('Could not create the image'); }
  };
  const print = () => {
    if (!printCard(printFront.current, printBack.current, `Loyalty card — ${card.name}`)) toast.error('Allow pop-ups to print the card');
  };
  const copyLink = () => navigator.clipboard?.writeText(card.url).then(() => toast.success('Card link copied'), () => {});

  const issued = !!card?.url;
  const props = card && { name: card.name, cardNumber: card.cardNumber, memberSince: card.memberSince, url: card.url };

  return createPortal(
    <div className="fixed inset-0 bg-black/50 flex items-end sm:items-center justify-center z-50 sm:p-4 animate-fade-in" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Loyalty card"
        className="bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl w-full max-w-3xl max-h-[94vh] flex flex-col overflow-hidden animate-zoom-in">
        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
          <div className="min-w-0">
            <h2 className="text-xl font-semibold text-gray-900 truncate">{card ? card.name : 'Loyalty card'}</h2>
            <p className="text-xs text-gray-500">{mobile}{card?.cardIssuedAt ? ` · issued ${fmtDate(card.cardIssuedAt)}` : ''}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="p-2 -mr-2 text-gray-400 hover:text-gray-700 hover:bg-gray-100"><X size={20} /></button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-6">
          {!card ? (
            <div className="h-64 flex items-center justify-center text-gray-400"><Loader2 className="animate-spin" /></div>
          ) : (
            <>
              {/* 3D flip preview */}
              <div className="mx-auto max-w-[520px] [perspective:1600px]">
                <button type="button" onClick={() => setFlipped((f) => !f)} aria-label={flipped ? 'Show front' : 'Show back'}
                  className="relative block w-full aspect-[856/540] transition-transform duration-700 [transform-style:preserve-3d]"
                  style={{ transform: flipped ? 'rotateY(180deg)' : 'none' }}>
                  <span className="absolute inset-0 [backface-visibility:hidden] rounded-[3.7%/5.9%] shadow-[0_18px_40px_-12px_rgba(30,57,50,.45),0_4px_10px_rgba(0,0,0,.08)]">
                    <CardFront {...props} url={issued ? card.url : 'https://ifrutico.com'} className="w-full h-full" />
                    {!issued && <span className="absolute inset-0 rounded-[3.7%/5.9%] bg-white/60 backdrop-blur-[1px] flex items-center justify-center text-sm font-semibold text-gray-700">Preview — issue the card to activate its QR</span>}
                  </span>
                  <span className="absolute inset-0 [backface-visibility:hidden] [transform:rotateY(180deg)] rounded-[3.7%/5.9%] shadow-[0_18px_40px_-12px_rgba(30,57,50,.45),0_4px_10px_rgba(0,0,0,.08)]">
                    <CardBack cardNumber={card.cardNumber} shop={shop} className="w-full h-full" />
                  </span>
                </button>
                <p className="mt-3 text-center text-xs text-gray-500 flex items-center justify-center gap-1"><RotateCcw size={12} /> Tap the card to see the {flipped ? 'front' : 'back'}</p>
              </div>

              <div className="mt-6 grid grid-cols-3 gap-3">
                {[['Orders', card.stats?.orders ?? 0], ['Spent', rs(card.stats?.spent)], ['Saved', rs(card.stats?.saved)]].map(([l, v]) => (
                  <div key={l} className="rounded-2xl border border-gray-100 bg-gray-50 p-3 text-center">
                    <div className="text-lg font-bold text-gray-900">{v}</div>
                    <div className="text-xs text-gray-500">{l}</div>
                  </div>
                ))}
              </div>

              {issued && (
                <div className="mt-4 flex items-center gap-2 rounded-xl border border-gray-200 px-3 py-2">
                  <Link2 size={16} className="text-gray-400 shrink-0" />
                  <span className="flex-1 min-w-0 truncate text-xs font-mono text-gray-600">{card.url}</span>
                  <button type="button" onClick={copyLink} className="text-xs font-semibold text-emerald-700 hover:underline">Copy</button>
                  <a href={card.url} target="_blank" rel="noreferrer" className="text-gray-400 hover:text-gray-700" aria-label="Open the card page"><ExternalLink size={16} /></a>
                </div>
              )}

              {confirmReissue && (
                <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                  <p className="font-semibold">Replace this card?</p>
                  <p className="mt-1">Use this when a card is lost. The card gets a new number and QR, and <b>the old card's QR stops working straight away</b>.</p>
                  <div className="mt-3 flex gap-2">
                    <button type="button" onClick={() => setConfirmReissue(false)} className="h-9 px-4 border border-amber-300 bg-white font-medium">Cancel</button>
                    <button type="button" disabled={busy} onClick={() => issue(true)} className="h-9 px-4 bg-amber-600 hover:bg-amber-700 text-white font-semibold disabled:opacity-60">Replace card</button>
                  </div>
                </div>
              )}

              {/* print-ready copies (no screen gloss / shadows) used for printing and PNG export */}
              <div aria-hidden="true" style={{ position: 'fixed', left: -10000, top: 0, width: 856, pointerEvents: 'none' }}>
                <div ref={(el) => { printFront.current = el?.querySelector('svg') || null; }}>{issued && <CardFront {...props} print />}</div>
                <div ref={(el) => { printBack.current = el?.querySelector('svg') || null; }}><CardBack cardNumber={card.cardNumber} shop={shop} print /></div>
              </div>
            </>
          )}
        </div>

        {card && (
          <div className="p-4 border-t border-gray-100 flex flex-wrap justify-end gap-2">
            {!issued ? (
              <button type="button" disabled={busy} onClick={() => issue(false)} className="h-11 px-5 bg-emerald-700 hover:bg-emerald-800 text-white font-semibold flex items-center gap-2 disabled:opacity-60">
                {busy ? <Loader2 size={18} className="animate-spin" /> : <CreditCard size={18} />} Issue card
              </button>
            ) : (
              <>
                <button type="button" onClick={() => setConfirmReissue(true)} className="h-11 px-4 border border-gray-200 text-gray-700 hover:bg-gray-50 font-medium flex items-center gap-2 mr-auto"><RefreshCw size={16} /> Replace lost card</button>
                <button type="button" onClick={savePng} className="h-11 px-4 border border-gray-200 text-gray-700 hover:bg-gray-50 font-medium flex items-center gap-2"><Download size={16} /> PNG (600 dpi)</button>
                <button type="button" onClick={print} className="h-11 px-5 bg-emerald-700 hover:bg-emerald-800 text-white font-semibold flex items-center gap-2 shadow-lg"><Printer size={18} /> Print card</button>
              </>
            )}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}

export default function LoyaltyCardsPanel() {
  const [cards, setCards] = useState([]);
  const [q, setQ] = useState('');
  const [results, setResults] = useState([]);
  const [open, setOpen] = useState(null); // mobile

  const load = () => apiFetch('/cards').then((d) => setCards(d.data || [])).catch(() => {});
  useEffect(() => { load(); }, []);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) return undefined;
    const t = setTimeout(() => {
      apiFetch(`/customers/search?q=${encodeURIComponent(term)}`).then((d) => setResults(d.data || [])).catch(() => setResults([]));
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  const shownResults = q.trim().length >= 2 ? results : [];
  const pick = (mobile) => { setOpen(mobile); setQ(''); setResults([]); };
  const closeDialog = useCallback(() => setOpen(null), []);

  return (
    <section className="bg-white rounded-2xl border border-gray-100 shadow-sm">
      <div className="p-4 sm:p-5 border-b border-gray-100 flex flex-col lg:flex-row gap-3 lg:items-center lg:justify-between">
        <div className="flex items-center gap-3">
          <span className="w-10 h-10 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0"><CreditCard size={20} /></span>
          <div>
            <h2 className="text-lg font-semibold text-gray-900">Loyalty cards</h2>
            <p className="text-xs text-gray-500">Printable QR cards. Customers scan theirs to see their purchases, invoice PDFs and offers.</p>
          </div>
        </div>
        <div className="relative lg:w-96">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" size={18} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a customer by name or mobile" aria-label="Find a customer"
            className="w-full h-11 pl-11 pr-3 border border-gray-200 outline-none text-sm focus:border-emerald-600" />
          {shownResults.length > 0 && (
            <ul className="absolute z-20 mt-1 w-full bg-white border border-gray-200 shadow-xl max-h-72 overflow-y-auto">
              {shownResults.map((c) => (
                <li key={c.mobile}>
                  <button type="button" onClick={() => pick(c.mobile)} className="w-full text-left px-4 py-2.5 hover:bg-emerald-50 flex justify-between gap-3">
                    <span className="font-medium text-gray-900 truncate">{c.name}</span>
                    <span className="text-sm text-gray-500 shrink-0">{c.mobile}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {/^[0-9]{10}$/.test(q.trim()) && shownResults.length === 0 && (
            <button type="button" onClick={() => pick(q.trim())} className="absolute z-20 mt-1 w-full bg-white border border-gray-200 shadow-xl text-left px-4 py-2.5 text-sm hover:bg-emerald-50">
              Open card for {q.trim()}
            </button>
          )}
        </div>
      </div>

      {cards.length === 0 ? (
        <div className="py-12 text-center">
          <CreditCard size={40} strokeWidth={1.25} className="mx-auto text-gray-300" />
          <p className="mt-3 font-medium text-gray-700">No cards issued yet</p>
          <p className="text-sm text-gray-500">Search a customer above to design and print their card.</p>
        </div>
      ) : (
        <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {cards.map((c) => (
            <button key={c.mobile} type="button" onClick={() => setOpen(c.mobile)} className="text-left group">
              <div className="rounded-[3.7%/5.9%] overflow-hidden shadow-md group-hover:shadow-xl group-hover:-translate-y-0.5 transition-all">
                <CardFront name={c.name} cardNumber={c.cardNumber} memberSince={c.memberSince} url={c.url} className="w-full h-auto block" />
              </div>
              <div className="mt-2 flex justify-between text-xs text-gray-500">
                <span className="font-medium text-gray-800 truncate">{c.name}</span>
                <span>{fmtDate(c.cardIssuedAt)}</span>
              </div>
            </button>
          ))}
        </div>
      )}

      {open && <CardDialog mobile={open} onClose={closeDialog} onChanged={load} />}
    </section>
  );
}
