import React, { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Link } from "react-router-dom";
import { Apple, Carrot, Flower2, Nut, Leaf, Wheat, IceCreamCone, ShoppingBag, ChevronDown, Search, ArrowUpRight } from "lucide-react";
import { assetUrl } from "../../utils/api";
import { imageForFlavour } from "../flavourImages";

const PAGE = 12;
const ease = [0.22, 1, 0.36, 1];

// Look for each preset category; custom categories fall back to the ice-cream style
const CATEGORY = {
  fruits: { Icon: Apple, tint: "from-rose-100 to-orange-50", ink: "text-rose-500" },
  vegetables: { Icon: Carrot, tint: "from-orange-100 to-amber-50", ink: "text-orange-500" },
  flowers: { Icon: Flower2, tint: "from-pink-100 to-fuchsia-50", ink: "text-pink-500" },
  nuts: { Icon: Nut, tint: "from-amber-100 to-yellow-50", ink: "text-amber-600" },
  spices: { Icon: Wheat, tint: "from-red-100 to-orange-50", ink: "text-red-500" },
  herbals: { Icon: Leaf, tint: "from-emerald-100 to-lime-50", ink: "text-emerald-600" },
};
const DEFAULT_LOOK = { Icon: IceCreamCone, tint: "from-lime-100 to-emerald-50", ink: "text-primary-green" };

const titleCase = (s = "") => s.toLowerCase().replace(/(^|[\s(/-])(\p{L})/gu, (m, p, c) => p + c.toUpperCase());
const timeLabel = (iso) => {
  const d = iso ? new Date(iso) : null;
  return d && !Number.isNaN(d) ? d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }) : "";
};

const order = (name) =>
  window.dispatchEvent(new CustomEvent("open-order-modal", { detail: { productName: name } }));

const AvailableFlavors = () => {
  const [items, setItems] = useState(null); // null = loading
  const [updatedAt, setUpdatedAt] = useState("");
  const [cat, setCat] = useState("all");
  const [query, setQuery] = useState("");
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    let alive = true;
    fetch("/api/product/public")
      .then((r) => r.json())
      .then((res) => {
        if (!alive) return;
        setItems(res?.success ? res.data : []);
        setUpdatedAt(res?.updatedAt || "");
      })
      .catch(() => alive && setItems([]));
    return () => { alive = false; };
  }, []);

  const counts = useMemo(() => {
    const m = new Map();
    (items || []).forEach((p) => p.category && m.set(p.category, (m.get(p.category) || 0) + 1));
    return m;
  }, [items]);

  // Nothing in stock (or the request failed): leave the section out rather than show an empty shelf
  if (items && items.length === 0) return null;

  const q = query.trim().toLowerCase();
  const filtered = (items || []).filter((p) => (cat === "all" || p.category === cat) && (!q || p.name.toLowerCase().includes(q)));
  const shown = showAll ? filtered : filtered.slice(0, PAGE);
  const limitedCount = (items || []).filter((p) => p.availability === "limited").length;

  return (
    <section id="available" className="relative py-20 sm:py-28 bg-[#123524] text-white overflow-hidden">
      {/* Ambient light + dotted texture */}
      <div className="absolute -top-40 -right-32 w-[36rem] h-[36rem] rounded-full bg-primary-green/40 blur-[140px] pointer-events-none" />
      <div className="absolute -bottom-40 -left-32 w-[30rem] h-[30rem] rounded-full bg-mango-orange/15 blur-[140px] pointer-events-none" />
      <div className="absolute inset-0 opacity-[0.06] pointer-events-none" style={{ backgroundImage: "radial-gradient(circle at 1px 1px, #fff 1px, transparent 0)", backgroundSize: "26px 26px" }} />

      <div className="relative max-w-7xl mx-auto px-5 sm:px-8 lg:px-12">
        {/* Header */}
        <motion.div
          className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-8 mb-10"
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.7, ease }}
        >
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/10 ring-1 ring-white/15 backdrop-blur px-3.5 py-1.5 text-xs font-inter font-semibold text-white/90">
              <span className="relative flex w-2 h-2">
                <span className="absolute inset-0 rounded-full bg-emerald-400 animate-ping opacity-70" />
                <span className="relative w-2 h-2 rounded-full bg-emerald-400" />
              </span>
              Live stock{updatedAt && ` · updated ${timeLabel(updatedAt)}`}
            </span>
            <h2 className="mt-5 font-outfit text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.05]">
              Available <span className="font-berkshire font-normal text-secondary-green">right now</span>
            </h2>
            <p className="mt-4 text-white/70 font-inter text-base sm:text-lg leading-relaxed">
              Freshly churned and in our freezers today. Tap a flavour to order it before it's gone.
            </p>
          </div>

          {items && (
            <div className="flex items-stretch gap-3 font-inter">
              <div className="rounded-2xl bg-white/10 ring-1 ring-white/15 backdrop-blur px-5 py-4 min-w-[110px]">
                <p className="font-outfit text-3xl font-extrabold tabular-nums leading-none">{items.length}</p>
                <p className="mt-2 text-[11px] uppercase tracking-wider text-white/60">In stock</p>
              </div>
              {limitedCount > 0 && (
                <div className="rounded-2xl bg-amber-400/15 ring-1 ring-amber-300/30 backdrop-blur px-5 py-4 min-w-[110px]">
                  <p className="font-outfit text-3xl font-extrabold text-amber-300 tabular-nums leading-none">{limitedCount}</p>
                  <p className="mt-2 text-[11px] uppercase tracking-wider text-amber-200/80">Few left</p>
                </div>
              )}
            </div>
          )}
        </motion.div>

        {/* Filters */}
        {items && (counts.size > 1 || items.length > PAGE) && (
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-8">
            {counts.size > 1 && (
              <div className="flex gap-2 overflow-x-auto [scrollbar-width:none] -mx-5 px-5 sm:mx-0 sm:px-0 flex-1" role="tablist" aria-label="Filter by category">
                {["all", ...counts.keys()].map((c) => {
                  const on = cat === c;
                  return (
                    <button
                      key={c}
                      role="tab"
                      aria-selected={on}
                      onClick={() => { setCat(c); setShowAll(false); }}
                      className={`flex-shrink-0 px-4 py-2 rounded-full text-sm font-inter font-semibold transition-colors ${
                        on ? "bg-white text-[#123524]" : "bg-white/10 text-white/80 ring-1 ring-white/15 hover:bg-white/15 hover:text-white"
                      }`}
                    >
                      {c === "all" ? "All" : titleCase(c)}
                      <span className={`ml-1.5 tabular-nums ${on ? "text-[#123524]/50" : "text-white/45"}`}>{c === "all" ? items.length : counts.get(c)}</span>
                    </button>
                  );
                })}
              </div>
            )}
            {items.length > PAGE && (
              <div className="relative sm:w-64 sm:ml-auto">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/50" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => { setQuery(e.target.value); setShowAll(false); }}
                  placeholder="Find a flavour"
                  aria-label="Find a flavour"
                  className="w-full pl-10 pr-4 py-2.5 rounded-full bg-white/10 ring-1 ring-white/15 text-white placeholder:text-white/45 focus:ring-2 focus:ring-secondary-green/60 outline-none font-inter text-sm"
                />
              </div>
            )}
          </div>
        )}

        {/* Grid */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
          {!items &&
            Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="aspect-[4/5] rounded-[1.75rem] bg-white/10 animate-pulse" />
            ))}

          <AnimatePresence mode="popLayout">
            {shown.map((p, i) => {
              const look = CATEGORY[p.category] || DEFAULT_LOOK;
              const name = titleCase(p.name);
              const limited = p.availability === "limited";
              const img = p.image ? assetUrl(p.image) : imageForFlavour(p.name);
              return (
                <motion.article
                  key={p.key}
                  layout
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{ duration: 0.45, delay: Math.min(i % PAGE, 8) * 0.05, ease }}
                  className="group relative aspect-[4/5] rounded-[1.75rem] overflow-hidden bg-white/5 ring-1 ring-white/10 shadow-[0_24px_48px_-24px_rgba(0,0,0,0.6)] hover:-translate-y-1.5 hover:ring-white/30 transition-all duration-500"
                >
                  {img ? (
                    <img src={img} alt={`${name} ice cream`} loading="lazy"
                      className="absolute inset-0 w-full h-full object-cover transition-transform duration-[900ms] ease-out group-hover:scale-110" />
                  ) : (
                    <div className={`absolute inset-0 bg-gradient-to-br ${look.tint} flex items-center justify-center`}>
                      <look.Icon className={`w-14 h-14 ${look.ink}`} strokeWidth={1.5} />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />

                  <span className={`absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-inter font-bold backdrop-blur-md ${
                    limited ? "bg-amber-400 text-gray-950" : "bg-white/90 text-emerald-700"
                  }`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${limited ? "bg-gray-950 animate-pulse" : "bg-emerald-500"}`} />
                    {limited ? "Few left" : "In stock"}
                  </span>

                  <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5 flex items-end justify-between gap-3">
                    <div className="min-w-0">
                      {p.category && <p className="text-[11px] font-inter font-semibold uppercase tracking-[0.16em] text-secondary-green">{titleCase(p.category)}</p>}
                      <h3 className="mt-1 font-outfit font-extrabold text-white text-lg sm:text-2xl leading-tight line-clamp-2">{name}</h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => order(name)}
                      aria-label={`Order ${name}`}
                      title={`Order ${name}`}
                      className="flex-shrink-0 h-11 w-11 sm:w-auto sm:px-4 rounded-full bg-white text-gray-950 inline-flex items-center justify-center gap-2 font-inter font-bold text-sm hover:bg-secondary-green transition-colors shadow-lg"
                    >
                      <ShoppingBag className="w-4 h-4" /><span className="hidden sm:inline">Order</span>
                    </button>
                  </div>
                </motion.article>
              );
            })}
          </AnimatePresence>

          {/* Closing card: always leads on to the full menu (and fills the row when only a few are in stock).
              On mobile it is a full-width row so its text never outgrows a half-width tile */}
          {items && filtered.length > 0 && (showAll || filtered.length <= PAGE) && (
            <Link to="/flavours#categories"
              className="group relative col-span-2 md:col-span-1 md:aspect-[4/5] rounded-[1.5rem] md:rounded-[1.75rem] overflow-hidden border-2 border-dashed border-white/20 bg-white/5 hover:bg-white/10 transition flex flex-row md:flex-col items-center md:items-stretch md:justify-between gap-4 p-4 sm:p-5 md:p-6">
              <span className="shrink-0 w-12 h-12 rounded-2xl bg-secondary-green/20 text-secondary-green flex items-center justify-center"><IceCreamCone className="w-6 h-6" /></span>
              <div className="min-w-0 flex-1 md:flex-none">
                <p className="font-outfit text-lg sm:text-xl md:text-2xl font-extrabold leading-tight">See the full menu</p>
                <p className="mt-1 text-[13px] sm:text-sm text-white/60">55+ natural flavours, made to order for events.</p>
                <span className="mt-2 md:mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-secondary-green group-hover:gap-2.5 transition-all">Browse flavours <ArrowUpRight className="w-4 h-4" /></span>
              </div>
            </Link>
          )}
        </div>

        {items && filtered.length === 0 && (
          <p className="text-center text-white/70 font-inter py-12">
            No flavours match.{" "}
            <button onClick={() => { setQuery(""); setCat("all"); }} className="font-semibold text-secondary-green hover:underline">Show all</button>
          </p>
        )}

        {filtered.length > PAGE && (
          <div className="flex justify-center mt-10">
            <button
              onClick={() => setShowAll((s) => !s)}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-white text-[#123524] font-inter font-bold text-sm hover:bg-secondary-green transition"
            >
              {showAll ? "Show fewer" : `Show all ${filtered.length} flavours`}
              <ChevronDown className={`w-4 h-4 transition-transform ${showAll ? "rotate-180" : ""}`} />
            </button>
          </div>
        )}
      </div>
    </section>
  );
};

export default AvailableFlavors;
