// Admin: every offer booking — who paid, for which branch / date / people, and whether it has been redeemed.
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  CheckCircle2, ChevronLeft, ChevronRight, Clock, Download, ExternalLink, IndianRupee, Mail, MailWarning,
  RefreshCw, RotateCcw, Search, Ticket, Undo2, Users, X,
} from 'lucide-react';
import { apiFetch } from '../utils/api';
import { exportXlsx } from '../utils/xlsx';

const rs = (n) => `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const fmtDay = (ymd) => new Date(`${ymd}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const fmtTime = (d) => (d ? new Date(d).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '-');
const sel = 'h-10 px-3 rounded-xl border border-gray-200 bg-white text-sm outline-none focus:border-emerald-500';

function StatusPill({ b }) {
  if (b.status === 'pending') return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 text-[11px] font-semibold"><Clock className="w-3 h-3" />Unpaid</span>;
  if (b.redeemedAt) return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 text-[11px] font-semibold"><CheckCircle2 className="w-3 h-3" />Redeemed</span>;
  return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-semibold"><Ticket className="w-3 h-3" />Paid · not used</span>;
}

function Detail({ b, onClose, onChange }) {
  const [busy, setBusy] = useState('');
  const act = async (key, path, confirmText) => {
    if (confirmText && !window.confirm(confirmText)) return;
    setBusy(key);
    try {
      const res = await apiFetch(path, { method: 'POST' });
      toast.success(res.message);
      if (res.data) onChange(res.data);
    } catch (e) { toast.error(e.message); } finally { setBusy(''); }
  };
  const br = b.branch || {};
  const rows = [
    ['Booking code', <span className="font-mono font-bold">{b.code}</span>],
    ['Offer', b.offerTitle],
    ['Branch', `${br.name || ''}${br.area ? `, ${br.area}` : ''}`],
    ['Visit date', fmtDay(b.visitDate)],
    ['People', `${b.people} × ${rs(b.pricePerPerson)}`],
    ['Total', <span className="font-bold">{rs(b.amount)}</span>],
    ['Customer', b.customer.name],
    ['Mobile', <a href={`tel:${b.customer.mobile}`} className="text-emerald-700">{b.customer.mobile}</a>],
    ['Email', b.customer.email],
    ['Booked', fmtTime(b.createdAt)],
    ['Paid', b.paidAt ? `${fmtTime(b.paidAt)}${b.method ? ` · ${b.method}` : ''}` : 'Not paid'],
    ['Payment ID', <span className="font-mono text-xs">{b.paymentId || '-'}</span>],
    ['Order ID', <span className="font-mono text-xs">{b.orderId || '-'}</span>],
    ['Ticket email', b.emailError ? <span className="text-red-600">Failed: {b.emailError}</span> : b.emailSentAt ? `Sent ${fmtTime(b.emailSentAt)}` : b.status === 'paid' ? 'Sending…' : '-'],
    ['Redeemed', b.redeemedAt ? `${fmtTime(b.redeemedAt)} by ${b.redeemedByName || 'staff'}${b.redeemNote ? ` · "${b.redeemNote}"` : ''}` : 'No'],
  ];
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/30" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <aside className="w-full max-w-md h-full bg-white shadow-2xl flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <div><h2 className="text-lg font-bold text-gray-900">Booking details</h2><StatusPill b={b} /></div>
          <button onClick={onClose} className="p-2 rounded-lg text-gray-400 hover:bg-gray-100"><X className="w-5 h-5" /></button>
        </div>
        <dl className="flex-1 overflow-y-auto px-6 py-4 divide-y divide-gray-100">
          {rows.map(([k, v]) => (
            <div key={k} className="py-2.5 grid grid-cols-[110px_1fr] gap-3 text-sm"><dt className="text-gray-400">{k}</dt><dd className="text-gray-800 break-words">{v}</dd></div>
          ))}
        </dl>
        <div className="p-4 border-t border-gray-100 grid grid-cols-2 gap-2">
          {b.status === 'paid' && (
            <>
              <a href={b.ticketUrl} target="_blank" rel="noreferrer" className="h-10 rounded-xl border border-gray-200 text-sm font-semibold text-gray-700 flex items-center justify-center gap-1.5 hover:bg-gray-50"><ExternalLink className="w-4 h-4" />Open ticket</a>
              <button disabled={busy === 'mail'} onClick={() => act('mail', `/offers/bookings/${b._id}/resend`)} className="h-10 rounded-xl border border-gray-200 text-sm font-semibold text-gray-700 flex items-center justify-center gap-1.5 hover:bg-gray-50 disabled:opacity-50">
                {busy === 'mail' ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Mail className="w-4 h-4" />}Resend email
              </button>
              {b.redeemedAt && (
                <button disabled={busy === 'undo'} onClick={() => act('undo', `/offers/bookings/${b._id}/unredeem`, 'Undo this redemption? The ticket will be usable again.')}
                  className="col-span-2 h-10 rounded-xl border border-orange-200 text-sm font-semibold text-orange-700 flex items-center justify-center gap-1.5 hover:bg-orange-50 disabled:opacity-50"><Undo2 className="w-4 h-4" />Undo redemption</button>
              )}
            </>
          )}
          {b.status === 'pending' && (
            <button disabled={busy === 'check'} onClick={() => act('check', `/offers/bookings/${b._id}/check-payment`)}
              className="col-span-2 h-10 rounded-xl bg-emerald-500 text-white text-sm font-semibold flex items-center justify-center gap-1.5 hover:bg-emerald-600 disabled:opacity-50">
              <RotateCcw className={`w-4 h-4 ${busy === 'check' ? 'animate-spin' : ''}`} />Check payment with Razorpay
            </button>
          )}
        </div>
      </aside>
    </div>
  );
}

export default function OfferBookings() {
  const [params, setParams] = useSearchParams();
  const [offers, setOffers] = useState([]);
  const [branches, setBranches] = useState([]);
  const [rows, setRows] = useState([]);
  const [summary, setSummary] = useState({});
  const [pg, setPg] = useState({ page: 1, pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState(params.get('q') || '');
  const [open, setOpen] = useState(null);
  const [exporting, setExporting] = useState(false);

  const filters = {
    offer: params.get('offer') || '', branch: params.get('branch') || '', status: params.get('status') || 'paid',
    redeemed: params.get('redeemed') || '', from: params.get('from') || '', to: params.get('to') || '', q: params.get('q') || '',
  };
  const page = Number(params.get('page')) || 1;
  const setF = (k, v) => { const n = new URLSearchParams(params); v ? n.set(k, v) : n.delete(k); if (k !== 'page') n.delete('page'); setParams(n, { replace: true }); };
  const qs = (extra = {}) => new URLSearchParams(Object.entries({ ...filters, page, limit: 25, ...extra }).filter(([, v]) => v !== '' && v != null)).toString();

  const fetchRows = () =>
    apiFetch(`/offers/bookings?${qs()}`)
      .then((r) => { setRows(r.data); setSummary(r.summary); setPg(r.pagination); })
      .catch((e) => toast.error(e.message))
      .finally(() => setLoading(false));
  const load = () => { setLoading(true); return fetchRows(); };
  useEffect(() => { fetchRows(); }, [params.toString()]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    apiFetch('/offers').then((r) => setOffers(r.data)).catch(() => {});
    apiFetch('/locations').then((r) => setBranches((r.data || []).filter((b) => b.kind !== 'sourcing'))).catch(() => {});
  }, []);
  useEffect(() => { const t = setTimeout(() => q !== filters.q && setF('q', q.trim()), 350); return () => clearTimeout(t); }, [q]); // eslint-disable-line react-hooks/exhaustive-deps

  const exportAll = async () => {
    setExporting(true);
    try {
      const all = [];
      for (let p = 1; p <= 50; p++) {
        const r = await apiFetch(`/offers/bookings?${qs({ page: p, limit: 200 })}`);
        all.push(...r.data);
        if (p >= r.pagination.pages) break;
      }
      await exportXlsx({
        fileName: `offer-bookings-${new Date().toISOString().slice(0, 10)}`,
        sheetName: 'Bookings',
        rows: all,
        columns: [
          { header: 'Code', key: 'code', width: 16 },
          { header: 'Offer', key: 'offerTitle', width: 28 },
          { header: 'Branch', value: (b) => b.branch?.name, width: 20 },
          { header: 'Visit date', key: 'visitDate', width: 12 },
          { header: 'People', key: 'people', width: 8 },
          { header: 'Amount (₹)', key: 'amount', width: 12, numFmt: '#,##0.00' },
          { header: 'Customer', value: (b) => b.customer.name, width: 22 },
          { header: 'Mobile', value: (b) => b.customer.mobile, width: 14 },
          { header: 'Email', value: (b) => b.customer.email, width: 28 },
          { header: 'Status', value: (b) => (b.status === 'pending' ? 'Unpaid' : b.redeemedAt ? 'Redeemed' : 'Paid'), width: 12 },
          { header: 'Paid at', value: (b) => (b.paidAt ? fmtTime(b.paidAt) : ''), width: 20 },
          { header: 'Payment ID', key: 'paymentId', width: 22 },
          { header: 'Redeemed at', value: (b) => (b.redeemedAt ? fmtTime(b.redeemedAt) : ''), width: 20 },
          { header: 'Redeemed by', key: 'redeemedByName', width: 18 },
        ],
      });
    } catch (e) { toast.error(e.message); } finally { setExporting(false); }
  };

  const cards = [
    { label: 'Paid bookings', value: summary.bookings || 0, icon: Ticket },
    { label: 'People', value: summary.people || 0, icon: Users },
    { label: 'Collected', value: rs(summary.revenue), icon: IndianRupee },
    { label: 'Redeemed', value: `${summary.redeemed || 0} / ${summary.bookings || 0}`, sub: `${summary.redeemedPeople || 0} people served`, icon: CheckCircle2 },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 tracking-tight">Offer Bookings</h1>
          <p className="text-sm text-gray-500 mt-1">Who paid, for which branch and day, and whether the ticket has been used.</p>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={load} className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-gray-200 text-gray-600 hover:bg-gray-50 text-sm font-medium"><RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />Refresh</button>
          <button onClick={exportAll} disabled={exporting || !pg.total} className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 text-white hover:bg-emerald-600 text-sm font-semibold disabled:opacity-50"><Download className="w-4 h-4" />{exporting ? 'Exporting…' : 'Export'}</button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((s) => (
          <div key={s.label} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl flex items-center justify-center bg-emerald-50 text-emerald-600 shrink-0"><s.icon className="w-6 h-6" /></div>
            <div className="min-w-0"><p className="text-xl sm:text-2xl font-bold text-gray-900 truncate">{s.value}</p><p className="text-sm text-gray-500">{s.label}</p>{s.sub && <p className="text-[11px] text-gray-400">{s.sub}</p>}</div>
          </div>
        ))}
      </div>

      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm">
        <div className="p-4 flex flex-wrap gap-3 border-b border-gray-100">
          <label className="relative flex-1 min-w-[220px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Code, name, mobile, email or payment ID" className={`${sel} w-full pl-9`} />
          </label>
          <select value={filters.offer} onChange={(e) => setF('offer', e.target.value)} className={sel} aria-label="Offer">
            <option value="">All offers</option>{offers.map((o) => <option key={o._id} value={o._id}>{o.title}</option>)}
          </select>
          <select value={filters.branch} onChange={(e) => setF('branch', e.target.value)} className={sel} aria-label="Branch">
            <option value="">All branches</option>{branches.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
          </select>
          <select value={filters.status} onChange={(e) => setF('status', e.target.value === 'paid' ? '' : e.target.value)} className={sel} aria-label="Payment">
            <option value="paid">Paid</option><option value="pending">Unpaid / abandoned</option><option value="all">All</option>
          </select>
          <select value={filters.redeemed} onChange={(e) => setF('redeemed', e.target.value)} className={sel} aria-label="Redeemed">
            <option value="">Used or not</option><option value="no">Not redeemed</option><option value="yes">Redeemed</option>
          </select>
          <div className="flex items-center gap-1.5 text-sm text-gray-500">
            <span>Visit</span>
            <input type="date" value={filters.from} onChange={(e) => setF('from', e.target.value)} className={sel} aria-label="Visit from" />
            <span>–</span>
            <input type="date" value={filters.to} onChange={(e) => setF('to', e.target.value)} className={sel} aria-label="Visit to" />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wider text-gray-400 border-b border-gray-100">
                <th className="px-4 py-3 font-semibold">Booking</th>
                <th className="px-4 py-3 font-semibold">Customer</th>
                <th className="px-4 py-3 font-semibold">Branch · visit</th>
                <th className="px-4 py-3 font-semibold text-right">People</th>
                <th className="px-4 py-3 font-semibold text-right">Paid</th>
                <th className="px-4 py-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {rows.map((b) => (
                <tr key={b._id} onClick={() => setOpen(b)} className="cursor-pointer hover:bg-emerald-50/40">
                  <td className="px-4 py-3"><p className="font-mono font-bold text-gray-900">{b.code}</p><p className="text-xs text-gray-400 truncate max-w-[200px]">{b.offerTitle}</p></td>
                  <td className="px-4 py-3"><p className="font-semibold text-gray-800">{b.customer.name}</p><p className="text-xs text-gray-400">{b.customer.mobile}</p></td>
                  <td className="px-4 py-3"><p className="text-gray-800">{b.branch?.name}</p><p className={`text-xs ${b.isToday ? 'text-emerald-600 font-semibold' : 'text-gray-400'}`}>{b.isToday ? 'Today' : fmtDay(b.visitDate)}</p></td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums">{b.people}</td>
                  <td className="px-4 py-3 text-right"><p className="font-bold tabular-nums">{rs(b.amount)}</p>{b.emailError && <p className="text-[11px] text-red-500 inline-flex items-center gap-1"><MailWarning className="w-3 h-3" />email failed</p>}</td>
                  <td className="px-4 py-3"><StatusPill b={b} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          {!loading && rows.length === 0 && (
            <div className="py-16 text-center"><Ticket className="w-10 h-10 mx-auto text-gray-300" /><p className="mt-2 text-gray-500 text-sm">No bookings match these filters.</p></div>
          )}
        </div>

        {pg.pages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100 text-sm text-gray-500">
            <span>{pg.total} bookings · page {pg.page} of {pg.pages}</span>
            <div className="flex gap-2">
              <button disabled={page <= 1} onClick={() => setF('page', String(page - 1))} className="p-2 rounded-lg border border-gray-200 disabled:opacity-40"><ChevronLeft className="w-4 h-4" /></button>
              <button disabled={page >= pg.pages} onClick={() => setF('page', String(page + 1))} className="p-2 rounded-lg border border-gray-200 disabled:opacity-40"><ChevronRight className="w-4 h-4" /></button>
            </div>
          </div>
        )}
      </div>

      {open && <Detail b={open} onClose={() => setOpen(null)} onChange={(d) => { setOpen(d); setRows((p) => p.map((x) => (x._id === d._id ? d : x))); }} />}
    </div>
  );
}
