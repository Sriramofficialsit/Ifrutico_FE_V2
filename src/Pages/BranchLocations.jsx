import { useEffect, useMemo, useState } from "react";
import {
  MapPin, Plus, Pencil, Trash2, RefreshCw, Eye, EyeOff, ArrowUp, ArrowDown,
  X, Phone, Clock, ExternalLink, ImagePlus, Store, Sprout, Download,
} from "lucide-react";
import toast from "react-hot-toast";
import { apiFetch, assetUrl } from "../utils/api";

const EMPTY = {
  name: "", kind: "outlet", area: "", city: "", address: "", tagline: "",
  phone: "", hours: "", mapLink: "", mapQuery: "", isActive: true,
};

const KIND_LABEL = { outlet: "Outlet", sourcing: "Sourcing partner" };

const inputCls =
  "w-full px-3.5 py-2.5 rounded-xl border border-gray-200 bg-white text-sm text-gray-800 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 transition";

function Field({ label, hint, children, className = "" }) {
  return (
    <label className={`block ${className}`}>
      <span className="block text-xs font-semibold text-gray-600 mb-1.5">{label}</span>
      {children}
      {hint && <span className="block text-[11px] text-gray-400 mt-1">{hint}</span>}
    </label>
  );
}

function BranchForm({ initial, onClose, onSaved }) {
  const editing = Boolean(initial?._id);
  const [form, setForm] = useState(() => ({ ...EMPTY, ...(initial || {}) }));
  const [file, setFile] = useState(null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [saving, setSaving] = useState(false);

  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);
  const shownPhoto = preview || (!removePhoto && initial?.photo ? assetUrl(initial.photo) : "");

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return toast.error("Branch name is required.");
    const fd = new FormData();
    for (const k of Object.keys(EMPTY)) fd.append(k, typeof form[k] === "boolean" ? String(form[k]) : (form[k] ?? "").trim());
    if (file) fd.append("photo", file);
    else if (removePhoto) fd.append("removePhoto", "true");
    setSaving(true);
    try {
      const res = await apiFetch(editing ? `/locations/${initial._id}` : "/locations", { method: editing ? "PUT" : "POST", body: fd });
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
      <form onSubmit={submit} className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <div>
            <h2 className="text-lg font-bold text-gray-900">{editing ? "Edit branch" : "Add branch"}</h2>
            <p className="text-xs text-gray-500">Shown in the "Our Branches" section of the website.</p>
          </div>
          <button type="button" onClick={onClose} className="p-2 rounded-lg text-gray-400 hover:bg-gray-100"><X className="w-5 h-5" /></button>
        </div>

        <div className="overflow-y-auto px-6 py-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Branch name *" className="sm:col-span-2">
            <input className={inputCls} value={form.name} onChange={set("name")} maxLength={100} placeholder="e.g. Irutico – Thillai Nagar" />
          </Field>
          <Field label="Type">
            <select className={inputCls} value={form.kind} onChange={set("kind")}>
              <option value="outlet">Outlet (store / kiosk)</option>
              <option value="sourcing">Sourcing partner (market / farm)</option>
            </select>
          </Field>
          <Field label="City">
            <input className={inputCls} value={form.city} onChange={set("city")} maxLength={60} placeholder="Trichy" />
          </Field>
          <Field label="Area / locality">
            <input className={inputCls} value={form.area} onChange={set("area")} maxLength={100} placeholder="Thillai Nagar" />
          </Field>
          <Field label="Phone">
            <input className={inputCls} value={form.phone} onChange={set("phone")} maxLength={30} placeholder="+91 98765 43210" />
          </Field>
          <Field label="Full address" className="sm:col-span-2">
            <textarea className={`${inputCls} resize-none`} rows={2} value={form.address} onChange={set("address")} maxLength={300} />
          </Field>
          <Field label="Opening hours">
            <input className={inputCls} value={form.hours} onChange={set("hours")} maxLength={100} placeholder="Daily · 10 AM – 10 PM" />
          </Field>
          <Field label="Short description">
            <input className={inputCls} value={form.tagline} onChange={set("tagline")} maxLength={160} placeholder="Our flagship parlour" />
          </Field>
          <Field label="Google Maps link" hint="Share link from Google Maps — used for the Directions button." className="sm:col-span-2">
            <input className={inputCls} value={form.mapLink} onChange={set("mapLink")} maxLength={500} placeholder="https://maps.app.goo.gl/…" />
          </Field>
          <Field label="Map search text" hint="What the embedded map looks up. Leave blank to use name, area and city." className="sm:col-span-2">
            <input className={inputCls} value={form.mapQuery} onChange={set("mapQuery")} maxLength={200} placeholder="Irutico, Thillai Nagar, Trichy" />
          </Field>

          <div className="sm:col-span-2">
            <span className="block text-xs font-semibold text-gray-600 mb-1.5">Photo</span>
            <div className="flex items-center gap-4">
              <div className="w-28 h-20 rounded-xl bg-gray-100 border border-gray-200 overflow-hidden flex items-center justify-center flex-shrink-0">
                {shownPhoto ? <img src={shownPhoto} alt="" className="w-full h-full object-cover" /> : <ImagePlus className="w-6 h-6 text-gray-300" />}
              </div>
              <div className="flex flex-col gap-2">
                <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-gray-200 text-sm font-medium text-gray-700 hover:bg-gray-50 cursor-pointer">
                  <ImagePlus className="w-4 h-4" /> {shownPhoto ? "Replace photo" : "Upload photo"}
                  <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden"
                    onChange={(e) => { const f = e.target.files?.[0]; if (f) { setFile(f); setRemovePhoto(false); } e.target.value = ""; }} />
                </label>
                {shownPhoto && (
                  <button type="button" className="text-xs text-red-500 hover:underline text-left"
                    onClick={() => { setFile(null); setRemovePhoto(true); }}>Remove photo</button>
                )}
                <span className="text-[11px] text-gray-400">JPG, PNG or WebP, up to 4 MB. Landscape works best.</span>
              </div>
            </div>
          </div>

          <label className="sm:col-span-2 flex items-center gap-3 p-3 rounded-xl bg-gray-50 border border-gray-100 cursor-pointer">
            <input type="checkbox" checked={form.isActive} onChange={set("isActive")} className="w-4 h-4 accent-emerald-600" />
            <span className="text-sm text-gray-700">Show this branch on the website</span>
          </label>
        </div>

        <div className="flex justify-end gap-3 px-6 py-4 border-t border-gray-100">
          <button type="button" onClick={onClose} className="px-4 py-2.5 rounded-xl border border-gray-200 text-sm font-medium text-gray-600 hover:bg-gray-50">Cancel</button>
          <button type="submit" disabled={saving} className="px-5 py-2.5 rounded-xl bg-emerald-500 text-white text-sm font-semibold hover:bg-emerald-600 disabled:opacity-60 inline-flex items-center gap-2">
            {saving && <RefreshCw className="w-4 h-4 animate-spin" />}
            {editing ? "Save changes" : "Add branch"}
          </button>
        </div>
      </form>
    </div>
  );
}

export default function BranchLocations() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null); // null = closed, {} = new, doc = edit
  const [busyId, setBusyId] = useState(null);

  const fetchItems = () =>
    apiFetch("/locations")
      .then((res) => setItems(res.data))
      .catch((err) => toast.error(err.message))
      .finally(() => setLoading(false));

  const load = () => {
    setLoading(true);
    return fetchItems();
  };
  useEffect(() => { fetchItems(); }, []);

  const toggleActive = async (b) => {
    setBusyId(b._id);
    try {
      const res = await apiFetch(`/locations/${b._id}/active`, { method: "PATCH", body: { isActive: !b.isActive } });
      setItems((prev) => prev.map((x) => (x._id === b._id ? { ...x, isActive: !b.isActive } : x)));
      toast.success(res.message);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (b) => {
    if (!window.confirm(`Delete "${b.name}"? This cannot be undone.`)) return;
    setBusyId(b._id);
    try {
      await apiFetch(`/locations/${b._id}`, { method: "DELETE" });
      setItems((prev) => prev.filter((x) => x._id !== b._id));
      toast.success("Branch deleted.");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const move = async (index, dir) => {
    const next = [...items];
    const j = index + dir;
    if (j < 0 || j >= next.length) return;
    [next[index], next[j]] = [next[j], next[index]];
    setItems(next);
    try {
      await apiFetch("/locations/reorder", { method: "PATCH", body: { ids: next.map((x) => x._id) } });
    } catch (err) {
      toast.error(err.message);
      load();
    }
  };

  const importDefaults = async () => {
    try {
      const res = await apiFetch("/locations/import-defaults", { method: "POST" });
      toast.success(res.message);
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const shown = items.filter((x) => x.isActive).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 tracking-tight">Website Branches</h1>
          <p className="text-sm text-gray-500 mt-1">Manage the branch list shown on the public landing page.</p>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={() => load()} className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-gray-200 text-gray-600 hover:bg-gray-50 text-sm font-medium">
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} /> Refresh
          </button>
          <button onClick={() => setEditing({})} className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 text-white hover:bg-emerald-600 text-sm font-semibold">
            <Plus className="w-4 h-4" /> Add branch
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          { label: "Total branches", value: items.length, icon: MapPin },
          { label: "Shown on website", value: shown, icon: Eye },
          { label: "Hidden", value: items.length - shown, icon: EyeOff },
        ].map((s) => (
          <div key={s.label} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl flex items-center justify-center bg-emerald-50 text-emerald-600"><s.icon className="w-6 h-6" /></div>
            <div>
              <p className="text-2xl font-bold text-gray-900">{s.value}</p>
              <p className="text-sm text-gray-500">{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3">
            <RefreshCw className="w-8 h-8 text-emerald-500 animate-spin" />
            <p className="text-gray-400 text-sm">Loading branches…</p>
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center justify-center text-center py-16 px-6 gap-3">
            <MapPin className="w-10 h-10 text-gray-300" />
            <p className="text-gray-700 font-semibold">No branches yet</p>
            <p className="text-gray-400 text-sm max-w-md">
              Until you add one, the website keeps showing its original four sourcing locations.
              Import them to start editing, or add your own.
            </p>
            <div className="flex gap-3 mt-2">
              <button onClick={importDefaults} className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-gray-200 text-sm font-medium text-gray-700 hover:bg-gray-50">
                <Download className="w-4 h-4" /> Import current website list
              </button>
              <button onClick={() => setEditing({})} className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 text-white text-sm font-semibold hover:bg-emerald-600">
                <Plus className="w-4 h-4" /> Add branch
              </button>
            </div>
          </div>
        ) : (
          <ul className="divide-y divide-gray-100">
            {items.map((b, i) => (
              <li key={b._id} className={`flex flex-col md:flex-row md:items-center gap-4 p-4 sm:p-5 ${b.isActive ? "" : "bg-gray-50/60"}`}>
                <div className="flex items-center gap-4 flex-1 min-w-0">
                  <div className="flex flex-col gap-1">
                    <button onClick={() => move(i, -1)} disabled={i === 0} className="p-1 rounded-md text-gray-400 hover:bg-gray-100 disabled:opacity-25" title="Move up"><ArrowUp className="w-3.5 h-3.5" /></button>
                    <button onClick={() => move(i, 1)} disabled={i === items.length - 1} className="p-1 rounded-md text-gray-400 hover:bg-gray-100 disabled:opacity-25" title="Move down"><ArrowDown className="w-3.5 h-3.5" /></button>
                  </div>
                  <div className={`w-20 h-14 rounded-xl overflow-hidden flex-shrink-0 bg-gray-100 flex items-center justify-center ${b.isActive ? "" : "opacity-50"}`}>
                    {b.photo
                      ? <img src={assetUrl(b.photo)} alt="" className="w-full h-full object-cover" />
                      : (b.kind === "sourcing" ? <Sprout className="w-5 h-5 text-gray-400" /> : <Store className="w-5 h-5 text-gray-400" />)}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-bold text-gray-900 truncate">{b.name}</p>
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-gray-100 text-gray-500">{KIND_LABEL[b.kind]}</span>
                      {!b.isActive && <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-orange-50 text-orange-600">Hidden</span>}
                    </div>
                    <p className="text-sm text-gray-500 truncate flex items-center gap-1 mt-0.5">
                      <MapPin className="w-3.5 h-3.5 flex-shrink-0" />
                      {[b.area, b.city].filter(Boolean).join(", ") || b.address || "No location set"}
                    </p>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1 text-xs text-gray-400">
                      {b.phone && <span className="flex items-center gap-1"><Phone className="w-3 h-3" />{b.phone}</span>}
                      {b.hours && <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{b.hours}</span>}
                      {b.mapLink && <a href={b.mapLink} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-emerald-600 hover:underline"><ExternalLink className="w-3 h-3" />Map</a>}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 md:justify-end">
                  <button onClick={() => toggleActive(b)} disabled={busyId === b._id}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 text-xs font-semibold text-gray-600 hover:bg-gray-50">
                    {b.isActive ? <><EyeOff className="w-3.5 h-3.5" />Hide</> : <><Eye className="w-3.5 h-3.5" />Show</>}
                  </button>
                  <button onClick={() => setEditing(b)} className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 text-xs font-semibold text-gray-600 hover:bg-gray-50">
                    <Pencil className="w-3.5 h-3.5" />Edit
                  </button>
                  <button onClick={() => remove(b)} disabled={busyId === b._id} className="p-2 rounded-xl text-gray-400 hover:text-red-500 hover:bg-red-50" title="Delete">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {editing && (
        <BranchForm
          initial={editing._id ? editing : null}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); load(); }}
        />
      )}
    </div>
  );
}
