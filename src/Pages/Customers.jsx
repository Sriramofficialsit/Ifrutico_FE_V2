import { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Search, X, Phone, Mail, FileText, Download, Loader2, ChevronLeft, ChevronRight, ChevronDown, Users, IndianRupee, Receipt, FileSpreadsheet, MessageCircle, CalendarClock } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import { apiFetch, downloadInvoicePdf } from '../utils/api';
import ReportDialog from '../Components/ReportDialog';
import { formatQty } from '../utils/units';
import { exportXlsx, stamp } from '../utils/xlsx';

const inr = (n) => `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—');
const LIMIT = 15;

function StatCard({ label, value, tone = 'text-gray-900', icon }) {
  return (
    <div className="bg-white/60 backdrop-blur-xl rounded-2xl p-6 border border-white/70 shadow-sm">
      <div className="flex items-center gap-2 text-sm text-gray-600 mb-1">{icon}{label}</div>
      <div className={`text-2xl md:text-3xl font-bold ${tone}`}>{value}</div>
    </div>
  );
}

export default function Customers() {
  const [customers, setCustomers] = useState([]);
  const [summary, setSummary] = useState({ customers: 0, orders: 0, revenue: 0 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [selected, setSelected] = useState(null); // mobile of the open customer
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [downloadingId, setDownloadingId] = useState(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => { setDebouncedSearch(search.trim()); setPage(1); }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(() => {
    setLoading(true);
    apiFetch(`/customers?page=${page}&limit=${LIMIT}&search=${encodeURIComponent(debouncedSearch)}`)
      .then((res) => {
        setCustomers(res.data || []);
        setSummary(res.summary || { customers: 0, orders: 0, revenue: 0 });
        setTotalPages(res.pagination?.totalPages || 1);
      })
      .catch((err) => toast.error(err.message))
      .finally(() => setLoading(false));
  }, [page, debouncedSearch]);

  useEffect(() => { load(); }, [load]);

  // Esc closes the customer drawer
  useEffect(() => {
    if (!selected) return;
    const onKey = (e) => e.key === 'Escape' && setSelected(null);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selected]);

  useEffect(() => {
    if (!selected) return;
    let cancelled = false;
    setDetailLoading(true);
    setDetail(null);
    apiFetch(`/customers/${selected}`)
      .then((res) => { if (!cancelled) setDetail(res.data); })
      .catch((err) => { if (!cancelled) { toast.error(err.message); setSelected(null); } })
      .finally(() => { if (!cancelled) setDetailLoading(false); });
    return () => { cancelled = true; };
  }, [selected]);

  // Export every customer matching the current search (the API pages at most 100 at a time)
  const handleExport = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const rows = [];
      for (let p = 1, pages = 1; p <= pages && p <= 500; p++) {
        const res = await apiFetch(`/customers?page=${p}&limit=100&search=${encodeURIComponent(debouncedSearch)}`);
        rows.push(...(res.data || []));
        pages = res.pagination?.totalPages || 1;
      }
      if (!rows.length) { toast.error('No customers to export'); return; }
      await exportXlsx({
        fileName: `Customers_${stamp()}`,
        sheetName: 'Customers',
        columns: [
          { header: 'Name', key: 'name', width: 24 },
          { header: 'Mobile', key: 'mobile', width: 14 },
          { header: 'Email', key: 'email', width: 26 },
          { header: 'GST No.', key: 'gstNumber', width: 18 },
          { header: 'Orders', value: (c) => Number(c.orders) || 0, numFmt: '0' },
          { header: 'Total Revenue', value: (c) => Number(c.revenue) || 0, numFmt: '#,##0.00', width: 16 },
          { header: 'Last Order', value: (c) => (c.lastOrderAt ? new Date(c.lastOrderAt) : ''), numFmt: 'dd-mmm-yyyy hh:mm', width: 18 },
        ],
        rows,
      });
    } catch (err) {
      toast.error(err.message || 'Export failed');
    } finally {
      setExporting(false);
    }
  };

  const handleDownload = async (inv) => {
    if (downloadingId) return;
    setDownloadingId(inv._id);
    try {
      await downloadInvoicePdf(inv._id, inv.invoiceNumber);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div className="animate-fade-in-up">
      <div className="mx-auto max-w-screen-2xl space-y-8 md:space-y-10">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2">
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-gray-900">Customers</h1>
            <p className="text-base sm:text-lg text-gray-600">Everyone you've billed — saved automatically, with their order history</p>
          </div>
          <div className="self-start sm:self-auto flex flex-wrap items-center gap-2">
            <button type="button" onClick={handleExport} disabled={exporting || loading || customers.length === 0}
              className="self-start sm:self-auto inline-flex items-center gap-2 h-11 px-5 bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold shadow-lg disabled:opacity-50">
              {exporting ? <Loader2 size={17} className="animate-spin" /> : <FileSpreadsheet size={17} />} Export
            </button>
            <button type="button" onClick={() => setReportOpen(true)}
              className="self-start sm:self-auto inline-flex items-center gap-2 h-11 px-5 bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold shadow-lg">
              <Download size={17} /> Download customer list
            </button>
          </div>
        </div>

        <ReportDialog
          open={reportOpen}
          onClose={() => setReportOpen(false)}
          kind="customers"
          endpoint="/customers/report"
          title="Download customer report"
          filters={{ search: debouncedSearch }}
          filterSummary={debouncedSearch ? `Customers matching "${debouncedSearch}"` : ''}
        />

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 md:gap-6">
          <StatCard label="Customers" value={summary.customers} icon={<Users size={16} />} />
          <StatCard label="Total Orders" value={summary.orders} icon={<Receipt size={16} />} />
          <StatCard label="Total Revenue" value={inr(summary.revenue)} tone="text-emerald-600" icon={<IndianRupee size={16} />} />
        </div>

        <div className="bg-white/60 backdrop-blur-xl rounded-2xl border border-white/70 shadow-sm p-5 md:p-6">
          <div className="relative">
            <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="Search by customer name or mobile number..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full h-11 pl-11 pr-4 rounded-xl border border-white/50 bg-white/50 focus:border-emerald-400 focus:ring-2 focus:ring-emerald-100 outline-none transition-all"
            />
          </div>
        </div>

        <div className="bg-white/60 backdrop-blur-xl rounded-2xl border border-white/70 shadow-sm overflow-hidden">
          {loading ? (
            <div className="p-16 flex justify-center"><Loader2 className="animate-spin text-emerald-500" /></div>
          ) : customers.length === 0 ? (
            <div className="p-16 text-center text-gray-500">
              {debouncedSearch ? 'No customers match your search.' : 'No customers yet — they appear here after your first bill.'}
            </div>
          ) : (
            <>
              {/* Desktop table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="border-b border-white/60 text-xs uppercase tracking-wider text-gray-500">
                      <th className="p-5 font-semibold">Customer</th>
                      <th className="p-5 font-semibold">Mobile</th>
                      <th className="p-5 font-semibold">GST No.</th>
                      <th className="p-5 font-semibold text-right">Orders</th>
                      <th className="p-5 font-semibold text-right">Total Revenue</th>
                      <th className="p-5 font-semibold">Last Order</th>
                    </tr>
                  </thead>
                  <tbody>
                    {customers.map((c) => (
                      <tr key={c.mobile} onClick={() => setSelected(c.mobile)} className="border-b border-white/40 hover:bg-emerald-50/50 cursor-pointer transition-colors">
                        <td className="p-5">
                          <div className="font-medium text-gray-900">{c.name}</div>
                          {c.email && <div className="text-xs text-gray-500 mt-0.5">{c.email}</div>}
                        </td>
                        <td className="p-5 text-sm text-gray-600">{c.mobile}</td>
                        <td className="p-5 text-sm text-gray-600 font-mono">{c.gstNumber || '—'}</td>
                        <td className="p-5 text-sm text-gray-900 text-right">{c.orders}</td>
                        <td className="p-5 text-sm font-semibold text-emerald-600 text-right">{inr(c.revenue)}</td>
                        <td className="p-5 text-sm text-gray-600">{fmtDate(c.lastOrderAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile cards */}
              <div className="md:hidden divide-y divide-white/50">
                {customers.map((c) => (
                  <button key={c.mobile} onClick={() => setSelected(c.mobile)} className="w-full text-left p-4 active:bg-emerald-50/60">
                    <div className="flex justify-between gap-3">
                      <div className="min-w-0">
                        <div className="font-semibold text-gray-900 truncate">{c.name}</div>
                        <div className="text-sm text-gray-500">{c.mobile}</div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-bold text-emerald-600">{inr(c.revenue)}</div>
                        <div className="text-xs text-gray-500">{c.orders} order{c.orders === 1 ? '' : 's'}</div>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </>
          )}

          {totalPages > 1 && (
            <div className="flex items-center justify-between p-4 border-t border-white/60">
              <span className="text-sm text-gray-600">Page {page} of {totalPages}</span>
              <div className="flex gap-2">
                <button onClick={() => setPage((p) => p - 1)} disabled={page <= 1} className="p-2 rounded-lg border border-gray-300 hover:bg-gray-100 disabled:opacity-40"><ChevronLeft size={18} /></button>
                <button onClick={() => setPage((p) => p + 1)} disabled={page >= totalPages} className="p-2 rounded-lg border border-gray-300 hover:bg-gray-100 disabled:opacity-40"><ChevronRight size={18} /></button>
              </div>
            </div>
          )}
        </div>
      </div>

      {createPortal(
        <AnimatePresence>
          {selected && (
            <div className="fixed inset-0 z-[100]" role="dialog" aria-modal="true" aria-label="Customer details">
              <motion.div
                className="absolute inset-0 bg-black/40"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                onClick={() => setSelected(null)}
              />
              <motion.aside
                className="absolute right-0 top-0 h-full w-full sm:w-[480px] lg:w-[520px] bg-white flex flex-col shadow-2xl sb-keep-shadow"
                style={{ boxShadow: '-24px 0 60px -20px rgba(0,0,0,0.35)' }}
                initial={{ x: '100%' }}
                animate={{ x: 0 }}
                exit={{ x: '100%' }}
                transition={{ type: 'spring', stiffness: 380, damping: 38 }}
              >
                <CustomerDrawerBody
                  mobile={selected}
                  detail={detail}
                  loading={detailLoading || !detail}
                  onClose={() => setSelected(null)}
                  onDownload={handleDownload}
                  downloadingId={downloadingId}
                />
              </motion.aside>
            </div>
          )}
        </AnimatePresence>,
        document.body
      )}
    </div>
  );
}

// ---- Customer detail drawer ----
const initialsOf = (name = '') => name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?';
const telHref = (m) => `tel:${String(m).replace(/[^\d+]/g, '')}`;
const waHref = (m) => {
  const d = String(m).replace(/\D/g, '');
  return `https://wa.me/${d.length === 10 ? `91${d}` : d}`;
};

function CustomerDrawerBody({ mobile, detail, loading, onClose, onDownload, downloadingId }) {
  const [openInv, setOpenInv] = useState(null);
  const c = detail?.customer || {};
  const name = c.name || 'Customer';

  // Most bought items across every invoice
  const favourites = (() => {
    if (!detail) return [];
    const m = new Map();
    detail.invoices.forEach((inv) => inv.products.forEach((p) => m.set(p.itemName, (m.get(p.itemName) || 0) + 1)));
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
  })();

  return (
    <>
      {/* Header */}
      <div className="px-5 sm:px-6 pt-5 pb-5 border-b border-gray-100">
        <div className="flex items-center justify-between mb-5">
          <span className="text-xs font-semibold uppercase tracking-wider text-gray-500">Customer profile</span>
          <button onClick={onClose} className="w-9 h-9 inline-flex items-center justify-center text-gray-500 hover:bg-gray-100 hover:text-gray-900" aria-label="Close"><X size={18} /></button>
        </div>
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-full bg-emerald-600 text-white flex items-center justify-center text-lg font-bold flex-shrink-0">
            {loading ? <Loader2 size={20} className="animate-spin" /> : initialsOf(name)}
          </div>
          <div className="min-w-0">
            <h2 className="text-xl font-bold text-gray-900 truncate">{loading ? 'Loading…' : name}</h2>
            <p className="text-sm text-gray-500 mt-0.5">
              {detail ? <>Customer since {fmtDate(detail.stats.firstOrderAt)}</> : mobile}
            </p>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2 mt-5">
          <a href={telHref(mobile)} className="h-10 inline-flex items-center justify-center gap-2 rounded-full bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700"><Phone size={15} /> Call</a>
          <a href={waHref(mobile)} target="_blank" rel="noopener noreferrer" className="h-10 inline-flex items-center justify-center gap-2 rounded-full border border-gray-200 text-gray-700 text-sm font-semibold hover:bg-gray-50"><MessageCircle size={15} /> WhatsApp</a>
          {c.email
            ? <a href={`mailto:${c.email}`} className="h-10 inline-flex items-center justify-center gap-2 rounded-full border border-gray-200 text-gray-700 text-sm font-semibold hover:bg-gray-50"><Mail size={15} /> Email</a>
            : <span className="h-10 inline-flex items-center justify-center gap-2 rounded-full border border-gray-100 text-gray-300 text-sm font-semibold cursor-not-allowed" title="No email on file"><Mail size={15} /> Email</span>}
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-6" data-lenis-prevent>
        {loading ? (
          <div className="space-y-3 animate-pulse">
            <div className="grid grid-cols-3 gap-3">{[0, 1, 2].map((i) => <div key={i} className="h-20 rounded-2xl bg-gray-100" />)}</div>
            {[0, 1, 2, 3].map((i) => <div key={i} className="h-16 rounded-2xl bg-gray-100" />)}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-3 gap-3">
              {[
                { label: 'Revenue', value: inr(detail.stats.revenue), accent: true },
                { label: 'Orders', value: detail.stats.orders },
                { label: 'Avg. order', value: inr(detail.stats.averageOrder) },
              ].map((s) => (
                <div key={s.label} className={`rounded-2xl border p-3.5 ${s.accent ? 'bg-emerald-50 border-emerald-100' : 'bg-gray-50 border-gray-100'}`}>
                  <p className={`text-[11px] font-semibold uppercase tracking-wider ${s.accent ? 'text-emerald-700' : 'text-gray-500'}`}>{s.label}</p>
                  <p className={`text-lg font-bold mt-1 tabular-nums truncate ${s.accent ? 'text-emerald-700' : 'text-gray-900'}`}>{s.value}</p>
                </div>
              ))}
            </div>

            <section>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-500 mb-2">Contact details</h3>
              <dl className="rounded-2xl border border-gray-100 divide-y divide-gray-100 text-sm">
                {[
                  { Icon: Phone, k: 'Mobile', v: c.mobile || mobile, mono: true },
                  { Icon: Mail, k: 'Email', v: c.email },
                  { Icon: FileText, k: 'GST number', v: c.gstNumber, mono: true },
                  { Icon: CalendarClock, k: 'Last order', v: fmtDate(detail.stats.lastOrderAt) },
                ].map(({ Icon, k, v, mono }) => (
                  <div key={k} className="flex items-center gap-3 px-4 py-3">
                    <Icon size={15} className="text-gray-400 flex-shrink-0" />
                    <dt className="text-gray-500 w-24 flex-shrink-0">{k}</dt>
                    <dd className={`text-gray-900 font-medium truncate ${mono ? 'font-mono' : ''}`}>{v || <span className="text-gray-400 font-normal font-sans">—</span>}</dd>
                  </div>
                ))}
              </dl>
            </section>

            {favourites.length > 0 && (
              <section>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-500 mb-2">Usually buys</h3>
                <div className="flex flex-wrap gap-2">
                  {favourites.map(([item, n]) => (
                    <span key={item} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-gray-100 text-sm text-gray-700">
                      {item} <span className="text-xs font-semibold text-emerald-700">×{n}</span>
                    </span>
                  ))}
                </div>
              </section>
            )}

            <section>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-500 mb-2">Invoices · {detail.invoices.length}</h3>
              <ol className="relative space-y-2.5">
                {detail.invoices.map((inv) => {
                  const open = openInv === inv._id;
                  return (
                    <li key={inv._id} className={`rounded-2xl border transition-colors ${open ? 'border-emerald-200 bg-emerald-50/40' : 'border-gray-100 hover:border-gray-200'}`}>
                      <div className="flex items-center gap-3 p-3.5">
                        <button type="button" onClick={() => setOpenInv(open ? null : inv._id)} className="flex-1 min-w-0 flex items-center gap-3 text-left sb-square" aria-expanded={open}>
                          <div className="w-10 h-10 rounded-xl bg-white border border-gray-100 flex items-center justify-center flex-shrink-0 text-emerald-600"><Receipt size={17} /></div>
                          <div className="min-w-0 flex-1">
                            <p className="font-mono text-sm font-semibold text-gray-900 truncate">{inv.invoiceNumber}</p>
                            <p className="text-xs text-gray-500 mt-0.5">{fmtDate(inv.createdAt)} · <span className="uppercase">{inv.paymentMethod}</span> · {inv.products.length} item{inv.products.length === 1 ? '' : 's'}</p>
                          </div>
                          <span className="font-bold text-gray-900 tabular-nums whitespace-nowrap">{inr(inv.totalAmount)}</span>
                          <ChevronDown size={16} className={`text-gray-400 flex-shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
                        </button>
                        <button
                          onClick={() => onDownload(inv)}
                          disabled={downloadingId === inv._id}
                          title="Download invoice PDF"
                          aria-label={`Download invoice ${inv.invoiceNumber}`}
                          className="w-9 h-9 inline-flex items-center justify-center bg-emerald-50 hover:bg-emerald-100 text-emerald-600 disabled:opacity-50 flex-shrink-0"
                        >
                          {downloadingId === inv._id ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />}
                        </button>
                      </div>
                      {open && (
                        <ul className="mx-3.5 mb-3.5 rounded-xl bg-white border border-gray-100 divide-y divide-gray-100 text-sm">
                          {inv.products.map((p, i) => (
                            <li key={i} className="flex items-center justify-between gap-3 px-3.5 py-2">
                              <span className="text-gray-800 truncate">{p.itemName}</span>
                              <span className="text-gray-500 whitespace-nowrap tabular-nums">{formatQty(p.quantity, p.unit)}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </li>
                  );
                })}
              </ol>
            </section>
          </>
        )}
      </div>
    </>
  );
}
