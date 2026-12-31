import { useState, useEffect, useLayoutEffect, useRef } from 'react';
import { Plus, Minus, Trash2, Send, Search, Printer, X, Banknote, Smartphone, IceCreamCone, ShoppingBag, ChevronRight, ChevronLeft, ChevronUp, Calendar, UserRound, Check, Tag, TicketPercent, Loader2 } from 'lucide-react';
import { apiFetch, assetUrl } from '../utils/api';
import { useAuth } from '../Context/AuthContext';
import toast from 'react-hot-toast';
import { buildBillMessage } from '../utils/whatsappBill';
import { unitOf, unitStep, unitInitial, isLowStock, formatQty, formatStock, unitPrice, perLabel, priceQtyOf } from '../utils/units';
import { billTotals, discountLabel, lineDiscountLabel } from '../utils/gst';
import { couponDiscount, offerText } from '../utils/coupon';
import { createPortal } from 'react-dom';
import { printReceipt } from '../utils/receipt';
import { NavLink, Link } from 'react-router-dom';
import {
  BILL_MODES, BILL_MODE_LIST, DEFAULT_BILLING_CONFIG, canSellIn, stallUnits, stallUnitOf, stallCountField, lineQuantity, lineCountLabel,
  retailUnits, retailStartUnit, sellUnitOf, STOCK_DUST, stockIn, pricePer, convert, fmtBox, eventBox, hasOwnScoop, ownScoopGrams,
} from '../utils/billModes';

const UNIT_WORD = { pcs: 'pcs', scoop: 'scoops', g: 'g', kg: 'kg', ml: 'ml', ltr: 'ltr' };
const PER_WORD = { pcs: 'pc', scoop: 'scoop', g: 'g', kg: 'kg', ml: 'ml', ltr: 'ltr' };

// Keep decimals tidy (0.1 + 0.2 -> 0.3) for quantities in kg/ltr and for money
const round3 = (n) => Number(Number(n).toFixed(3));
const money = (n) => Number(Number(n).toFixed(2));
const inr = (n) => `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const inputCls = 'w-full h-11 px-3.5 border border-gray-200 bg-white text-sm outline-none transition-all';
const labelCls = 'block text-sm font-medium text-gray-700 mb-1.5';
const MIN_ANIMATION_MS = 1400; // let the "printing" animation play even when the API answers instantly

// Fixed confetti burst (angle-spread pieces) so renders stay pure
const CONFETTI = Array.from({ length: 18 }, (_, i) => {
  const angle = (i / 18) * Math.PI * 2;
  const dist = 90 + (i % 3) * 30;
  return {
    x: `${Math.round(Math.cos(angle) * dist)}px`,
    y: `${Math.round(Math.sin(angle) * dist)}px`,
    r: `${(i % 2 ? 1 : -1) * (180 + i * 20)}deg`,
    color: ['#00754A', '#d4e9e2', '#f59e0b', '#ef4444', '#3b82f6', '#a855f7'][i % 6],
  };
});

// Suggestion list under the name / mobile inputs. onMouseDown (not onClick) so the input's blur doesn't close it first.
function CustomerSuggestions({ items, onPick }) {
  return (
    <ul className="absolute z-30 left-0 right-0 mt-1 max-h-56 overflow-auto rounded-xl border border-gray-200 bg-white shadow-xl">
      {items.map((c) => (
        <li key={c._id}>
          <button
            type="button"
            onMouseDown={(e) => { e.preventDefault(); onPick(c); }}
            className="sb-square w-full text-left px-4 py-2.5 hover:bg-emerald-50 transition-colors border-b border-gray-50 last:border-0"
          >
            <div className="font-medium text-gray-900 text-sm">{c.name}</div>
            <div className="text-xs text-gray-500">
              {c.mobile}{c.email ? ` · ${c.email}` : ''}{c.gstNumber ? ` · GST ${c.gstNumber}` : ''}
            </div>
          </button>
        </li>
      ))}
    </ul>
  );
}

function ProductThumb({ product, className }) {
  const [broken, setBroken] = useState(false);
  const src = product.images?.[0];
  return src && !broken ? (
    <img src={assetUrl(src)} alt={product.itemName} loading="lazy" onError={() => setBroken(true)} className={`object-cover ${className}`} />
  ) : (
    <div className={`relative flex items-center justify-center bg-emerald-50 text-emerald-700/40 overflow-hidden ${className}`}>
      <span className="absolute -right-1 -bottom-4 text-[5.5rem] leading-none font-black text-emerald-700/10 select-none" aria-hidden="true">
        {(product.itemName || '?').trim().charAt(0).toUpperCase()}
      </span>
      <IceCreamCone size={26} strokeWidth={1.5} className="relative" />
    </div>
  );
}

// Width the billing layout actually gets (sidebar open / collapsed / none), so the two-column layout
// switches on real space rather than on the window width.
const WIDE_LAYOUT_PX = 860;
function useLayoutWidth() {
  const ref = useRef(null);
  const [width, setWidth] = useState(() => (typeof window === 'undefined' ? 1280 : window.innerWidth - (window.innerWidth >= 768 ? 320 : 32)));
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    ro.observe(el); // the first callback fires right away with the real width
    return () => ro.disconnect();
  }, []);
  return [ref, width];
}
// Bigger hit areas on touch screens (phones, tablets, touch POS terminals)
const TAP_SQ = '[@media(pointer:coarse)]:w-10 [@media(pointer:coarse)]:h-10';
// Events order line: one height for every field in the Box size / No. of boxes / Total weight row
const EV_H = 'h-9 [@media(pointer:coarse)]:h-10';
const EV_FIELD = `${EV_H} w-full flex items-center border border-gray-200 rounded-lg text-sm overflow-hidden`;
const TAP_H = '[@media(pointer:coarse)]:h-9';

// 1 Products -> 2 Customer -> 3 Done
function Steps({ current }) {
  const steps = ['Products', 'Customer', 'Done'];
  return (
    <ol className="flex items-center gap-2 text-xs font-medium">
      {steps.map((s, i) => {
        const n = i + 1;
        const done = n < current;
        const active = n === current;
        return (
          <li key={s} className="flex items-center gap-2">
            <span className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold transition-colors ${done ? 'bg-emerald-700 text-white' : active ? 'bg-gray-900 text-white' : 'bg-gray-100 text-gray-400'}`}>
              {done ? <Check size={13} strokeWidth={3} /> : n}
            </span>
            <span className={active ? 'text-gray-900' : 'hidden min-[380px]:inline text-gray-400'}>{s}</span>
            {n < steps.length && <span className={`w-4 min-[380px]:w-6 h-px ${done ? 'bg-emerald-700' : 'bg-gray-200'}`} />}
          </li>
        );
      })}
    </ol>
  );
}

// Retail / Events & Functions / Stalls switcher, styled like the category chips
function ModeTabs({ current }) {
  return (
    <nav aria-label="Billing type" className="grid grid-cols-3 sm:inline-flex gap-1 p-1 w-full sm:w-fit bg-white border border-gray-200 rounded-full">
      {BILL_MODE_LIST.map((m) => (
        <NavLink key={m.key} to={m.path} end
          className={`min-w-0 inline-flex items-center justify-center gap-1.5 sm:gap-2 px-2 sm:px-4 h-9 [@media(pointer:coarse)]:h-10 rounded-full text-sm font-medium transition-colors ${current === m.key ? 'bg-emerald-700 text-white' : 'text-gray-600 hover:bg-gray-100'}`}>
          <m.icon size={16} className="shrink-0" />
          <span className="truncate sm:hidden">{m.short || m.label}</span>
          <span className="hidden sm:inline">{m.label}</span>
        </NavLink>
      ))}
    </nav>
  );
}

// Stalls: scoop size for this bill (defaults to the central setting)
function ScoopSize({ value, onChange, fallback, error }) {
  const n = Number(value) || fallback;
  const bump = (d) => onChange(String(Math.min(1000, Math.max(10, n + d))));
  return (
    <div className="px-4 sm:px-5 py-3 border-b border-gray-100 bg-emerald-50/60">
      <div className="flex items-center justify-between gap-3">
        <label htmlFor="scoop-grams" className="text-sm font-medium text-gray-700 flex items-center gap-1.5"><IceCreamCone size={15} className="text-emerald-700" /> Scoop size</label>
        <div className="flex items-center border border-gray-200 bg-white rounded-full p-0.5">
          <button type="button" onClick={() => bump(-5)} aria-label="Smaller scoop" className={`w-8 h-8 ${TAP_SQ} rounded-full hover:bg-gray-100 flex items-center justify-center text-gray-600`}><Minus size={14} /></button>
          <input id="scoop-grams" type="number" inputMode="numeric" min="10" max="1000" step="5" value={value} placeholder={String(fallback)}
            onChange={(e) => onChange(e.target.value)} aria-invalid={!!error}
            className="w-12 sm:w-14 h-8 text-center font-semibold text-sm text-gray-900 bg-transparent !border-0 !shadow-none outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none" />
          <span className="text-xs text-gray-400 pr-1">g</span>
          <button type="button" onClick={() => bump(5)} aria-label="Bigger scoop" className={`w-8 h-8 ${TAP_SQ} rounded-full hover:bg-gray-100 flex items-center justify-center text-gray-600`}><Plus size={14} /></button>
        </div>
      </div>
      {error ? <p className="mt-1 text-xs text-red-600">{error}</p> : <p className="mt-1 text-xs text-gray-500">For products without a scoop count in their box. Default {fallback} g.</p>}
    </div>
  );
}

export default function Billing({ mode = 'retail' }) {
  const { user } = useAuth();
  const modeInfo = BILL_MODES[mode] || BILL_MODES.retail;
  const isRetail = mode === 'retail';
  // What +/- changes on an Events / Stalls line: boxes (events), pieces (pcs items at stalls) or scoops
  // (config is declared just below; these run only after render starts)
  const countFieldOf = (b) => (mode === 'event' ? 'boxes' : mode === 'stall' ? stallCountField(b, config) : 'qty');
  const countWordOf = (line) => (mode === 'event' ? 'box' : stallUnitOf(line, config) === 'pcs' ? 'piece' : 'scoop');
  const [config, setConfig] = useState(DEFAULT_BILLING_CONFIG);
  const [scoopInput, setScoopInput] = useState(''); // '' = use the configured scoop size
  const canAutofill = user?.role === 'admin'; // saved-customer suggestions are admin-only
  const [products, setProducts] = useState([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [billItems, setBillItems] = useState([]);
  const [layoutRef, layoutWidth] = useLayoutWidth();
  const wide = layoutWidth >= WIDE_LAYOUT_PX;   // products + order side by side
  const [orderOpen, setOrderOpen] = useState(false); // narrow layouts: order shown as a sheet / drawer
  const [customerName, setCustomerName] = useState('');
  const [customerMobile, setCustomerMobile] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerGst, setCustomerGst] = useState('');

  // Returning-customer autofill: typing a name or mobile suggests saved customers
  const [suggestField, setSuggestField] = useState(null); // 'name' | 'mobile' | null (which input is focused)
  const [suggestions, setSuggestions] = useState([]);
  const suggestQuery = (suggestField === 'mobile' ? customerMobile : customerName).trim();
  const visibleSuggestions = suggestField && suggestQuery.length >= 2 ? suggestions : [];

  useEffect(() => {
    if (!suggestField || suggestQuery.length < 2) return;
    let cancelled = false;
    const t = setTimeout(async () => {
      try {
        const res = await apiFetch(`/customers/search?q=${encodeURIComponent(suggestQuery)}`);
        if (cancelled) return;
        const list = res.data || [];
        setSuggestions(list);
        // A complete mobile number that matches a saved customer fills whatever is still empty
        if (suggestField === 'mobile' && suggestQuery.length === 10 && list[0]?.mobile === suggestQuery) {
          const c = list[0];
          setCustomerName((v) => v || c.name || '');
          setCustomerEmail((v) => v || c.email || '');
          setCustomerGst((v) => v || c.gstNumber || '');
        }
      } catch {
        if (!cancelled) setSuggestions([]);
      }
    }, 250);
    return () => { cancelled = true; clearTimeout(t); };
  }, [suggestField, suggestQuery]);

  const pickCustomer = (c) => {
    setCustomerName(c.name || '');
    setCustomerMobile(c.mobile || '');
    setCustomerEmail(c.email || '');
    setCustomerGst(c.gstNumber || '');
    setSuggestField(null);
    setSuggestions([]);
  };

  const [searchTerm, setSearchTerm] = useState('');
  const [category, setCategory] = useState('all');
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  // Bill discount: a flat ₹ amount or a % of the items' value, applied before GST
  const [discountType, setDiscountType] = useState('amount'); // 'amount' | 'percent'
  const [discountInput, setDiscountInput] = useState('');
  // Coupon: checked by the server when applied (and again when the bill is saved); replaces the manual discount
  const [coupon, setCoupon] = useState(null);
  const [couponInput, setCouponInput] = useState('');
  const [couponOpen, setCouponOpen] = useState(false);
  const [billDiscOpen, setBillDiscOpen] = useState(false); // overall discount row folded until asked for
  const [couponBusy, setCouponBusy] = useState(false);
  // Coupons this login can apply (a branch: the ones admin sent to it; admin: all live), loaded when the coupon box opens
  const [availableCoupons, setAvailableCoupons] = useState(null);
  useEffect(() => {
    if (!couponOpen || availableCoupons) return;
    apiFetch('/coupons/available').then((d) => setAvailableCoupons(d.data || [])).catch(() => setAvailableCoupons([]));
  }, [couponOpen, availableCoupons]);
  // Checkout popup: null (closed) | 'details' (step 2) | 'generating' (animation) | 'done' (step 3)
  const [checkout, setCheckout] = useState(null);
  const [lastBill, setLastBill] = useState(null);
  const [settings, setSettings] = useState(null);
  const searchRef = useRef(null);
  const nameRef = useRef(null);

  const handlePrint = () => {
    if (!lastBill) return;
    const ok = printReceipt({
      invoice: lastBill.invoice,
      date: lastBill.createdAt,
      customerName: lastBill.customerName,
      mobile: lastBill.mobile,
      customerGst: lastBill.customerGst,
      billedBy: user?.name,
      billType: lastBill.billType,
      paymentMethod: lastBill.paymentMethod,
      items: lastBill.items,
      gross: lastBill.gross,
      itemDiscountAmount: lastBill.itemDiscountAmount,
      discountLabel: discountLabel(lastBill),
      discountAmount: lastBill.discountAmount,
      subTotal: lastBill.subTotal,
      gstAmount: lastBill.gstAmount,
      total: lastBill.total,
    }, settings || {});
    if (!ok) toast.error('Allow pop-ups to print the bill.');
  };

  // Fetch products and settings from backend
  useEffect(() => {
    apiFetch('/product/fetch?limit=100')
      .then((data) => setProducts(data.data || []))
      .catch(console.error)
      .finally(() => setLoadingProducts(false));

    apiFetch('/settings')
      .then(data => setSettings(data.data))
      .catch(() => {});

    // All three screens convert between units (Retail can sell a kg product by the piece, etc.)
    apiFetch('/billing-config')
      .then((d) => d.data && setConfig({ ...DEFAULT_BILLING_CONFIG, ...d.data }))
      .catch(() => toast.error('Could not load billing units; using defaults.'));
  }, [isRetail]);

  // Step 2 opens with the name field focused; Escape closes it (but never mid-generation)
  useEffect(() => {
    if (checkout === 'details') setTimeout(() => nameRef.current?.focus(), 50);
    if (!checkout) return;
    const onKey = (e) => { if (e.key === 'Escape' && checkout === 'details') setCheckout(null); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [checkout]);

  const categories = [...new Set(products.filter((p) => canSellIn(mode, p, config)).map((p) => p.category).filter(Boolean))].sort();

  const term = searchTerm.trim().toLowerCase();
  // Events list products that convert to litres (scoop/weight/volume, or pcs with a weight per piece);
  // Stalls list anything sold by scoop or piece; Retail lists everything
  const sellable = products.filter((p) => canSellIn(mode, p, config));
  const scoopError = mode !== 'stall' || scoopInput === '' ? null
    : !(Number(scoopInput) >= 10 && Number(scoopInput) <= 1000) ? 'Scoop size must be 10–1000 g.' : null;
  const scoopGrams = mode === 'stall' && scoopInput !== '' && !scoopError ? Number(scoopInput) : config.scoopGrams;
  // Every line stores what was sold (retail qty + unit, box size + boxes, scoops or pieces);
  // the stock quantity and price always follow from the shared conversion engine (same maths as the server)
  const withQty = (b, sg = scoopGrams) => {
    const quantity = lineQuantity(mode, b, config, sg);
    return { ...b, quantity, subtotal: money(quantity * unitPrice(b.item)) };
  };
  const lines = billItems.map((b) => withQty(b));
  // Most boxes / scoops / pieces of this line the stock allows (binary search: pcs stock rounds up to whole pieces)
  const maxCount = (b) => {
    const field = countFieldOf(b);
    const fits = (n) => lineQuantity(mode, { ...b, [field]: n }, config, scoopGrams) <= Number(b.item.stock) + STOCK_DUST;
    if (!fits(1)) return 0;
    let lo = 1, hi = 100000;
    while (lo < hi) { const mid = Math.ceil((lo + hi) / 2); if (fits(mid)) lo = mid; else hi = mid - 1; }
    return lo;
  };
  const newStallLine = (p) => ({ item: p, stallUnit: stallUnits(p, config)[0] });
  const isOut = (p) =>
    mode === 'event' ? maxCount({ item: p, boxes: 1 }) < 1
      : mode === 'stall' ? maxCount(newStallLine(p)) < 1
      : p.stock <= 0;
  const stockLeft = (p, line) => {
    if (mode === 'event') {
      const n = maxCount(line || { item: p, boxes: 1 });
      return `${n} box${n === 1 ? '' : 'es'}`;
    }
    if (mode === 'stall') {
      const l = line || newStallLine(p);
      return `${maxCount(l)} ${stallUnitOf(l, config) === 'pcs' ? 'pcs' : 'scoops'}`;
    }
    return formatStock(p.stock, p);
  };
  // ₹ for one scoop of this bill's size / one piece / one litre
  // Products whose box lists its scoop count use their own scoop; others use this bill's scoop size
  const lineScoopGrams = (p) => (hasOwnScoop(p, config) ? Math.round((ownScoopGrams(p, config) || 0) * 10) / 10 : scoopGrams);
  const stallPrice = (p, u) =>
    u === 'pcs' ? pricePer('pcs', p, config)
      : hasOwnScoop(p, config) ? pricePer('scoop', p, config)
      : (pricePer('g', p, config) || 0) * scoopGrams;
  const priceLabel = (p) => {
    if (mode === 'event') {
      const box = eventBox(p, config);
      return <>{inr(p.price)}<span className="text-xs font-normal text-gray-500">/box</span>
        {box && <span className="block text-[11px] font-medium text-gray-400">{fmtBox(box.size, box.unit)} box</span>}</>;
    }
    if (mode === 'stall') {
      const u = stallUnits(p, config)[0];
      return <>{inr(stallPrice(p, u))}<span className="text-xs font-normal text-gray-500">/{PER_WORD[u]}</span></>;
    }
    const u = retailStartUnit(p, config);
    if (u !== unitOf(p) || priceQtyOf(p) !== 1) {
      const rate = pricePer(u, p, config);
      if (rate !== null) return <>{inr(rate)}<span className="text-xs font-normal text-gray-500">/{PER_WORD[u]}</span><span className="block text-[11px] font-medium text-gray-400">₹{p.price}{perLabel(p) || '/pc'}</span></>;
    }
    return <>₹{p.price}<span className="text-xs font-normal text-gray-500">{perLabel(p)}</span></>;
  };

  const filteredProducts = sellable.filter((p) =>
    (category === 'all' || p.category === category) &&
    (!term || p.itemName.toLowerCase().includes(term) || p.sku.toLowerCase().includes(term))
  );

  const lineInBill = (id) => lines.find((b) => b.item._id === id);

  const addItem = (product) => {
    if (!isRetail) {
      const line = mode === 'event' ? { item: product, boxes: 1, weight: '' } : { ...newStallLine(product), [stallCountField(newStallLine(product), config)]: 1 };
      if (isOut(product)) { toast.error(`Not enough ${product.itemName} left for one ${countWordOf(line)}.`); return; }
      if (billItems.some((b) => b.item._id === product._id)) { changeQuantity(product._id, 1); return; }
      setBillItems([...billItems, line]);
      return;
    }
    if (product.stock <= 0) {
      toast.error(`Sorry, ${product.itemName} is out of stock!`);
      return;
    }
    if (billItems.some((b) => b.item._id === product._id)) {
      changeQuantity(product._id, 1);
      return;
    }
    // Start in the admin's default retail measure (Settings → Billing Units) when this product converts to it
    const sellUnit = retailStartUnit(product, config);
    const left = stockIn(sellUnit, product, config);
    const qty = Math.min(unitInitial({ unit: sellUnit }), sellUnit === 'pcs' ? Math.floor(left + 1e-6) : Math.floor(left * 1000 + 1e-6) / 1000);
    if (!(qty > 0)) { toast.error(`Sorry, ${product.itemName} is out of stock!`); return; }
    setBillItems([...billItems, { item: product, qty, sellUnit }]);
  };

  // Enter in the search box adds the first in-stock match (fast keyboard / barcode-scanner flow)
  const handleSearchKey = (e) => {
    if (e.key !== 'Enter') return;
    const first = filteredProducts.find((p) => !isOut(p));
    if (first) { addItem(first); setSearchTerm(''); }
  };


  // +/- buttons move by the unit's natural step (1 pcs, 0.5 kg/ltr, 100 g/ml), capped at available stock
  const changeQuantity = (id, direction) => {
    if (!isRetail) {
      setBillItems(
        billItems
          .map((b) => {
            if (b.item._id !== id) return b;
            const countField = countFieldOf(b);
            const count = Math.max(0, (Number(b[countField]) || 0) + direction);
            if (direction > 0 && count > maxCount(b)) {
              toast.error(`Only ${stockLeft(b.item, b)} of ${b.item.itemName} available!`);
              return b;
            }
            return { ...b, [countField]: count };
          })
          .filter((b) => Number(b[countFieldOf(b)]) > 0)
      );
      return;
    }
    setBillItems(
      billItems
        .map((b) => {
          if (b.item._id !== id) return b;
          const next = { ...b, qty: Math.max(0, round3((Number(b.qty) || 0) + direction * unitStep({ unit: sellUnitOf(b) }))) };
          if (direction > 0 && withQty(next).quantity > Number(b.item.stock) + STOCK_DUST) {
            toast.error(`Only ${formatStock(b.item.stock, b.item)} of ${b.item.itemName} available!`);
            return b;
          }
          return next;
        })
        .filter((b) => Number(b.qty) > 0)
    );
  };

  // Typed quantity (e.g. 0.75 kg). Empty is allowed while typing; it is validated on Continue.
  const setQuantity = (id, raw) => {
    if (!isRetail) {
      setBillItems(
        billItems.map((b) => {
          if (b.item._id !== id) return b;
          const countField = countFieldOf(b);
          if (raw === '') return { ...b, [countField]: '' };
          let n = Math.floor(parseFloat(raw));
          if (Number.isNaN(n) || n < 0) return b;
          const max = maxCount(b);
          if (n > max) { toast.error(`Only ${stockLeft(b.item, b)} of ${b.item.itemName} available!`); n = max; }
          return { ...b, [countField]: n };
        })
      );
      return;
    }
    setBillItems(
      billItems.map((b) => {
        if (b.item._id !== id) return b;
        if (raw === '') return { ...b, qty: '' };
        let q = parseFloat(raw);
        if (Number.isNaN(q) || q < 0) return b;
        const u = sellUnitOf(b);
        q = u === 'pcs' ? Math.floor(q) : round3(q);
        if (withQty({ ...b, qty: q }).quantity > Number(b.item.stock) + STOCK_DUST) {
          toast.error(`Only ${formatStock(b.item.stock, b.item)} available!`);
          const most = stockIn(u, b.item, config);
          // Everything left: to the nearest 0.001 when the server accepts that (it allows STOCK_DUST over), else rounded down
          const up = Math.round(most * 1000) / 1000;
          q = u === 'pcs' ? Math.floor(most + 1e-6)
            : withQty({ ...b, qty: up }).quantity <= Number(b.item.stock) + STOCK_DUST ? up : Math.floor(most * 1000 + 1e-6) / 1000;
        }
        return { ...b, qty: q };
      })
    );
  };

  // Retail: sell this line in another unit (e.g. a kg product by the piece); the amount is converted, not reset
  const setSellUnit = (id, u) => {
    setBillItems(billItems.map((b) => {
      if (b.item._id !== id) return b;
      const conv = convert(Number(b.qty) || 0, sellUnitOf(b), u, b.item, config);
      let qty = conv === null ? unitInitial({ unit: u }) : u === 'pcs' ? Math.max(1, Math.round(conv)) : round3(conv);
      if (!(qty > 0)) qty = unitInitial({ unit: u });
      return { ...b, sellUnit: u, qty };
    }));
  };
  // Stalls: switch a line between scoops and pieces
  const setStallUnit = (id, u) => {
    setBillItems(billItems.map((b) => {
      if (b.item._id !== id) return b;
      const next = { ...b, stallUnit: u };
      const field = stallCountField(next, config);
      if (!(Number(next[field]) > 0)) next[field] = 1;
      if (maxCount(next) < 1) { toast.error(`Not enough ${b.item.itemName} for one ${u === 'pcs' ? 'piece' : 'scoop'}.`); return b; }
      return next;
    }));
  };

  // Events: actual total weight handed over for a line (kg, typed by hand; for the record — box weights drift)
  const setLineWeight = (id, raw) =>
    setBillItems(billItems.map((b) => (b.item._id === id ? { ...b, weight: raw } : b)));
  const weightError = (b) => {
    if (mode !== 'event' || (b.weight ?? '') === '') return null;
    const v = Number(b.weight);
    return v > 0 && v <= 100000 ? null : 'Enter a valid weight.';
  };

  const removeItem = (id) => setBillItems(billItems.filter((b) => b.item._id !== id));

  // Per-product discount: each bill line keeps discType ('amount' | 'percent') and discInput (as typed)
  const setLineDiscount = (id, patch) =>
    setBillItems(billItems.map((b) => (b.item._id === id ? { ...b, ...patch } : b)));
  const lineDiscError = (b) => {
    const raw = b.discInput ?? '';
    if (raw === '') return null;
    const v = Number(raw);
    if (!(v >= 0)) return 'Enter a valid discount.';
    if ((b.discType || 'amount') === 'percent' && v > 100) return "Can't be more than 100%.";
    if ((b.discType || 'amount') === 'amount' && v > (Number(b.subtotal) || 0)) return `Can't be more than ${inr(b.subtotal)}.`;
    return null;
  };
  // An invalid line discount is ignored in the totals (and blocks Continue) rather than silently capped
  const pricedLines = lines.map((b) => ({
    ...b,
    discount: !lineDiscError(b) && Number(b.discInput) > 0 ? { type: b.discType || 'amount', value: Number(b.discInput) } : undefined,
  }));
  const lineDiscountErrorOf = lines.map(lineDiscError);
  const firstLineDiscError = lines.findIndex((_, i) => lineDiscountErrorOf[i]);

  // Items priced "incl. GST" add nothing on top; others get +5% (same rule as the server)
  const discountValue = Number(discountInput) || 0;
  const undiscounted = billTotals(pricedLines);
  const couponShort = coupon && coupon.minBill > 0 && undiscounted.net < coupon.minBill ? coupon.minBill - undiscounted.net : 0;
  const couponAmount = coupon && !couponShort ? couponDiscount(coupon, undiscounted.net) : 0;
  const discountError =
    coupon ? null
      : discountInput === '' ? null
      : !(Number(discountInput) >= 0) ? 'Enter a valid discount.'
      : discountType === 'percent' && discountValue > 100 ? "Discount can't be more than 100%."
      : discountType === 'amount' && discountValue > undiscounted.net ? `Discount can't be more than ${inr(undiscounted.net)}.`
      : null;
  // An invalid discount is ignored in the totals (and blocks Continue) rather than silently capped
  const { gross, itemDiscount, lineDiscounts, discountAmount, subTotal, gstAmount, total } = coupon
    ? billTotals(pricedLines, { type: 'amount', value: couponAmount })
    : discountError
      ? undiscounted
      : billTotals(pricedLines, { type: discountType, value: discountValue });
  const anyDiscount = itemDiscount > 0 || discountAmount > 0;
  const discLabel = discountLabel({ discountAmount, discountType, discountValue, couponCode: coupon?.code });

  const applyCoupon = async (e, picked) => {
    e?.preventDefault();
    const code = (picked || couponInput).trim().toUpperCase();
    if (picked) setCouponInput(picked);
    if (!code) return;
    setCouponBusy(true);
    try {
      const res = await apiFetch('/coupons/validate', { method: 'POST', body: { code, gross: undiscounted.net, billType: mode } });
      setCoupon(res.data);
      setDiscountInput('');
      toast.success(`${res.data.code} applied: ${offerText(res.data)}`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setCouponBusy(false);
    }
  };
  const removeCoupon = () => { setCoupon(null); setCouponInput(''); };
  const hasInclusive = lines.some((b) => b.item.gstIncluded);
  const eventTotal = (u) => (mode === 'event' ? lines.reduce((s, b) => { const box = eventBox(b.item, config); return s + (box?.unit === u ? box.size * (Number(b.boxes) || 0) : 0); }, 0) : 0);
  const totalLitres = round3(eventTotal('ltr'));
  const totalKg = round3(eventTotal('kg'));
  const totalBoxes = mode === 'event' ? lines.reduce((s, b) => s + (Number(b.boxes) || 0), 0) : 0;
  const totalWeight = mode === 'event' ? round3(lines.reduce((s, b) => s + (Number(b.weight) > 0 ? Number(b.weight) : 0), 0)) : 0;
  const totalScoops = mode === 'stall' ? lines.reduce((s, b) => s + (stallUnitOf(b, config) === 'pcs' ? 0 : Number(b.scoops) || 0), 0) : 0;
  const totalPieces = mode === 'stall' ? lines.reduce((s, b) => s + (stallUnitOf(b, config) === 'pcs' ? Number(b.pieces) || 0 : 0), 0) : 0;

  const clearBill = () => {
    setBillItems([]);
    setCustomerName('');
    setCustomerMobile('');
    setCustomerEmail('');
    setCustomerGst('');
    setPaymentMethod('Cash');
    setDiscountInput('');
    setDiscountType('amount');
    setBillDiscOpen(false);
    setCoupon(null);
    setCouponInput('');
    setCouponOpen(false);
  };

  // Step 1 -> 2
  const goToCustomer = () => {
    if (billItems.length === 0) { toast.error('Add at least one product.'); return; }
    if (lines.some((b) => !(Number(b.quantity) > 0))) { toast.error(isRetail ? 'Enter a quantity greater than 0 for every product.' : (mode === 'event' ? 'Enter at least 1 box for every product.' : 'Enter at least 1 scoop or piece for every product.')); return; }
    if (scoopError) { toast.error(scoopError); return; }
    const badWeight = lines.find((b) => weightError(b));
    if (badWeight) { toast.error(`${badWeight.item.itemName}: total weight must be a number above 0 (kg).`); return; }
    const over = lines.find((b) => b.quantity > Number(b.item.stock) + STOCK_DUST);
    if (over) { toast.error(`Only ${stockLeft(over.item, over)} of ${over.item.itemName} available.`); return; }
    if (firstLineDiscError >= 0) { toast.error(`${lines[firstLineDiscError].item.itemName} discount: ${lineDiscountErrorOf[firstLineDiscError]}`); return; }
    if (discountError) { toast.error(discountError); return; }
    if (couponShort) { toast.error(`Add ${inr(couponShort)} more to use ${coupon.code}, or remove the coupon.`); return; }
    setOrderOpen(false);
    setCheckout('details');
  };

  // Step 2 -> animation -> 3
  const handleGenerateBill = async (e) => {
    e?.preventDefault();
    if (!customerName.trim()) { toast.error('Customer name is required.'); return; }
    if (!/^[0-9]{10}$/.test(customerMobile)) { toast.error('Enter a valid 10-digit mobile number.'); return; }
    const gst = customerGst.trim().toUpperCase();

    setCheckout('generating');
    try {
      const payload = {
        customerName: customerName.trim(),
        mobileNumber: customerMobile,
        customerEmail: customerEmail.trim(),
        customerGstNumber: gst,
        paymentMethod,
        billType: mode,
        products: pricedLines.map((b) => ({
          ...(mode === 'event' ? { productId: b.item._id, boxes: Number(b.boxes), ...(Number(b.weight) > 0 ? { totalWeight: round3(Number(b.weight)) } : {}) }
            : mode === 'stall' ? (stallUnitOf(b, config) === 'pcs' ? { productId: b.item._id, pieces: Number(b.pieces) } : { productId: b.item._id, scoops: Number(b.scoops) })
            : { productId: b.item._id, quantity: Number(b.qty), ...(sellUnitOf(b) !== unitOf(b.item) ? { sellUnit: sellUnitOf(b) } : {}) }),
          ...(b.discount ? { discountType: b.discount.type, discountValue: b.discount.value } : {}),
        })),
        ...(mode === 'stall' ? { scoopGrams } : {}),
        ...(coupon ? { couponCode: coupon.code } : discountAmount > 0 ? { discountType, discountValue } : {}),
      };
      const [res] = await Promise.all([
        apiFetch('/bill/add', { method: 'POST', body: payload }),
        new Promise((r) => setTimeout(r, MIN_ANIMATION_MS)),
      ]);
      const emailSent = customerEmail.trim() !== '';
      setLastBill({
        customerName: customerName.trim(),
        mobile: customerMobile,
        email: customerEmail.trim(),
        customerGst: gst,
        invoice: res.data?.invoiceNumber,
        subTotal: res.data?.subTotal ?? subTotal,
        gstAmount: res.data?.gstAmount ?? gstAmount,
        total: res.data?.totalAmount ?? total,
        gross,
        itemDiscountAmount: res.data?.itemDiscountAmount ?? itemDiscount,
        discountType: res.data?.discountType ?? discountType,
        discountValue: res.data?.discountValue ?? discountValue,
        discountAmount: res.data?.discountAmount ?? discountAmount,
        couponCode: res.data?.couponCode || undefined,
        paymentMethod,
        emailSent,
        date: new Date().toLocaleDateString(),
        createdAt: res.data?.createdAt || new Date().toISOString(),
        billType: mode,
        items: pricedLines.map((b, i) => ({ name: b.item.itemName, qty: lineCountLabel(mode, b, config) + (mode === 'stall' && stallUnitOf(b, config) !== 'pcs' && lineScoopGrams(b.item) > 0 ? ` (${lineScoopGrams(b.item)} g)` : ''),
          ...(mode === 'event' ? { boxes: Number(b.boxes), boxSize: eventBox(b.item, config)?.size, boxUnit: eventBox(b.item, config)?.unit, ...(Number(b.weight) > 0 ? { totalWeight: round3(Number(b.weight)) } : {}) } : {}),
          ...(mode === 'stall' && stallUnitOf(b, config) !== 'pcs' ? { scoops: Number(b.scoops), scoopGrams: lineScoopGrams(b.item) } : {}),
          ...(mode === 'stall' && stallUnitOf(b, config) === 'pcs' ? { soldQty: Number(b.pieces), soldUnit: 'pcs' } : {}),
          ...(isRetail && sellUnitOf(b) !== unitOf(b.item) ? { soldQty: Number(b.qty), soldUnit: sellUnitOf(b) } : {}),
          price: b.item.price, per: perLabel(b.item), quantity: b.quantity, unit: unitOf(b.item), priceQty: b.item.priceQty, total: b.subtotal, gstIncluded: !!b.item.gstIncluded,
          ...(() => {
            const saved = res.data?.products?.[i];
            const amt = saved ? Number(saved.discountAmount) || 0 : lineDiscounts[i];
            return amt > 0 ? { discountAmount: amt, discountLabel: lineDiscountLabel(saved || { discountAmount: amt, discountType: b.discount?.type, discountValue: b.discount?.value }) } : {};
          })() }))
      });
      setCheckout('done');
      clearBill();
      // Refresh products to reflect updated stock
      apiFetch('/product/fetch?limit=100').then((d) => setProducts(d.data || []));
    } catch (err) {
      toast.error(err.message);
      setCheckout('details'); // keep everything entered so it can be retried
    }
  };

  const sendWhatsApp = () => {
    if (!lastBill) return;

    const text = buildBillMessage({
      customerName: lastBill.customerName,
      invoice: lastBill.invoice,
      items: lastBill.items,
      subTotal: lastBill.subTotal,
      gstAmount: lastBill.gstAmount,
      total: lastBill.total,
      gross: lastBill.gross,
      itemDiscountAmount: lastBill.itemDiscountAmount,
      discountLabel: discountLabel(lastBill),
      discountAmount: lastBill.discountAmount,
      paymentMethod: lastBill.paymentMethod,
      gstNumber: settings?.gstNumber,
    });

    const url = `https://wa.me/91${lastBill.mobile}?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const startNewBill = () => {
    setCheckout(null);
    setLastBill(null);
    setTimeout(() => searchRef.current?.focus(), 50);
  };

  const itemCount = lines.length;
  useEffect(() => {
    if (wide || !orderOpen) return undefined;
    const onKey = (e) => e.key === 'Escape' && setOrderOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [wide, orderOpen]);
  const today = new Date().toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });

  return (
    <div className="animate-fade-in-up">
      <div ref={layoutRef} className="mx-auto max-w-screen-2xl space-y-4 sm:space-y-6">
        {/* Header */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm">
          <div className="p-4 sm:p-5 flex items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <span className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0"><modeInfo.icon size={22} /></span>
              <div className="min-w-0">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-gray-900 leading-tight">{modeInfo.title}</h1>
                <p className="mt-0.5 text-xs sm:text-sm text-gray-500">
                  {modeInfo.blurb}
                  {mode === 'event' && <> · Box size comes from the product; enter the number of boxes and the actual total weight</>}
                  {mode === 'stall' && <> · {scoopGrams} g per scoop · pcs items by the piece</>}
                  {!isRetail && user?.role === 'admin' && <> · <Link to="/settings#billing-units" className="font-medium text-emerald-700 hover:underline">Change units</Link></>}
                </p>
              </div>
            </div>
            <div className="hidden lg:flex flex-wrap justify-end gap-2 text-xs font-medium whitespace-nowrap">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-gray-50 border border-gray-100 text-gray-600"><Calendar size={14} /> {today}</span>
              {user?.name && <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-gray-50 border border-gray-100 text-gray-600"><UserRound size={14} /> {user.name}</span>}
            </div>
          </div>
          <div className="px-4 sm:px-5 py-3 border-t border-gray-100 bg-gray-50/60 rounded-b-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <ModeTabs current={mode} />
            <Steps current={1} />
          </div>
        </div>

        <div className={wide ? 'grid grid-cols-[minmax(0,1fr)_clamp(330px,34%,420px)] gap-5 2xl:gap-6 items-start' : 'grid grid-cols-1 gap-4'}>
          {/* Left – Product catalogue */}
          <section className="bg-white rounded-2xl border border-gray-100 shadow-sm min-w-0">
            <div className="p-3 sm:p-5 space-y-3 border-b border-gray-100">
              <div className="relative">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" size={18} />
                <input
                  ref={searchRef}
                  type="text"
                  placeholder={loadingProducts ? 'Loading products...' : 'Search name or SKU'}
                  title="Press Enter to add the first match"
                  enterKeyHint="done"
                  value={searchTerm}
                  disabled={loadingProducts}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  onKeyDown={handleSearchKey}
                  className="w-full h-12 pl-11 pr-10 [@media(hover:hover)]:pr-28 border border-gray-200 bg-white outline-none text-gray-900 placeholder-gray-400"
                />
                {searchTerm && filteredProducts.some((p) => !isOut(p)) && (
                  <span className="hidden [@media(hover:hover)]:inline-flex absolute right-11 top-1/2 -translate-y-1/2 items-center gap-1 text-[11px] text-gray-400 pointer-events-none">
                    <kbd className="px-1.5 py-0.5 rounded border border-gray-200 font-sans">Enter</kbd> adds
                  </span>
                )}
                {searchTerm && (
                  <button type="button" onClick={() => { setSearchTerm(''); searchRef.current?.focus(); }} aria-label="Clear search"
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-100">
                    <X size={16} />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-3">
              {categories.length > 1 && (
                <div className="flex-1 min-w-0 flex gap-2 overflow-x-auto pb-1 -mx-1 px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  {['all', ...categories].map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setCategory(c)}
                      className={`shrink-0 px-4 h-9 text-sm font-medium capitalize border transition-colors ${category === c ? 'bg-emerald-700 border-emerald-700 text-white' : 'bg-white border-gray-200 text-gray-600 hover:border-emerald-500 hover:text-emerald-700'}`}
                    >
                      {c === 'all' ? 'All' : c}
                    </button>
                  ))}
                </div>
              )}
              {!loadingProducts && (
                <span className="ml-auto shrink-0 pb-1 text-xs font-medium text-gray-400 tabular-nums">
                  {filteredProducts.length} {filteredProducts.length === 1 ? 'product' : 'products'}
                </span>
              )}
              </div>
            </div>

            <div className="p-3 sm:p-5">
              {loadingProducts ? (
                <div className="grid gap-2.5 sm:gap-3 grid-cols-[repeat(auto-fill,minmax(min(11rem,calc(50%_-_0.375rem)),1fr))]">
                  {Array.from({ length: 8 }).map((_, i) => (
                    <div key={i} className="rounded-xl border border-gray-100 overflow-hidden animate-pulse">
                      <div className="aspect-[4/3] bg-gray-100" />
                      <div className="p-3 space-y-2"><div className="h-3 bg-gray-100 rounded w-3/4" /><div className="h-3 bg-gray-100 rounded w-1/2" /></div>
                    </div>
                  ))}
                </div>
              ) : filteredProducts.length === 0 ? (
                <div className="py-16 text-center">
                  <IceCreamCone size={40} strokeWidth={1.25} className="mx-auto text-gray-300" />
                  <p className="mt-3 font-medium text-gray-700">No products found</p>
                  <p className="text-sm text-gray-500">
                    {!products.length ? 'Add products on the Stock page first.'
                      : !sellable.length ? `${modeInfo.label} billing needs products stocked in scoops, g, kg, ml or ltr. Set the unit on the Stock page.`
                      : 'Try another name, SKU or category.'}
                  </p>
                </div>
              ) : (
                <div className="grid gap-2.5 sm:gap-3 grid-cols-[repeat(auto-fill,minmax(min(11rem,calc(50%_-_0.375rem)),1fr))]">
                  {filteredProducts.map((p) => {
                    const out = isOut(p);
                    const inBill = lineInBill(p._id);
                    return (
                      <button
                        key={p._id}
                        type="button"
                        onClick={() => addItem(p)}
                        disabled={out}
                        className={`sb-square group relative flex flex-col text-left bg-white border rounded-2xl overflow-hidden transition-all duration-200 ${inBill ? 'border-emerald-600 ring-2 ring-emerald-600/15 shadow-sm' : 'border-gray-200 hover:border-emerald-400 hover:shadow-md hover:-translate-y-0.5'} ${out ? 'opacity-55 cursor-not-allowed hover:translate-y-0' : ''}`}
                      >
                        <div className="relative aspect-[16/10] bg-gray-50 overflow-hidden">
                          <ProductThumb product={p} className="w-full h-full transition-transform duration-300 group-hover:scale-105" />
                          {inBill && (
                            <span className="absolute top-2 right-2 min-w-[1.75rem] h-7 px-2.5 rounded-full bg-emerald-700 text-white text-xs font-bold flex items-center justify-center shadow">
                              {lineCountLabel(mode, inBill, config)}
                            </span>
                          )}
                          {p.category && <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-white/90 text-[10px] font-semibold uppercase tracking-wider text-gray-600">{p.category}</span>}
                          {out && <span className="absolute inset-x-0 bottom-0 bg-gray-900/80 text-white text-[11px] font-semibold uppercase tracking-wider text-center py-1">Out of stock</span>}
                        </div>
                        <div className="flex-1 flex flex-col p-3">
                          <div className="font-semibold text-gray-900 text-sm leading-snug line-clamp-2 min-h-[2.5rem] break-words">{p.itemName}</div>
                          <div className="mt-2 flex items-end justify-between gap-2">
                            <div className="min-w-0 font-bold text-base text-emerald-700 leading-tight">{priceLabel(p)}</div>
                            {!out && (
                              <span className={`shrink-0 w-8 h-8 rounded-full flex items-center justify-center transition-colors ${inBill ? 'bg-emerald-700 text-white' : 'bg-emerald-50 text-emerald-700 group-hover:bg-emerald-700 group-hover:text-white'}`} aria-hidden="true">
                                <Plus size={16} />
                              </span>
                            )}
                          </div>
                          <div className="mt-2 pt-2 border-t border-gray-100 flex items-center gap-1.5 text-[11px] font-medium min-w-0">
                            <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${out ? 'bg-red-500' : isLowStock(p) ? 'bg-amber-500' : 'bg-emerald-500'}`} />
                            <span className={`truncate ${isLowStock(p) && !out ? 'text-amber-600' : 'text-gray-500'}`}>
                              {out ? (isRetail ? 'None left' : `Not enough for a ${mode === 'event' ? 'box' : countWordOf(newStallLine(p))}`) : `${stockLeft(p)} left`}
                              {!isRetail && <span className="text-gray-400"> · {formatQty(p.stock, unitOf(p))} in stock</span>}
                            </span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </section>

          {/* Right – Order (products + quantities) */}
          {/* Narrow layouts show the order as a sheet / drawer. It is portalled to <body> because the page wrapper's
              entry animation uses a transform, which would otherwise trap position:fixed inside the page. */}
          {(() => {
            const panel = (
              <>
                {!wide && orderOpen && <div className="fixed inset-0 z-[45] bg-black/40 animate-fade-in" onClick={() => setOrderOpen(false)} aria-hidden="true" />}
                <aside
                  aria-label="Order"
                  {...(!wide && orderOpen ? { role: 'dialog', 'aria-modal': true } : {})}
                  className={wide
                    // Pinned under the top bar while the product grid scrolls; the order scrolls inside it
                    ? 'sticky top-20 sm:top-[5.5rem] md:top-24 max-h-[calc(100dvh-8.5rem)] sm:max-h-[calc(100dvh-9.5rem)] md:max-h-[calc(100dvh-11rem)] overflow-y-auto overscroll-contain bg-white rounded-2xl border border-gray-100 shadow-sm flex flex-col'
                    : orderOpen
                      ? 'bill-sheet fixed z-[46] inset-x-0 bottom-0 max-h-[90dvh] rounded-t-3xl sm:inset-x-auto sm:right-0 sm:top-0 sm:bottom-0 sm:max-h-none sm:w-[min(440px,100%)] sm:rounded-none sm:rounded-l-3xl bg-white shadow-2xl flex flex-col overflow-y-auto overscroll-contain'
                      : 'hidden'}
                >
                  {!wide && <div className="sm:hidden flex justify-center pt-2 pb-1 bg-gray-900"><span className="w-10 h-1 rounded-full bg-white/30" /></div>}
                  <div className={`sticky top-0 ${wide ? 'rounded-t-2xl' : ''} z-10 px-4 sm:px-5 py-3 bg-gray-900 text-white flex items-center justify-between gap-2`}>
                    <div className="flex items-center gap-2.5 min-w-0">
                      <ShoppingBag size={20} />
                      <h2 className="text-lg font-semibold">Order</h2>
                      {itemCount > 0 && <span className="px-2 py-0.5 rounded-full bg-white/15 text-xs font-semibold">{itemCount} {itemCount === 1 ? 'item' : 'items'}</span>}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {itemCount > 0 && (
                        <button type="button" onClick={clearBill} className="text-sm font-medium text-white/80 hover:text-white px-3 py-1.5 hover:bg-white/10">
                          Clear
                        </button>
                      )}
                      {!wide && (
                        <button type="button" onClick={() => setOrderOpen(false)} aria-label="Close order" className="p-2 text-white/80 hover:text-white hover:bg-white/10">
                          <X size={18} />
                        </button>
                      )}
                    </div>
                  </div>

                  {mode === 'stall' && <ScoopSize value={scoopInput} onChange={setScoopInput} fallback={config.scoopGrams} error={scoopError} />}

                  <div className="px-4 sm:px-5">
                    {itemCount === 0 ? (
                      <div className="py-8 text-center">
                        <div className="w-12 h-12 mx-auto rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center"><ShoppingBag size={22} /></div>
                        <p className="mt-3 font-medium text-gray-700">No items yet</p>
                        <p className="text-sm text-gray-500">{mode === 'event' ? 'Tap a flavour, enter the number of boxes, then the actual total weight.' : mode === 'stall' ? 'Tap a flavour to add a scoop or piece; tap again for more.' : 'Tap a product to add it, then set the quantity and unit.'}</p>
                      </div>
                    ) : (
                      <ul className="divide-y divide-gray-100">
                        {lines.map((bi, idx) => {
                          const id = bi.item._id;
                          const over = bi.quantity > Number(bi.item.stock) + STOCK_DUST;
                          const discShown = bi.discOpen || (bi.discInput ?? '') !== '';
                          const box = mode === 'event' ? eventBox(bi.item, config) : null;
                          return (
                            <li key={id} className="py-2.5 bill-rise">
                              {/* Row 1: name + amount */}
                              <div className="flex items-baseline justify-between gap-3">
                                <div className="min-w-0 flex items-baseline gap-1.5">
                                  <span className="font-semibold text-gray-900 text-sm truncate" title={bi.item.itemName}>{bi.item.itemName}</span>
                                  {bi.item.gstIncluded && <span className="shrink-0 px-1 rounded bg-emerald-100 text-emerald-700 text-[9px] font-bold uppercase leading-4" title="Price includes GST">incl</span>}
                                </div>
                                <div className="shrink-0 text-right tabular-nums">
                                  {lineDiscounts[idx] > 0 && <span className="mr-1.5 text-[11px] text-gray-400 line-through">{inr(bi.subtotal)}</span>}
                                  <span className={`font-bold text-sm ${lineDiscounts[idx] > 0 ? 'text-emerald-700' : 'text-gray-900'}`}>{inr(bi.subtotal - (lineDiscounts[idx] || 0))}</span>
                                </div>
                              </div>
                              {/* Row 2: rate + stock it uses */}
                              <div className={`mt-0.5 text-[11px] truncate ${over ? 'text-red-600 font-medium' : 'text-gray-500'}`}>
                                {mode === 'event' ? <>{inr(bi.item.price)} per box · {over ? 'only ' : ''}{stockLeft(bi.item, bi)} in stock{Number(bi.weight) > 0 && Number(bi.boxes) > 0 && <> · ≈{formatQty(round3(Number(bi.weight) / Number(bi.boxes)))} kg per box</>}</>
                                  : mode === 'stall' ? <>{inr(stallPrice(bi.item, stallUnitOf(bi, config)))}/{PER_WORD[stallUnitOf(bi, config)]}</>
                                  : sellUnitOf(bi) !== unitOf(bi.item) ? <>{inr(pricePer(sellUnitOf(bi), bi.item, config))}/{PER_WORD[sellUnitOf(bi)]} · ₹{bi.item.price}{perLabel(bi.item) || '/pc'}</>
                                  : <>₹{bi.item.price}{perLabel(bi.item)}</>}
                                {mode !== 'event' && (!isRetail || sellUnitOf(bi) !== unitOf(bi.item) || over) && (
                                  <> · {over ? 'only ' : 'uses '}{formatQty(over ? bi.item.stock : bi.quantity, unitOf(bi.item))}{unitOf(bi.item) === 'pcs' ? ' pcs' : ''}{over ? ' in stock' : ` of ${formatQty(bi.item.stock, unitOf(bi.item))}${unitOf(bi.item) === 'pcs' ? ' pcs' : ''}`}</>
                                )}
                              </div>
                              {/* Events row 3: Box size (from product) · No. of boxes · Total weight · actions, in aligned columns */}
                              {mode === 'event' ? (
                                <div className="mt-2 grid grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)_minmax(0,1.1fr)_auto] items-end gap-2">
                                  <div className="min-w-0">
                                    <span className="block mb-1 text-[10px] font-semibold uppercase tracking-wide text-gray-400">Box size</span>
                                    <div title="Box size from the product" className={`${EV_FIELD} justify-center bg-gray-50 text-gray-700 font-semibold`}>
                                      {box ? fmtBox(box.size, box.unit) : '—'}
                                    </div>
                                  </div>
                                  <div className="min-w-0">
                                    <label htmlFor={`boxes-${id}`} className="block mb-1 text-[10px] font-semibold uppercase tracking-wide text-gray-400">No. of boxes</label>
                                    <div className={`${EV_FIELD} justify-between px-0.5 bg-white`}>
                                      <button type="button" onClick={() => changeQuantity(id, -1)} aria-label={`Decrease ${bi.item.itemName}`}
                                        className="w-7 h-7 shrink-0 rounded-md hover:bg-gray-100 flex items-center justify-center text-gray-600">
                                        <Minus size={14} />
                                      </button>
                                      <input id={`boxes-${id}`} type="number" inputMode="numeric" min="0" step="1"
                                        value={bi.boxes} onChange={(e) => setQuantity(id, e.target.value)}
                                        aria-label={`Number of boxes of ${bi.item.itemName}`}
                                        className="w-full min-w-0 h-full text-center font-semibold text-sm text-gray-900 bg-transparent !border-0 !shadow-none outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none" />
                                      <button type="button" onClick={() => changeQuantity(id, 1)} aria-label={`Increase ${bi.item.itemName}`}
                                        className="w-7 h-7 shrink-0 rounded-md hover:bg-gray-100 flex items-center justify-center text-gray-600">
                                        <Plus size={14} />
                                      </button>
                                    </div>
                                  </div>
                                  <div className="min-w-0">
                                    <label htmlFor={`weight-${id}`} className="block mb-1 text-[10px] font-semibold uppercase tracking-wide text-gray-400">Total weight</label>
                                    <div className={`${EV_FIELD} bg-white ${weightError(bi) ? '!border-red-400' : ''} focus-within:border-emerald-500`}>
                                      <input id={`weight-${id}`} type="number" inputMode="decimal" min="0" step="0.001"
                                        value={bi.weight ?? ''} onChange={(e) => setLineWeight(id, e.target.value)}
                                        aria-invalid={!!weightError(bi)}
                                        className="w-full min-w-0 h-full pl-2 text-right font-semibold text-sm text-gray-900 bg-transparent !border-0 !shadow-none outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none" />
                                      <span className="shrink-0 pl-1 pr-2 text-xs text-gray-400">kg</span>
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-0.5">
                                    <button type="button" onClick={() => setLineDiscount(id, discShown ? { discInput: '', discOpen: false } : { discOpen: true })}
                                      aria-label={discShown ? `Remove discount on ${bi.item.itemName}` : `Add discount on ${bi.item.itemName}`} aria-pressed={discShown}
                                      title={discShown ? 'Remove item discount' : 'Item discount'}
                                      className={`w-8 ${EV_H} rounded-lg flex items-center justify-center transition-colors ${discShown ? 'bg-emerald-50 text-emerald-700' : 'text-gray-400 hover:text-emerald-700 hover:bg-emerald-50'}`}>
                                      <Tag size={15} />
                                    </button>
                                    <button type="button" onClick={() => removeItem(id)} aria-label={`Remove ${bi.item.itemName}`} title="Remove"
                                      className={`w-8 ${EV_H} rounded-lg flex items-center justify-center text-gray-400 hover:text-red-600 hover:bg-red-50`}>
                                      <Trash2 size={15} />
                                    </button>
                                  </div>
                                </div>
                              ) : (
                              <div className="mt-1.5 flex items-center gap-1.5">
                                <div className="flex items-center border border-gray-200 rounded-full p-0.5 shrink-0">
                                  <button type="button" onClick={() => changeQuantity(id, -1)} aria-label={`Decrease ${bi.item.itemName}`}
                                    className={`w-7 h-7 ${TAP_SQ} shrink-0 rounded-full hover:bg-gray-100 flex items-center justify-center text-gray-600`}>
                                    <Minus size={14} />
                                  </button>
                                  <input
                                    type="number"
                                    inputMode="decimal"
                                    min="0"
                                    step={isRetail ? unitStep({ unit: sellUnitOf(bi) }) : 1}
                                    value={bi[countFieldOf(bi)]}
                                    onChange={(e) => setQuantity(id, e.target.value)}
                                    aria-label={isRetail ? `Quantity in ${sellUnitOf(bi)}` : `Number of ${countWordOf(bi)}s`}
                                    className="w-10 h-7 text-center font-semibold text-sm text-gray-900 bg-transparent !border-0 !shadow-none outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                                  />
                                  {isRetail ? (
                                    retailUnits(bi.item, config).length > 1 ? (
                                      <select value={sellUnitOf(bi)} onChange={(e) => setSellUnit(id, e.target.value)} aria-label={`Unit for ${bi.item.itemName}`}
                                        className="h-7 pl-1 pr-0.5 text-xs font-semibold text-gray-700 bg-gray-50 border-0 rounded outline-none cursor-pointer">
                                        {retailUnits(bi.item, config).map((u) => <option key={u} value={u}>{UNIT_WORD[u]}</option>)}
                                      </select>
                                    ) : unitOf(bi.item) !== 'pcs' && <span className="text-xs text-gray-400 pr-1">{UNIT_WORD[unitOf(bi.item)]}</span>
                                  ) : mode === 'stall' && stallUnits(bi.item, config).length > 1 ? (
                                    <select value={stallUnitOf(bi, config)} onChange={(e) => setStallUnit(id, e.target.value)} aria-label={`Scoops or pieces for ${bi.item.itemName}`}
                                      className="h-7 pl-1 pr-0.5 text-xs font-semibold text-gray-700 bg-gray-50 border-0 rounded outline-none cursor-pointer">
                                      {stallUnits(bi.item, config).map((u) => <option key={u} value={u}>{u === 'pcs' ? 'pcs' : 'scoops'}</option>)}
                                    </select>
                                  ) : <span className="text-xs text-gray-400 pr-1">{mode === 'event' ? (Number(bi.boxes) === 1 ? 'box' : 'boxes') : stallUnitOf(bi, config) === 'pcs' ? 'pcs' : (Number(bi.scoops) === 1 ? 'scoop' : 'scoops')}</span>}
                                  <button type="button" onClick={() => changeQuantity(id, 1)} aria-label={`Increase ${bi.item.itemName}`}
                                    className={`w-7 h-7 ${TAP_SQ} shrink-0 rounded-full hover:bg-gray-100 flex items-center justify-center text-gray-600`}>
                                    <Plus size={14} />
                                  </button>
                                </div>
                                <span className="flex-1" />
                                <button type="button" onClick={() => setLineDiscount(id, discShown ? { discInput: '', discOpen: false } : { discOpen: true })}
                                  aria-label={discShown ? `Remove discount on ${bi.item.itemName}` : `Add discount on ${bi.item.itemName}`} aria-pressed={discShown}
                                  title={discShown ? 'Remove item discount' : 'Item discount'}
                                  className={`shrink-0 w-8 h-8 ${TAP_SQ} rounded-lg flex items-center justify-center transition-colors ${discShown ? 'bg-emerald-50 text-emerald-700' : 'text-gray-400 hover:text-emerald-700 hover:bg-emerald-50'}`}>
                                  <Tag size={15} />
                                </button>
                                <button type="button" onClick={() => removeItem(id)} aria-label={`Remove ${bi.item.itemName}`} title="Remove"
                                  className={`shrink-0 w-8 h-8 ${TAP_SQ} rounded-lg flex items-center justify-center text-gray-400 hover:text-red-600 hover:bg-red-50`}>
                                  <Trash2 size={15} />
                                </button>
                              </div>
                              )}
                              {/* Optional row: item discount */}
                              {discShown && (
                                <div className="mt-1.5 flex items-center gap-1.5">
                                  <div role="radiogroup" aria-label={`Discount type for ${bi.item.itemName}`} className="flex shrink-0 border border-gray-200 rounded-lg overflow-hidden bg-white">
                                    {[['amount', '₹'], ['percent', '%']].map(([t, sym]) => (
                                      <button key={t} type="button" role="radio" aria-checked={(bi.discType || 'amount') === t}
                                        aria-label={t === 'amount' ? 'Item discount in rupees' : 'Item discount in percent'}
                                        onClick={() => setLineDiscount(id, { discType: t })}
                                        className={`w-8 h-8 text-xs font-semibold transition-colors ${(bi.discType || 'amount') === t ? 'bg-gray-900 text-white' : 'text-gray-600 hover:bg-gray-100'}`}>
                                        {sym}
                                      </button>
                                    ))}
                                  </div>
                                  <input
                                    type="number"
                                    inputMode="decimal"
                                    min="0"
                                    step="0.01"
                                    autoFocus={bi.discOpen && (bi.discInput ?? '') === ''}
                                    placeholder="Item discount"
                                    value={bi.discInput ?? ''}
                                    onChange={(e) => setLineDiscount(id, { discInput: e.target.value })}
                                    aria-label={`Discount for ${bi.item.itemName}`}
                                    aria-invalid={!!lineDiscountErrorOf[idx]}
                                    className={`flex-1 min-w-0 h-8 px-2.5 border rounded-lg bg-white text-xs outline-none ${lineDiscountErrorOf[idx] ? 'border-red-400' : 'border-gray-200'} [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none`}
                                  />
                                  <span className={`shrink-0 text-[11px] font-medium ${lineDiscountErrorOf[idx] ? 'text-red-600' : 'text-emerald-700'}`}>
                                    {lineDiscountErrorOf[idx] ? 'Invalid' : lineDiscounts[idx] > 0 ? `−${inr(lineDiscounts[idx])}` : ''}
                                  </span>
                                </div>
                              )}
                              {discShown && lineDiscountErrorOf[idx] && <p className="mt-1 text-[11px] text-red-600">{lineDiscountErrorOf[idx]}</p>}
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>

                  {itemCount > 0 && (
                    <div className="px-4 sm:px-5 py-3 border-t border-gray-100 bg-gray-50/60 space-y-2.5">
                      {/* Coupon / overall discount: folded into two small buttons until needed */}
                      {coupon ? (
                        <div className={`flex items-center gap-2.5 px-3 py-2 rounded-lg border ${couponShort ? 'border-amber-300 bg-amber-50' : 'border-emerald-300 bg-emerald-50'}`}>
                          <TicketPercent size={18} className={couponShort ? 'text-amber-600 shrink-0' : 'text-emerald-700 shrink-0'} />
                          <div className="flex-1 min-w-0 leading-tight">
                            <div className="font-mono font-bold text-sm text-gray-900 tracking-wider">{coupon.code}</div>
                            <div className={`text-[11px] truncate ${couponShort ? 'text-amber-700' : 'text-emerald-800'}`}>
                              {couponShort ? `Add ${inr(couponShort)} more to use this coupon` : `${offerText(coupon)} · saves ${inr(couponAmount)}`}
                            </div>
                          </div>
                          <button type="button" onClick={removeCoupon} aria-label="Remove coupon" className="p-1.5 text-gray-400 hover:text-gray-700 hover:bg-white rounded"><X size={15} /></button>
                        </div>
                      ) : couponOpen ? (
                        <form onSubmit={applyCoupon} className="space-y-1.5">
                          <div className="flex gap-1.5">
                          <input id="bill-coupon" type="text" autoFocus autoComplete="off" maxLength={20} placeholder="Coupon code" aria-label="Coupon code" value={couponInput}
                            onChange={(e) => setCouponInput(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''))}
                            className="flex-1 min-w-0 h-9 px-3 border border-gray-200 rounded-lg bg-white text-sm font-mono tracking-wider outline-none placeholder:font-sans placeholder:tracking-normal" />
                          <button type="submit" disabled={!couponInput.trim() || couponBusy}
                            className="h-9 px-3.5 rounded-lg bg-gray-900 hover:bg-gray-800 disabled:opacity-50 text-white text-sm font-semibold flex items-center gap-1.5">
                            {couponBusy ? <Loader2 size={14} className="animate-spin" /> : null} Apply
                          </button>
                          <button type="button" onClick={() => { setCouponOpen(false); setCouponInput(''); }} aria-label="Close coupon"
                            className="w-9 h-9 flex items-center justify-center text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-lg"><X size={15} /></button>
                          </div>
                          {(() => {
                            const usable = (availableCoupons || []).filter((c) => !c.billTypes?.length || c.billTypes.includes(mode));
                            if (availableCoupons === null) return <p className="text-[11px] text-gray-400">Loading coupons…</p>;
                            if (!usable.length) return <p className="text-[11px] text-gray-400">No coupons available{user?.role === 'admin' ? '' : ' at this branch'}.</p>;
                            return (
                              <div className="flex flex-wrap gap-1.5">
                                {usable.map((c) => (
                                  <button key={c.code} type="button" disabled={couponBusy} onClick={() => applyCoupon(null, c.code)} title={c.description || offerText(c)}
                                    className="px-2.5 h-7 rounded-md border border-dashed border-emerald-400 bg-emerald-50 text-emerald-800 text-[11px] font-semibold hover:bg-emerald-100 disabled:opacity-50">
                                    <span className="font-mono tracking-wider">{c.code}</span> · {offerText(c)}
                                  </button>
                                ))}
                              </div>
                            );
                          })()}
                        </form>
                      ) : billDiscOpen || discountInput !== '' ? (
                        <div>
                          <div className="flex gap-1.5">
                            <div role="radiogroup" aria-label="Discount type" className="flex shrink-0 border border-gray-200 rounded-lg overflow-hidden bg-white">
                              {[['amount', '₹'], ['percent', '%']].map(([t, sym]) => (
                                <button key={t} type="button" role="radio" aria-checked={discountType === t}
                                  aria-label={t === 'amount' ? 'Discount in rupees' : 'Discount in percent'}
                                  onClick={() => setDiscountType(t)}
                                  className={`w-9 h-9 text-sm font-semibold transition-colors ${discountType === t ? 'bg-gray-900 text-white' : 'text-gray-600 hover:bg-gray-100'}`}>
                                  {sym}
                                </button>
                              ))}
                            </div>
                            <input
                              id="bill-discount"
                              type="number"
                              inputMode="decimal"
                              min="0"
                              max={discountType === 'percent' ? 100 : undefined}
                              step="0.01"
                              autoFocus={discountInput === ''}
                              placeholder={itemCount > 1 ? 'Overall discount' : 'Bill discount'}
                              aria-label={itemCount > 1 ? 'Overall discount' : 'Bill discount'}
                              value={discountInput}
                              onChange={(e) => setDiscountInput(e.target.value)}
                              aria-invalid={!!discountError}
                              className={`flex-1 min-w-0 h-9 px-3 border rounded-lg bg-white text-sm outline-none ${discountError ? 'border-red-400' : 'border-gray-200'} [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none`}
                            />
                            <button type="button" onClick={() => { setDiscountInput(''); setBillDiscOpen(false); }} aria-label="Remove discount"
                              className="w-9 h-9 flex items-center justify-center text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-lg"><X size={15} /></button>
                          </div>
                          {discountError && <p className="mt-1 text-xs text-red-600">{discountError}</p>}
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 gap-2">
                          <button type="button" onClick={() => setBillDiscOpen(true)}
                            className="h-9 [@media(pointer:coarse)]:h-10 rounded-lg border border-dashed border-gray-300 text-xs font-semibold text-gray-600 hover:border-emerald-600 hover:text-emerald-700 flex items-center justify-center gap-1.5">
                            <Tag size={14} /> {itemCount > 1 ? 'Overall discount' : 'Discount'}
                          </button>
                          <button type="button" onClick={() => setCouponOpen(true)}
                            className="h-9 [@media(pointer:coarse)]:h-10 rounded-lg border border-dashed border-gray-300 text-xs font-semibold text-gray-600 hover:border-emerald-600 hover:text-emerald-700 flex items-center justify-center gap-1.5">
                            <TicketPercent size={14} /> Coupon
                          </button>
                        </div>
                      )}

                      {/* Summary */}
                      <div className="space-y-1 text-[13px]">
                        {(mode === 'event' || mode === 'stall') && (
                          <div className="flex justify-between text-gray-500">
                            <span>{mode === 'event' ? 'Total' : 'Quantity'}</span>
                            <span className="font-medium text-gray-900">
                              {mode === 'event' ? [`${totalBoxes} box${totalBoxes === 1 ? '' : 'es'}`, totalLitres > 0 && `${formatQty(totalLitres)} L`, totalKg > 0 && `${formatQty(totalKg)} kg`, totalWeight > 0 && `${formatQty(totalWeight)} kg weighed`].filter(Boolean).join(' · ') : [totalScoops > 0 && `${totalScoops} scoop${totalScoops === 1 ? '' : 's'}`, totalPieces > 0 && `${totalPieces} pcs`].filter(Boolean).join(' · ')}
                            </span>
                          </div>
                        )}
                        {anyDiscount && <div className="flex justify-between text-gray-500"><span>Items total</span><span className="tabular-nums">{inr(gross)}</span></div>}
                        {itemDiscount > 0 && <div className="flex justify-between text-emerald-700 font-medium"><span>Item discounts</span><span className="tabular-nums">− {inr(itemDiscount)}</span></div>}
                        {discountAmount > 0 && <div className="flex justify-between text-emerald-700 font-medium"><span>{discLabel}</span><span className="tabular-nums">− {inr(discountAmount)}</span></div>}
                        <div className="flex justify-between text-gray-500"><span>{anyDiscount ? 'Taxable value' : 'Subtotal'}</span><span className="tabular-nums">{inr(subTotal)}</span></div>
                        <div className="flex justify-between text-gray-500">
                          <span>GST (5%){hasInclusive && <span className="text-gray-400 text-[11px]"> · incl items already contain it</span>}</span>
                          <span className="tabular-nums">{inr(gstAmount)}</span>
                        </div>
                        {anyDiscount && <p className="text-[11px] text-gray-400">Discounts come off before GST{itemDiscount > 0 && discountAmount > 0 ? `; the ${coupon ? 'coupon' : 'overall discount'} applies after item discounts` : ''}.</p>}
                      </div>
                    </div>
                  )}

                  {/* Total + Continue: pinned to the bottom of the screen while the order is in view */}
                  <div className="sticky bottom-0 z-10 mt-auto px-4 sm:px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-gray-100 bg-white rounded-b-2xl flex items-center gap-3">
                    <div className="shrink-0 leading-tight">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">Total</div>
                      <div className="text-2xl font-bold text-emerald-700 tracking-tight tabular-nums">{inr(total)}</div>
                    </div>
                    <button
                      type="button"
                      onClick={goToCustomer}
                      disabled={itemCount === 0}
                      className="flex-1 min-w-0 h-12 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold flex items-center justify-center gap-1.5 shadow-lg"
                    >
                      <span className="truncate">Continue</span> <ChevronRight size={18} className="shrink-0" />
                    </button>
                  </div>
                </aside>
              </>
            );
            return !wide && orderOpen ? createPortal(panel, document.body) : panel;
          })()}
        </div>

        {/* Mobile: total + Continue, stays at the bottom while browsing products */}
        {!wide && itemCount > 0 && (
          <div className="sticky bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-20 flex h-14 rounded-full overflow-hidden bg-gray-900 text-white shadow-xl sb-keep-shadow">
            <button type="button" onClick={() => setOrderOpen(true)} aria-label={`View order: ${itemCount} ${itemCount === 1 ? 'item' : 'items'}, ${inr(total)}`}
              className="flex-1 min-w-0 pl-5 pr-3 flex items-center gap-3 text-left hover:bg-white/5">
              <span key={itemCount} className="bill-rise relative shrink-0">
                <ShoppingBag size={20} />
                <span className="absolute -top-2 -right-2.5 min-w-[1.25rem] h-5 px-1 rounded-full bg-emerald-500 text-[11px] font-bold flex items-center justify-center">{itemCount}</span>
              </span>
              <span className="min-w-0 leading-tight">
                <span className="block font-bold tabular-nums truncate">{inr(total)}</span>
                <span className="flex items-center gap-0.5 text-xs text-white/70">View order <ChevronUp size={13} /></span>
              </span>
            </button>
            <button type="button" onClick={goToCustomer} className="shrink-0 px-5 sm:px-6 bg-emerald-700 hover:bg-emerald-800 font-semibold flex items-center gap-1">
              Continue <ChevronRight size={18} />
            </button>
          </div>
        )}
      </div>

      {checkout && createPortal(
        <div
          className="fixed inset-0 bg-black/40 flex items-end sm:items-center justify-center z-50 sm:p-4 animate-fade-in"
          onClick={() => checkout === 'details' && setCheckout(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Checkout"
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl max-w-md w-full flex flex-col overflow-hidden animate-zoom-in max-h-[92dvh]"
          >
            {/* Step 2: customer details */}
            {checkout === 'details' && (
              <form onSubmit={handleGenerateBill} className="flex flex-col min-h-0">
                <div className="px-6 pt-5 pb-4 border-b border-gray-100">
                  <div className="flex items-center justify-between">
                    <Steps current={2} />
                    <button type="button" onClick={() => setCheckout(null)} aria-label="Close" className="p-2 -mr-2 text-gray-400 hover:text-gray-700 hover:bg-gray-100">
                      <X size={20} />
                    </button>
                  </div>
                  <h3 className="mt-3 text-xl font-semibold text-gray-900">Customer details</h3>
                  <p className="text-sm text-gray-500">{itemCount} {itemCount === 1 ? 'item' : 'items'} · <span className="font-semibold text-emerald-700">{inr(total)}</span></p>
                </div>

                <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
                  <div className="relative">
                    <label htmlFor="bill-name" className={labelCls}>Customer name <span className="text-red-500">*</span></label>
                    <input
                      ref={nameRef}
                      id="bill-name"
                      type="text"
                      placeholder="Enter customer name"
                      value={customerName}
                      autoComplete="off"
                      onFocus={() => canAutofill && setSuggestField('name')}
                      onBlur={() => setSuggestField(null)}
                      onChange={(e) => setCustomerName(e.target.value)}
                      className={inputCls}
                    />
                    {suggestField === 'name' && visibleSuggestions.length > 0 && <CustomerSuggestions items={visibleSuggestions} onPick={pickCustomer} />}
                  </div>
                  <div className="relative">
                    <label htmlFor="bill-mobile" className={labelCls}>Mobile number <span className="text-red-500">*</span></label>
                    <input
                      id="bill-mobile"
                      type="tel"
                      inputMode="numeric"
                      placeholder="10-digit mobile number"
                      value={customerMobile}
                      maxLength={10}
                      autoComplete="off"
                      onFocus={() => canAutofill && setSuggestField('mobile')}
                      onBlur={() => setSuggestField(null)}
                      onChange={(e) => setCustomerMobile(e.target.value.replace(/\D/g, ''))}
                      className={inputCls}
                    />
                    {suggestField === 'mobile' && visibleSuggestions.length > 0 && <CustomerSuggestions items={visibleSuggestions} onPick={pickCustomer} />}
                  </div>
                  <div>
                    <label htmlFor="bill-email" className={labelCls}>Email <span className="font-normal text-gray-400">(optional, invoice is emailed if filled)</span></label>
                    <input id="bill-email" type="email" placeholder="customer@example.com" value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)} className={inputCls} />
                  </div>
                  <div>
                    <label htmlFor="bill-gst" className={labelCls}>GST number <span className="font-normal text-gray-400">(optional)</span></label>
                    <input id="bill-gst" type="text" placeholder="e.g. 33ABCDE1234F1Z5" value={customerGst} maxLength={30} autoCapitalize="characters"
                      onChange={(e) => setCustomerGst(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                      className={`${inputCls} uppercase tracking-wider placeholder:normal-case placeholder:tracking-normal`} />
                  </div>

                  <div>
                    <span className={labelCls}>Payment method</span>
                    <div role="radiogroup" aria-label="Payment method" className="grid grid-cols-2 gap-2">
                      {[['Cash', <Banknote key="i" size={18} />], ['UPI', <Smartphone key="i" size={18} />]].map(([m, icon]) => (
                        <button
                          key={m}
                          type="button"
                          role="radio"
                          aria-checked={paymentMethod === m}
                          onClick={() => setPaymentMethod(m)}
                          className={`h-11 flex items-center justify-center gap-2 text-sm font-semibold border transition-colors ${paymentMethod === m ? 'bg-emerald-50 border-emerald-600 text-emerald-800' : 'bg-white border-gray-200 text-gray-600 hover:border-gray-400'}`}
                        >
                          {icon} {m}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="p-4 border-t border-gray-100 grid grid-cols-[auto_1fr] gap-3">
                  <button type="button" onClick={() => setCheckout(null)}
                    className="h-12 px-5 border border-gray-200 text-gray-700 hover:bg-gray-50 font-medium flex items-center gap-1">
                    <ChevronLeft size={18} /> Back
                  </button>
                  <button type="submit"
                    className="h-12 bg-emerald-700 hover:bg-emerald-800 text-white font-semibold flex items-center justify-center gap-2">
                    Generate bill · {inr(total)}
                  </button>
                </div>
              </form>
            )}

            {/* Generating: receipt printing animation */}
            {checkout === 'generating' && (
              <div className="px-6 py-12 flex flex-col items-center text-center" aria-live="polite">
                <div className="relative w-40">
                  <div className="relative z-10 h-10 rounded-xl bg-gray-900 flex items-center justify-end px-3">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  </div>
                  <div className="mx-auto w-32 h-36 overflow-hidden -mt-2">
                    <div className="bill-print w-full h-full bg-white border border-gray-200 border-t-0 rounded-b-md shadow-sm px-3 pt-5 space-y-2">
                      <div className="h-2 w-2/3 mx-auto bg-gray-200 rounded" />
                      <div className="h-px bg-gray-200 my-2" />
                      {[80, 60, 70, 50].map((w, i) => (
                        <div key={i} className="flex justify-between gap-2">
                          <div className="h-1.5 bg-gray-200 rounded" style={{ width: `${w}%` }} />
                          <div className="h-1.5 w-4 bg-gray-200 rounded" />
                        </div>
                      ))}
                      <div className="h-px bg-gray-200 my-2" />
                      <div className="flex justify-between"><div className="h-2 w-8 bg-emerald-200 rounded" /><div className="h-2 w-6 bg-emerald-300 rounded" /></div>
                    </div>
                  </div>
                </div>
                <h3 className="mt-6 text-lg font-semibold text-gray-900">Generating bill…</h3>
                <p className="text-sm text-gray-500">Updating stock and creating the invoice</p>
              </div>
            )}

            {/* Step 3: success */}
            {checkout === 'done' && lastBill && (
              <>
                <div className="relative px-6 pt-6 pb-6 bg-gray-900 text-white text-center overflow-hidden">
                  <button type="button" onClick={startNewBill} aria-label="Close" className="absolute top-3 right-3 z-10 p-2 text-white/70 hover:text-white hover:bg-white/10">
                    <X size={20} />
                  </button>
                  <div className="flex justify-center"><div className="bg-white rounded-full px-3 py-1.5"><Steps current={4} /></div></div>

                  <div className="relative mx-auto mt-5 w-20 h-20">
                    {CONFETTI.map((c, i) => (
                      <span
                        key={i}
                        className="bill-confetti absolute left-1/2 top-1/2 w-2 h-3 -ml-1 -mt-1.5 rounded-sm"
                        style={{ background: c.color, '--x': c.x, '--y': c.y, '--r': c.r, animationDelay: '0.35s' }}
                      />
                    ))}
                    <svg viewBox="0 0 52 52" className="bill-pop relative w-20 h-20">
                      <circle cx="26" cy="26" r="24" fill="#00754A" />
                      <path d="M15 27 l7 7 l15 -16" fill="none" stroke="#fff" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round"
                        pathLength="100" className="bill-draw" style={{ animationDelay: '0.3s' }} />
                    </svg>
                  </div>

                  <h3 className="bill-rise mt-4 text-xl font-semibold" style={{ animationDelay: '0.45s' }}>Bill generated!</h3>
                  <p className="bill-rise text-sm text-white/70 font-mono" style={{ animationDelay: '0.5s' }}>{lastBill.invoice}</p>
                  <div className="bill-rise mt-3 text-4xl font-bold tracking-tight" style={{ animationDelay: '0.55s' }}>{inr(lastBill.total)}</div>
                  <p className="bill-rise text-sm text-white/70" style={{ animationDelay: '0.6s' }}>
                    {lastBill.customerName} · {lastBill.paymentMethod}
                    {lastBill.emailSent && <><br />Invoice emailed to {lastBill.email}</>}
                  </p>
                </div>

                <div className="bill-rise flex-1 overflow-y-auto px-6 py-4" style={{ animationDelay: '0.7s' }}>
                  <ul className="divide-y divide-dashed divide-gray-200 text-sm">
                    {lastBill.items.map((it, i) => (
                      <li key={i} className="flex justify-between gap-3 py-2">
                        <span className="text-gray-700 truncate">{it.name} <span className="text-gray-400">× {it.qty}</span>
                          {it.discountAmount > 0 && <span className="block text-xs text-emerald-700">{it.discountLabel} − {inr(it.discountAmount)}</span>}
                        </span>
                        <span className="font-medium text-gray-900 whitespace-nowrap">{inr(it.total)}</span>
                      </li>
                    ))}
                  </ul>
                  {lastBill.itemDiscountAmount > 0 && (
                    <div className="flex justify-between gap-3 pt-2 mt-1 border-t border-gray-200 text-sm text-emerald-700 font-medium">
                      <span>Item discounts</span><span>− {inr(lastBill.itemDiscountAmount)}</span>
                    </div>
                  )}
                  {lastBill.discountAmount > 0 && (
                    <div className="flex justify-between gap-3 pt-2 mt-1 border-t border-gray-200 text-sm text-emerald-700 font-medium">
                      <span>{discountLabel(lastBill)}</span><span>− {inr(lastBill.discountAmount)}</span>
                    </div>
                  )}
                </div>

                <div className="bill-rise p-4 border-t border-gray-100 grid grid-cols-2 gap-3" style={{ animationDelay: '0.8s' }}>
                  <button type="button" onClick={sendWhatsApp}
                    className="h-12 bg-[#25D366] hover:bg-[#20bd5a] text-white font-semibold flex items-center justify-center gap-2">
                    <Send size={18} /> WhatsApp
                  </button>
                  <button type="button" onClick={handlePrint}
                    className="h-12 bg-emerald-700 hover:bg-emerald-800 text-white font-semibold flex items-center justify-center gap-2">
                    <Printer size={18} /> Print
                  </button>
                  <button type="button" onClick={startNewBill}
                    className="col-span-2 h-11 border border-gray-200 text-gray-700 hover:bg-gray-50 font-medium">
                    Start new bill
                  </button>
                </div>
              </>
            )}
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
