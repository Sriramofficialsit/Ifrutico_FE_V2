import { useEffect, useMemo, useState } from "react";
import {
  Images, Plus, Pencil, Trash2, RefreshCw, Eye, EyeOff, ArrowUp, ArrowDown,
  X, ImagePlus, Smartphone, Monitor,
} from "lucide-react";
import toast from "react-hot-toast";
import { apiFetch, assetUrl } from "../utils/api";

const EMPTY = { isActive: true };
const MAX_MB = 6;
const ACCEPT = "image/jpeg,image/png,image/webp";

// Picks a file, rejecting anything over the server limit before upload
const pickImage = (onPick) => (e) => {
  const f = e.target.files?.[0];
  e.target.value = "";
  if (!f) return;
  if (f.size > MAX_MB * 1024 * 1024) return toast.error(`Image must be under ${MAX_MB} MB`);
  onPick(f);
};

function useObjectUrl(file) {
  const url = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => url && URL.revokeObjectURL(url), [url]);
  return url;
}

function SlideForm({ initial, onClose, onSaved }) {
  const editing = Boolean(initial?._id);
  const [form, setForm] = useState(() => ({ ...EMPTY, ...(initial || {}) }));
  const [image, setImage] = useState(null);
  const [mobile, setMobile] = useState(null);
  const [removeMobile, setRemoveMobile] = useState(false);
  const [saving, setSaving] = useState(false);

  const imagePreview = useObjectUrl(image);
  const mobilePreview = useObjectUrl(mobile);
  const shownImage = imagePreview || (initial?.image ? assetUrl(initial.image) : "");
  const shownMobile = mobilePreview || (!removeMobile && initial?.mobileImage ? assetUrl(initial.mobileImage) : "");

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    if (!shownImage) return toast.error("Please upload a slide image.");
    const fd = new FormData();
    fd.append("isActive", String(form.isActive));
    if (image) fd.append("image", image);
    if (mobile) fd.append("mobileImage", mobile);
    else if (removeMobile) fd.append("removeMobileImage", "true");
    setSaving(true);
    try {
      const res = await apiFetch(editing ? `/hero-slides/${initial._id}` : "/hero-slides", { method: editing ? "PUT" : "POST", body: fd });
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
            <h2 className="text-lg font-bold text-gray-900">{editing ? "Edit slide" : "Add slide"}</h2>
            <p className="text-xs text-gray-500">Full-width image at the top of the website.</p>
          </div>
          <button type="button" onClick={onClose} className="p-2 rounded-lg text-gray-400 hover:bg-gray-100"><X className="w-5 h-5" /></button>
        </div>

        <div className="overflow-y-auto px-6 py-5 space-y-5">
          {/* Live preview / main image */}
          <div>
            <span className="flex items-center gap-1.5 text-xs font-semibold text-gray-600 mb-1.5"><Monitor className="w-3.5 h-3.5" /> Landscape image *</span>
            <label className="group relative block aspect-[16/7] rounded-2xl overflow-hidden bg-gray-100 border-2 border-dashed border-gray-200 hover:border-emerald-400 cursor-pointer transition">
              {shownImage ? (
                <>
                  <img src={shownImage} alt="" className="absolute inset-0 w-full h-full object-cover" />
                  <span className="absolute top-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/90 text-xs font-semibold text-gray-700 opacity-0 group-hover:opacity-100 transition">
                    <ImagePlus className="w-3.5 h-3.5" /> Replace
                  </span>
                </>
              ) : (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-gray-400">
                  <ImagePlus className="w-8 h-8" />
                  <span className="text-sm font-medium text-gray-600">Click to upload</span>
                  <span className="text-[11px]">Recommended 1920 × 1080 or wider · JPG, PNG, WebP · up to {MAX_MB} MB</span>
                </div>
              )}
              <input type="file" accept={ACCEPT} className="hidden" onChange={pickImage(setImage)} />
            </label>
            <p className="text-[11px] text-gray-400 mt-1">The image is shown full-screen on its own. Keep the important part near the centre — edges are cropped on smaller screens.</p>
          </div>

          <div className="flex items-center gap-4 p-3 rounded-xl bg-gray-50 border border-gray-100">
            <div className="w-14 h-20 rounded-lg bg-white border border-gray-200 overflow-hidden flex items-center justify-center flex-shrink-0">
              {shownMobile ? <img src={shownMobile} alt="" className="w-full h-full object-cover" /> : <Smartphone className="w-5 h-5 text-gray-300" />}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-gray-700">Phone image <span className="font-normal text-gray-400">(optional)</span></p>
              <p className="text-[11px] text-gray-400">A portrait crop (e.g. 1080 × 1600) for phones. Without it the landscape image is centre-cropped.</p>
              <div className="flex items-center gap-3 mt-2">
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 bg-white text-xs font-medium text-gray-700 hover:bg-gray-50 cursor-pointer">
                  <ImagePlus className="w-3.5 h-3.5" /> {shownMobile ? "Replace" : "Upload"}
                  <input type="file" accept={ACCEPT} className="hidden" onChange={pickImage((f) => { setMobile(f); setRemoveMobile(false); })} />
                </label>
                {shownMobile && (
                  <button type="button" className="text-xs text-red-500 hover:underline" onClick={() => { setMobile(null); setRemoveMobile(true); }}>Remove</button>
                )}
              </div>
            </div>
          </div>

          <label className="flex items-center gap-3 p-3 rounded-xl bg-gray-50 border border-gray-100 cursor-pointer">
            <input type="checkbox" checked={form.isActive} onChange={set("isActive")} className="w-4 h-4 accent-emerald-600" />
            <span className="text-sm text-gray-700">Show this slide on the website</span>
          </label>
        </div>

        <div className="flex justify-end gap-3 px-6 py-4 border-t border-gray-100">
          <button type="button" onClick={onClose} className="px-4 py-2.5 rounded-xl border border-gray-200 text-sm font-medium text-gray-600 hover:bg-gray-50">Cancel</button>
          <button type="submit" disabled={saving} className="px-5 py-2.5 rounded-xl bg-emerald-500 text-white text-sm font-semibold hover:bg-emerald-600 disabled:opacity-60 inline-flex items-center gap-2">
            {saving && <RefreshCw className="w-4 h-4 animate-spin" />}
            {editing ? "Save changes" : "Add slide"}
          </button>
        </div>
      </form>
    </div>
  );
}

export default function HeroSlides() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null); // null = closed, {} = new, doc = edit
  const [busyId, setBusyId] = useState(null);

  const fetchItems = () =>
    apiFetch("/hero-slides")
      .then((res) => setItems(res.data))
      .catch((err) => toast.error(err.message))
      .finally(() => setLoading(false));

  const load = () => {
    setLoading(true);
    return fetchItems();
  };
  useEffect(() => { fetchItems(); }, []);

  const toggleActive = async (s) => {
    setBusyId(s._id);
    try {
      const res = await apiFetch(`/hero-slides/${s._id}/active`, { method: "PATCH", body: { isActive: !s.isActive } });
      setItems((prev) => prev.map((x) => (x._id === s._id ? { ...x, isActive: !s.isActive } : x)));
      toast.success(res.message);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (s) => {
    if (!window.confirm("Delete this slide? This cannot be undone.")) return;
    setBusyId(s._id);
    try {
      await apiFetch(`/hero-slides/${s._id}`, { method: "DELETE" });
      setItems((prev) => prev.filter((x) => x._id !== s._id));
      toast.success("Slide deleted.");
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
      await apiFetch("/hero-slides/reorder", { method: "PATCH", body: { ids: next.map((x) => x._id) } });
    } catch (err) {
      toast.error(err.message);
      load();
    }
  };

  const shown = items.filter((x) => x.isActive).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 tracking-tight">Hero Slides</h1>
          <p className="text-sm text-gray-500 mt-1">Full-width images that rotate at the top of the public website.</p>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={() => load()} className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-gray-200 text-gray-600 hover:bg-gray-50 text-sm font-medium">
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} /> Refresh
          </button>
          <button onClick={() => setEditing({})} className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 text-white hover:bg-emerald-600 text-sm font-semibold">
            <Plus className="w-4 h-4" /> Add slide
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          { label: "Total slides", value: items.length, icon: Images },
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

      {!loading && items.length > 0 && shown === 0 && (
        <div className="rounded-2xl border border-orange-200 bg-orange-50 px-5 py-3 text-sm text-orange-700">
          All slides are hidden, so the website is showing its built-in images. Show at least one slide to use your own.
        </div>
      )}

      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3">
            <RefreshCw className="w-8 h-8 text-emerald-500 animate-spin" />
            <p className="text-gray-400 text-sm">Loading slides…</p>
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center justify-center text-center py-16 px-6 gap-3">
            <Images className="w-10 h-10 text-gray-300" />
            <p className="text-gray-700 font-semibold">No slides yet</p>
            <p className="text-gray-400 text-sm max-w-md">
              Until you add one, the website shows a few built-in photos. Upload wide landscape images (1920 × 1080 or larger) for the best result.
            </p>
            <button onClick={() => setEditing({})} className="mt-2 flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 text-white text-sm font-semibold hover:bg-emerald-600">
              <Plus className="w-4 h-4" /> Add your first slide
            </button>
          </div>
        ) : (
          <ul className="divide-y divide-gray-100">
            {items.map((s, i) => (
              <li key={s._id} className={`flex flex-col md:flex-row md:items-center gap-4 p-4 sm:p-5 ${s.isActive ? "" : "bg-gray-50/60"}`}>
                <div className="flex items-center gap-4 flex-1 min-w-0">
                  <div className="flex flex-col gap-1">
                    <button onClick={() => move(i, -1)} disabled={i === 0} className="p-1 rounded-md text-gray-400 hover:bg-gray-100 disabled:opacity-25" title="Move up"><ArrowUp className="w-3.5 h-3.5" /></button>
                    <button onClick={() => move(i, 1)} disabled={i === items.length - 1} className="p-1 rounded-md text-gray-400 hover:bg-gray-100 disabled:opacity-25" title="Move down"><ArrowDown className="w-3.5 h-3.5" /></button>
                  </div>
                  <div className={`relative w-36 sm:w-44 aspect-[16/9] rounded-xl overflow-hidden flex-shrink-0 bg-gray-100 ${s.isActive ? "" : "opacity-50"}`}>
                    <img src={assetUrl(s.image)} alt="" className="w-full h-full object-cover" />
                    <span className="absolute top-1.5 left-1.5 text-[10px] font-bold text-white bg-black/50 rounded-md px-1.5 py-0.5">{i + 1}</span>
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-bold text-gray-900">Slide {i + 1}</p>
                      {!s.isActive && <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-orange-50 text-orange-600">Hidden</span>}
                    </div>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1 text-xs text-gray-400">
                      <span className="flex items-center gap-1"><Smartphone className="w-3 h-3" />{s.mobileImage ? "Phone image set" : "Uses landscape on phones"}</span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 md:justify-end">
                  <button onClick={() => toggleActive(s)} disabled={busyId === s._id}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 text-xs font-semibold text-gray-600 hover:bg-gray-50">
                    {s.isActive ? <><EyeOff className="w-3.5 h-3.5" />Hide</> : <><Eye className="w-3.5 h-3.5" />Show</>}
                  </button>
                  <button onClick={() => setEditing(s)} className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 text-xs font-semibold text-gray-600 hover:bg-gray-50">
                    <Pencil className="w-3.5 h-3.5" />Edit
                  </button>
                  <button onClick={() => remove(s)} disabled={busyId === s._id} className="p-2 rounded-xl text-gray-400 hover:text-red-500 hover:bg-red-50" title="Delete">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {editing && (
        <SlideForm
          initial={editing._id ? editing : null}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); load(); }}
        />
      )}
    </div>
  );
}
