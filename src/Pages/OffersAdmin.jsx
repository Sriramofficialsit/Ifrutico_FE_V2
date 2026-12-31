// Admin: create / edit bookable offers, open or close bookings, and switch their hero slide on or off.
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  CalendarDays, Eye, EyeOff, ImagePlus, IndianRupee, MapPin, Pencil, Plus, RefreshCw, BadgePercent, Ticket, Trash2, Users, X, AlertTriangle,
} from 'lucide-react';
import { apiFetch, assetUrl } from '../utils/api';

const MAX_MB = 6;
const ACCEPT = 'image/jpeg,image/png,image/webp';
const rs = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;
const fmtDay = (ymd) => new Date(`${ymd}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const todayIST = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
const input = 'w-full h-11 px-3.5 rounded-xl border border-gray-200 bg-white text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15';

function useObjectUrl(file) {
  const url = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => url && URL.revokeObjectURL(url), [url]);
  return url;
}

function Toggle({ on, onChange, disabled, label }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={onChange}
      className={`relative w-11 h-6 rounded-full transition-colors shrink-0 ${on ? 'bg-emerald-500' : 'bg-gray-300'} disabled:opacity-50`}>
      <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${on ? 'translate-x-5' : ''}`} />
    </button>
  );
}

function Label({ children, hint }) {
  return <span className="block text-xs font-semibold text-gray-600 mb-1.5">{children}{hint && <span className="font-normal text-gray-400"> · {hint}</span>}</span>;
}

function OfferForm({ initial, branches, onClose, onSaved }) {
  const editing = Boolean(initial?._id);
  const [form, setForm] = useState(() => ({
    title: initial?.title || '',
    tagline: initial?.tagline || '',
    description: initial?.description || '',
    highlights: (initial?.highlights || []).join('\n'),
    terms: initial?.terms || '',
    pricePerPerson: initial?.pricePerPerson ?? '',
    originalPrice: initial?.originalPrice || '',
    branches: (initial?.branches || []).map((b) => b._id || b),
    startDate: initial?.startDate || todayIST(),
    endDate: initial?.endDate || '',
    maxPeoplePerBooking: initial?.maxPeoplePerBooking ?? 20,
    capacityPerDay: initial?.capacityPerDay ?? 0,
    isActive: initial?.isActive ?? true,
    showInHero: initial?.showInHero ?? true,
  }));
  const [image, setImage] = useState(null);
  const [saving, setSaving] = useState(false);
  const preview = useObjectUrl(image);
  const shown = preview || (initial?.image ? assetUrl(initial.image) : '');
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const toggleBranch = (id) => setForm((f) => ({ ...f, branches: f.branches.includes(id) ? f.branches.filter((x) => x !== id) : [...f.branches, id] }));

  const pick = (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    if (f.size > MAX_MB * 1024 * 1024) return toast.error(`Image must be under ${MAX_MB} MB`);
    setImage(f);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!shown) return toast.error('Please upload a banner image.');
    if (!form.branches.length) return toast.error('Choose at least one branch.');
    const fd = new FormData();
    Object.entries(form).forEach(([k, v]) => fd.append(k, k === 'branches' ? v.join(',') : String(v === '' && k === 'originalPrice' ? 0 : v)));
    if (image) fd.append('image', image);
    setSaving(true);
    try {
      const res = await apiFetch(editing ? `/offers/${initial._id}` : '/offers', { method: editing ? 'PUT' : 'POST', body: fd });
      toast.success(res.message);
      onSaved();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form onSubmit={submit} className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <div>
            <h2 className="text-lg font-bold text-gray-900">{editing ? 'Edit offer' : 'New offer'}</h2>
            <p className="text-xs text-gray-500">Customers book a branch, date and number of people, and pay online.</p>
          </div>
          <button type="button" onClick={onClose} className="p-2 rounded-lg text-gray-400 hover:bg-gray-100"><X className="w-5 h-5" /></button>
        </div>

        <div className="overflow-y-auto px-6 py-5 space-y-5">
          <div>
            <Label hint="also used as the hero slide">Banner image *</Label>
            <label className="group relative block aspect-[16/7] rounded-2xl overflow-hidden bg-gray-100 border-2 border-dashed border-gray-200 hover:border-emerald-400 cursor-pointer transition">
              {shown ? (
                <>
                  <img src={shown} alt="" className="absolute inset-0 w-full h-full object-cover" />
                  <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/30 to-transparent" />
                  <div className="absolute left-5 bottom-5 text-white max-w-[70%]">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-amber-300">Hero preview</p>
                    <p className="font-extrabold text-xl leading-tight truncate">{form.title || 'Offer title'}</p>
                    {form.pricePerPerson && <p className="text-sm text-white/80">{rs(form.pricePerPerson)} / person</p>}
                  </div>
                  <span className="absolute top-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/90 text-xs font-semibold text-gray-700 opacity-0 group-hover:opacity-100 transition"><ImagePlus className="w-3.5 h-3.5" /> Replace</span>
                </>
              ) : (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-gray-400">
                  <ImagePlus className="w-8 h-8" />
                  <span className="text-sm font-medium text-gray-600">Click to upload</span>
                  <span className="text-[11px]">Wide landscape, 1920 × 1080 or larger · JPG, PNG, WebP · up to {MAX_MB} MB</span>
                </div>
              )}
              <input type="file" accept={ACCEPT} className="hidden" onChange={pick} />
            </label>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <label className="sm:col-span-2"><Label>Title *</Label><input required maxLength={100} value={form.title} onChange={set('title')} placeholder="Unlimited Ice Cream Night" className={input} /></label>
            <label className="sm:col-span-2"><Label hint="one line">Tagline</Label><input maxLength={160} value={form.tagline} onChange={set('tagline')} placeholder="Eat as many scoops as you like, all 24 flavours" className={input} /></label>
            <label><Label>Price per person (₹) *</Label><input required type="number" min="1" value={form.pricePerPerson} onChange={set('pricePerPerson')} className={input} /></label>
            <label><Label hint="optional, shown struck through">Original price (₹)</Label><input type="number" min="0" value={form.originalPrice} onChange={set('originalPrice')} className={input} /></label>
            <label><Label>Bookable from *</Label><input required type="date" value={form.startDate} onChange={set('startDate')} className={input} /></label>
            <label><Label>Bookable until *</Label><input required type="date" min={form.startDate} value={form.endDate} onChange={set('endDate')} className={input} /></label>
            <label><Label>Max people per booking</Label><input type="number" min="1" max="500" value={form.maxPeoplePerBooking} onChange={set('maxPeoplePerBooking')} className={input} /></label>
            <label><Label hint="per branch, 0 = no limit">Spots per day</Label><input type="number" min="0" value={form.capacityPerDay} onChange={set('capacityPerDay')} className={input} /></label>
          </div>

          <div>
            <Label>Branches *</Label>
            {branches.length === 0 ? (
              <p className="text-sm text-orange-600">No outlets yet. Add them under <Link to="/website-branches" className="underline">Website Branches</Link> first.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {branches.map((b) => {
                  const on = form.branches.includes(b._id);
                  return (
                    <button type="button" key={b._id} onClick={() => toggleBranch(b._id)} aria-pressed={on}
                      className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-sm transition ${on ? 'border-emerald-500 bg-emerald-50 text-emerald-700 font-semibold' : 'border-gray-200 text-gray-600 hover:bg-gray-50'}`}>
                      <MapPin className="w-3.5 h-3.5" /> {b.name}{b.area ? <span className="text-xs opacity-70">· {b.area}</span> : null}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <label className="block"><Label>Description</Label><textarea rows={3} maxLength={2000} value={form.description} onChange={set('description')} className={`${input} h-auto py-2.5`} /></label>
          <label className="block"><Label hint="one per line">What's included</Label><textarea rows={3} value={form.highlights} onChange={set('highlights')} placeholder={'All 24 natural fruit flavours\nUnlimited refills for 90 minutes'} className={`${input} h-auto py-2.5`} /></label>
          <label className="block"><Label>Terms & conditions</Label><textarea rows={3} maxLength={3000} value={form.terms} onChange={set('terms')} className={`${input} h-auto py-2.5`} /></label>

          <div className="grid sm:grid-cols-2 gap-3">
            {[
              ['isActive', 'Bookings open', 'Customers can book and pay'],
              ['showInHero', 'Show in website hero', 'Adds a slide with a Book now button'],
            ].map(([k, t, d]) => (
              <div key={k} className="flex items-center gap-3 p-3 rounded-xl bg-gray-50 border border-gray-100">
                <Toggle on={form[k]} label={t} onChange={() => setForm((f) => ({ ...f, [k]: !f[k] }))} />
                <div><p className="text-sm font-semibold text-gray-700">{t}</p><p className="text-[11px] text-gray-400">{d}</p></div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex justify-end gap-3 px-6 py-4 border-t border-gray-100">
          <button type="button" onClick={onClose} className="px-4 py-2.5 rounded-xl border border-gray-200 text-sm font-medium text-gray-600 hover:bg-gray-50">Cancel</button>
          <button type="submit" disabled={saving} className="px-5 py-2.5 rounded-xl bg-emerald-500 text-white text-sm font-semibold hover:bg-emerald-600 disabled:opacity-60 inline-flex items-center gap-2">
            {saving && <RefreshCw className="w-4 h-4 animate-spin" />}{editing ? 'Save changes' : 'Create offer'}
          </button>
        </div>
      </form>
    </div>
  );
}

export default function OffersAdmin() {
  const [items, setItems] = useState([]);
  const [branches, setBranches] = useState([]);
  const [paymentsEnabled, setPaymentsEnabled] = useState(true);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [busy, setBusy] = useState(null);

  const fetchItems = () =>
    apiFetch('/offers')
      .then((r) => { setItems(r.data); setPaymentsEnabled(r.paymentsEnabled); })
      .catch((e) => toast.error(e.message))
      .finally(() => setLoading(false));
  const load = () => { setLoading(true); return fetchItems(); };
  useEffect(() => {
    fetchItems();
    apiFetch('/locations').then((r) => setBranches((r.data || []).filter((b) => b.kind !== 'sourcing'))).catch(() => {});
  }, []);

  const flag = async (o, key) => {
    setBusy(o._id + key);
    try {
      const res = await apiFetch(`/offers/${o._id}/flags`, { method: 'PATCH', body: { [key]: !o[key] } });
      setItems((p) => p.map((x) => (x._id === o._id ? { ...x, [key]: !o[key] } : x)));
      toast.success(res.message);
    } catch (e) { toast.error(e.message); } finally { setBusy(null); }
  };

  const remove = async (o) => {
    if (!window.confirm(`Delete "${o.title}"? This cannot be undone.`)) return;
    try {
      await apiFetch(`/offers/${o._id}`, { method: 'DELETE' });
      setItems((p) => p.filter((x) => x._id !== o._id));
      toast.success('Offer deleted.');
    } catch (e) { toast.error(e.message); }
  };

  const totals = items.reduce((a, o) => ({ bookings: a.bookings + o.stats.bookings, people: a.people + o.stats.people, revenue: a.revenue + o.stats.revenue }), { bookings: 0, people: 0, revenue: 0 });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 tracking-tight">Offers</h1>
          <p className="text-sm text-gray-500 mt-1">Bookable offers customers reserve and pay for online.</p>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={load} className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-gray-200 text-gray-600 hover:bg-gray-50 text-sm font-medium">
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
          <button onClick={() => setEditing({})} className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 text-white hover:bg-emerald-600 text-sm font-semibold">
            <Plus className="w-4 h-4" /> New offer
          </button>
        </div>
      </div>

      {!paymentsEnabled && (
        <div className="flex gap-3 rounded-2xl border border-orange-200 bg-orange-50 px-5 py-4 text-sm text-orange-800">
          <AlertTriangle className="w-5 h-5 shrink-0" />
          <p>Online payments are not set up, so customers can't book yet. Add <code className="font-mono text-xs bg-white/70 px-1 rounded">RAZORPAY_KEY_ID</code> and <code className="font-mono text-xs bg-white/70 px-1 rounded">RAZORPAY_KEY_SECRET</code> to the backend <code className="font-mono text-xs">.env</code> and restart it.</p>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          { label: 'Paid bookings', value: totals.bookings, icon: Ticket },
          { label: 'People booked', value: totals.people, icon: Users },
          { label: 'Collected', value: rs(totals.revenue), icon: IndianRupee },
        ].map((s) => (
          <div key={s.label} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl flex items-center justify-center bg-emerald-50 text-emerald-600"><s.icon className="w-6 h-6" /></div>
            <div><p className="text-2xl font-bold text-gray-900">{s.value}</p><p className="text-sm text-gray-500">{s.label}</p></div>
          </div>
        ))}
      </div>

      {loading && !items.length ? (
        <div className="flex justify-center py-20"><RefreshCw className="w-8 h-8 text-emerald-500 animate-spin" /></div>
      ) : items.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm flex flex-col items-center text-center py-16 px-6 gap-3">
          <BadgePercent className="w-10 h-10 text-gray-300" />
          <p className="text-gray-700 font-semibold">No offers yet</p>
          <p className="text-gray-400 text-sm max-w-md">Create an offer such as "Unlimited Ice Cream Night". It appears as a slide in the website hero, and customers can book and pay online.</p>
          <button onClick={() => setEditing({})} className="mt-2 flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 text-white text-sm font-semibold hover:bg-emerald-600"><Plus className="w-4 h-4" /> Create your first offer</button>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-5">
          {items.map((o) => (
            <article key={o._id} className={`bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden flex flex-col ${!o.isActive || o.expired ? 'opacity-80' : ''}`}>
              <div className="relative aspect-[16/8] bg-gray-100">
                <img src={assetUrl(o.image)} alt="" className="absolute inset-0 w-full h-full object-cover" />
                <div className="absolute top-3 left-3 flex gap-1.5">
                  {o.expired ? <span className="px-2 py-0.5 rounded-full bg-gray-900/80 text-white text-[10px] font-bold uppercase tracking-wider">Ended</span>
                    : o.isActive ? <span className="px-2 py-0.5 rounded-full bg-emerald-500 text-white text-[10px] font-bold uppercase tracking-wider">Live</span>
                    : <span className="px-2 py-0.5 rounded-full bg-orange-500 text-white text-[10px] font-bold uppercase tracking-wider">Closed</span>}
                  {o.showInHero && !o.expired && o.isActive && <span className="px-2 py-0.5 rounded-full bg-white/90 text-gray-800 text-[10px] font-bold uppercase tracking-wider">In hero</span>}
                </div>
              </div>
              <div className="p-5 flex-1 flex flex-col">
                <h3 className="font-bold text-gray-900 text-lg leading-snug">{o.title}</h3>
                <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500">
                  <span className="flex items-center gap-1"><IndianRupee className="w-3 h-3" />{o.pricePerPerson} / person</span>
                  <span className="flex items-center gap-1"><CalendarDays className="w-3 h-3" />{fmtDay(o.startDate)} – {fmtDay(o.endDate)}</span>
                  <span className="flex items-center gap-1"><MapPin className="w-3 h-3" />{o.branches.map((b) => b.name).join(', ') || 'No branches'}</span>
                </div>
                <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                  {[['Bookings', o.stats.bookings], ['People', o.stats.people], ['Collected', rs(o.stats.revenue)]].map(([l, v]) => (
                    <div key={l} className="rounded-xl bg-gray-50 py-2"><p className="font-bold text-gray-900 text-sm">{v}</p><p className="text-[10px] uppercase tracking-wider text-gray-400">{l}</p></div>
                  ))}
                </div>
                <div className="mt-4 space-y-2.5">
                  <div className="flex items-center justify-between text-sm"><span className="text-gray-600">Bookings open</span><Toggle on={o.isActive} label="Bookings open" disabled={busy === o._id + 'isActive'} onChange={() => flag(o, 'isActive')} /></div>
                  <div className="flex items-center justify-between text-sm"><span className="text-gray-600 flex items-center gap-1.5">{o.showInHero ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}Show in website hero</span><Toggle on={o.showInHero} label="Show in website hero" disabled={busy === o._id + 'showInHero'} onChange={() => flag(o, 'showInHero')} /></div>
                </div>
                <div className="mt-auto pt-4 flex items-center gap-2">
                  <Link to={`/offer-bookings?offer=${o._id}`} className="flex-1 text-center px-3 py-2 rounded-xl bg-emerald-50 text-emerald-700 text-xs font-semibold hover:bg-emerald-100">View bookings</Link>
                  <button onClick={() => setEditing(o)} className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 text-xs font-semibold text-gray-600 hover:bg-gray-50"><Pencil className="w-3.5 h-3.5" />Edit</button>
                  <button onClick={() => remove(o)} title="Delete" className="p-2 rounded-xl text-gray-400 hover:text-red-500 hover:bg-red-50"><Trash2 className="w-4 h-4" /></button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {editing && <OfferForm initial={editing._id ? editing : null} branches={branches} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />}
    </div>
  );
}
