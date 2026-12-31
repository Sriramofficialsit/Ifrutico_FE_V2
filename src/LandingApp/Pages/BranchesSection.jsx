import React, { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  MapPin, Phone, Clock, Navigation, Store, Sprout, Search, ChevronRight, ExternalLink, Building2, Leaf,
} from "lucide-react";
import { assetUrl } from "../../utils/api";

// Shown until the admin creates branches in the dashboard (Website Branches page)
const FALLBACK = [
  { _id: "f0", name: "Annanagar Ulavar Sandhai", kind: "sourcing", area: "Anna Nagar", city: "Trichy", tagline: "Sourced from regulated local markets", mapLink: "https://maps.app.goo.gl/DGArAJELjnvbCRKY8", mapQuery: "Annanagar Ulavar Sandhai, Trichy, Tamil Nadu" },
  { _id: "f1", name: "Palakarai Market", kind: "sourcing", area: "Committee Regulated Market", city: "Trichy", tagline: "Sourced from regulated local markets", mapLink: "https://maps.app.goo.gl/r4kXZ94JGiNaJdLo6", mapQuery: "Palakarai Market, Trichy, Tamil Nadu" },
  { _id: "f2", name: "Kulithalai Ulavar Sandhai", kind: "sourcing", area: "Kulithalai", city: "Karur", tagline: "Direct farm sourcing with natural quality", mapLink: "https://maps.app.goo.gl/1swoGdmhDYcSdE8T9", mapQuery: "Kulithalai Ulavar Sandhai, Karur, Tamil Nadu" },
  { _id: "f3", name: "Avalanche – Ooty", kind: "sourcing", area: "The Nilgiris", city: "Ooty", tagline: "Premium produce from high-altitude hills", mapLink: "https://maps.app.goo.gl/j7ojXbf8vjiynwFu6", mapQuery: "Avalanche, Ooty, Nilgiris, Tamil Nadu" },
];

const KIND = {
  outlet: { label: "Outlet", Icon: Store, badge: "bg-orange-50 text-orange-700 ring-orange-600/15" },
  sourcing: { label: "Sourcing partner", Icon: Sprout, badge: "bg-emerald-50 text-emerald-700 ring-emerald-600/15" },
};

const locality = (b) => [b.area, b.city].filter(Boolean).join(", ");
const mapSearch = (b) => b.mapQuery || [b.name, b.address, b.area, b.city].filter(Boolean).join(", ");
const embedUrl = (b) => `https://maps.google.com/maps?q=${encodeURIComponent(mapSearch(b))}&output=embed&z=15`;
const directionsUrl = (b) => b.mapLink || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapSearch(b))}`;
const telHref = (phone) => `tel:${phone.replace(/[^\d+]/g, "")}`;
const pad = (n) => String(n).padStart(2, "0");
const ease = [0.22, 1, 0.36, 1];

const BranchesSection = () => {
  const [branches, setBranches] = useState(FALLBACK);
  const [city, setCity] = useState("All");
  const [query, setQuery] = useState("");
  const [activeId, setActiveId] = useState(FALLBACK[0]._id);
  const [mapLoaded, setMapLoaded] = useState(false);

  useEffect(() => {
    let alive = true;
    fetch("/api/locations/public")
      .then((r) => r.json())
      .then((res) => {
        if (!alive || !res?.success || !res.configured) return;
        setBranches(res.data);
        setActiveId(res.data[0]?._id ?? null);
        setMapLoaded(false);
      })
      .catch(() => {});
    return () => { alive = false; };
  }, []);

  const cityCounts = useMemo(() => {
    const m = new Map();
    branches.forEach((b) => b.city && m.set(b.city, (m.get(b.city) || 0) + 1));
    return m;
  }, [branches]);
  const cities = cityCounts.size > 1 ? ["All", ...cityCounts.keys()] : [];

  const q = query.trim().toLowerCase();
  const visible = branches.filter((b) =>
    (city === "All" || b.city === city) &&
    (!q || [b.name, b.area, b.city, b.address].some((v) => v?.toLowerCase().includes(q))),
  );
  const active = visible.find((b) => b._id === activeId) || visible[0] || null;

  const select = (id) => {
    if (id === active?._id) return;
    setActiveId(id);
    setMapLoaded(false);
  };
  const pickCity = (c) => {
    setCity(c);
    setMapLoaded(false);
  };

  if (!branches.length) return null;

  const outlets = branches.filter((b) => b.kind === "outlet").length;
  const sourcing = branches.length - outlets;
  const heading = outlets === branches.length ? "Visit a Frutico near you" : outlets === 0 ? "Where our fruit comes from" : "Our locations";

  const stats = [
    { value: pad(branches.length), label: branches.length === 1 ? "Location" : "Locations", Icon: MapPin },
    cityCounts.size > 0 && { value: pad(cityCounts.size), label: cityCounts.size === 1 ? "City" : "Cities", Icon: Building2 },
    sourcing > 0 && { value: pad(sourcing), label: "Sourcing partners", Icon: Leaf },
    outlets > 0 && { value: pad(outlets), label: outlets === 1 ? "Outlet" : "Outlets", Icon: Store },
  ].filter(Boolean).slice(0, 3);

  const activeKind = KIND[active?.kind] || KIND.outlet;

  return (
    <section id="branches" className="relative py-24 sm:py-32 bg-gradient-to-b from-white via-[#f7faf7] to-white overflow-hidden">
      {/* Subtle grid backdrop */}
      <div
        className="absolute inset-0 pointer-events-none opacity-[0.35] [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_75%)]"
        style={{ backgroundImage: "linear-gradient(#e5efe7 1px, transparent 1px), linear-gradient(90deg, #e5efe7 1px, transparent 1px)", backgroundSize: "48px 48px" }}
      />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <motion.div
          className="grid lg:grid-cols-[1fr_auto] gap-10 items-end mb-12 sm:mb-14"
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.7, ease }}
        >
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-2 text-primary-green font-inter text-xs font-bold tracking-[0.22em] uppercase mb-4">
              <span className="w-8 h-px bg-primary-green" /> Our Network
            </p>
            <h2 className="font-outfit text-4xl sm:text-5xl font-extrabold text-gray-900 tracking-tight leading-[1.1]">{heading}</h2>
            <p className="mt-4 text-gray-500 font-inter text-base sm:text-lg leading-relaxed">
              Fresh fruit from trusted markets and farms across Tamil Nadu. Search or pick a location to see it on the map and get directions.
            </p>
          </div>

          <dl className="flex divide-x divide-gray-200 rounded-2xl bg-white ring-1 ring-gray-200/80 shadow-sm">
            {stats.map((s) => (
              <div key={s.label} className="px-5 sm:px-7 py-4 sm:py-5">
                <dt className="flex items-center gap-1.5 text-[11px] font-inter font-semibold uppercase tracking-wider text-gray-500 whitespace-nowrap">
                  <s.Icon className="w-3.5 h-3.5 text-primary-green" /> {s.label}
                </dt>
                <dd className="mt-1.5 font-outfit text-3xl font-bold text-gray-900 tabular-nums leading-none">{s.value}</dd>
              </div>
            ))}
          </dl>
        </motion.div>

        {/* Locator */}
        <motion.div
          className="grid lg:grid-cols-[400px_minmax(0,1fr)] rounded-[28px] bg-white ring-1 ring-gray-200/80 shadow-[0_30px_80px_-30px_rgba(16,64,32,0.25)] overflow-hidden"
          initial={{ opacity: 0, y: 32 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.8, ease }}
        >
          {/* Sidebar */}
          <div className="flex flex-col border-b lg:border-b-0 lg:border-r border-gray-100 min-h-0 lg:h-[640px]">
            <div className="p-5 sm:p-6 space-y-4 border-b border-gray-100">
              <div className="relative">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search by name, area or city"
                  aria-label="Search locations"
                  className="w-full pl-10 pr-4 py-3 rounded-xl bg-gray-50 ring-1 ring-gray-200 focus:ring-2 focus:ring-primary-green/40 focus:bg-white outline-none font-inter text-sm text-gray-800 placeholder:text-gray-400 transition"
                />
              </div>
              {cities.length > 0 && (
                <div className="flex gap-1.5 overflow-x-auto [scrollbar-width:none] -mx-1 px-1" role="tablist" aria-label="Filter by city">
                  {cities.map((c) => {
                    const on = city === c;
                    return (
                      <button
                        key={c}
                        role="tab"
                        aria-selected={on}
                        onClick={() => pickCity(c)}
                        className={`relative flex-shrink-0 px-3.5 py-1.5 rounded-lg text-[13px] font-inter font-semibold transition-colors ${on ? "text-white" : "text-gray-600 hover:text-gray-900 hover:bg-gray-100"}`}
                      >
                        {on && <motion.span layoutId="branch-city" className="absolute inset-0 rounded-lg bg-primary-green" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
                        <span className="relative">{c}{c !== "All" && <span className={`ml-1.5 ${on ? "text-white/70" : "text-gray-400"}`}>{cityCounts.get(c)}</span>}</span>
                      </button>
                    );
                  })}
                </div>
              )}
              <p className="text-xs font-inter text-gray-400">
                Showing <span className="font-semibold text-gray-700">{visible.length}</span> of {branches.length} locations
              </p>
            </div>

            <ul className="flex-1 overflow-y-auto max-h-[360px] lg:max-h-none p-2 sm:p-3 [scrollbar-width:thin]" data-lenis-prevent>
              {visible.length === 0 && (
                <li className="flex flex-col items-center text-center py-12 px-6">
                  <Search className="w-8 h-8 text-gray-300 mb-3" />
                  <p className="font-inter text-sm font-semibold text-gray-700">No locations found</p>
                  <button onClick={() => { setQuery(""); setCity("All"); }} className="mt-2 text-sm font-inter font-semibold text-primary-green hover:underline">Clear filters</button>
                </li>
              )}
              {visible.map((b, i) => {
                const isActive = b._id === active?._id;
                const { Icon } = KIND[b.kind] || KIND.outlet;
                return (
                  <li key={b._id}>
                    <button
                      type="button"
                      onClick={() => select(b._id)}
                      aria-pressed={isActive}
                      className={`group relative w-full text-left flex items-center gap-4 p-3 sm:p-3.5 rounded-2xl transition-colors ${isActive ? "bg-emerald-50/80" : "hover:bg-gray-50"}`}
                    >
                      {isActive && <motion.span layoutId="branch-active" className="absolute left-0 top-3 bottom-3 w-[3px] rounded-full bg-primary-green" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
                      <div className={`relative w-14 h-14 rounded-xl overflow-hidden flex-shrink-0 flex items-center justify-center ring-1 transition-colors ${
                        isActive ? "bg-primary-green text-white ring-primary-green" : "bg-white text-gray-500 ring-gray-200 group-hover:ring-gray-300"
                      }`}>
                        {b.photo ? <img src={assetUrl(b.photo)} alt="" loading="lazy" className="absolute inset-0 w-full h-full object-cover" /> : <Icon className="w-5 h-5" />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="flex items-baseline gap-2">
                          <span className={`font-outfit text-[11px] font-bold tabular-nums ${isActive ? "text-primary-green" : "text-gray-400"}`}>{pad(i + 1)}</span>
                          <span className="font-outfit font-semibold text-gray-900 truncate">{b.name}</span>
                        </p>
                        {locality(b) && <p className="mt-0.5 text-sm font-inter text-gray-500 truncate">{locality(b)}</p>}
                      </div>
                      <ChevronRight className={`w-4 h-4 flex-shrink-0 transition-all ${isActive ? "text-primary-green translate-x-0.5" : "text-gray-300 group-hover:text-gray-500"}`} />
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Map */}
          <div className="relative h-[480px] sm:h-[560px] lg:h-[640px] bg-gray-100">
            {active ? (
              <>
                <AnimatePresence mode="wait">
                  <motion.div key={active._id} className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.35 }}>
                    {!mapLoaded && (
                      <div className="absolute inset-0 flex items-center justify-center">
                        <div className="w-8 h-8 rounded-full border-2 border-gray-300 border-t-primary-green animate-spin" />
                      </div>
                    )}
                    <iframe
                      title={`Map of ${active.name}`}
                      src={embedUrl(active)}
                      className={`absolute inset-0 w-full h-full border-0 transition-opacity duration-500 ${mapLoaded ? "opacity-100" : "opacity-0"}`}
                      allowFullScreen
                      loading="lazy"
                      referrerPolicy="no-referrer-when-downgrade"
                      onLoad={() => setMapLoaded(true)}
                    />
                  </motion.div>
                </AnimatePresence>

                {/* Detail card */}
                <AnimatePresence mode="wait">
                  <motion.article
                    key={`card-${active._id}`}
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 8 }}
                    transition={{ duration: 0.4, delay: 0.05, ease }}
                    className="absolute left-3 right-3 bottom-3 sm:left-auto sm:right-5 sm:bottom-5 sm:w-[360px] rounded-2xl bg-white shadow-[0_20px_50px_-12px_rgba(0,0,0,0.3)] ring-1 ring-black/5 overflow-hidden"
                  >
                    {active.photo && (
                      <img src={assetUrl(active.photo)} alt={active.name} className="hidden sm:block w-full h-36 object-cover" />
                    )}
                    <div className="p-5">
                      <span className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-inter font-semibold ring-1 ring-inset ${activeKind.badge}`}>
                        <activeKind.Icon className="w-3 h-3" /> {activeKind.label}
                      </span>
                      <h3 className="mt-2.5 font-outfit text-xl font-bold text-gray-900 leading-snug">{active.name}</h3>
                      {active.tagline && <p className="mt-1 text-sm font-inter text-gray-500">{active.tagline}</p>}

                      <dl className="mt-4 space-y-2.5 text-sm font-inter">
                        {(active.address || locality(active)) && (
                          <div className="flex gap-3">
                            <dt className="sr-only">Address</dt>
                            <MapPin className="w-4 h-4 mt-0.5 flex-shrink-0 text-gray-400" />
                            <dd className="text-gray-700 leading-relaxed">{active.address || locality(active)}</dd>
                          </div>
                        )}
                        {active.hours && (
                          <div className="flex gap-3">
                            <dt className="sr-only">Hours</dt>
                            <Clock className="w-4 h-4 mt-0.5 flex-shrink-0 text-gray-400" />
                            <dd className="text-gray-700">{active.hours}</dd>
                          </div>
                        )}
                        {active.phone && (
                          <div className="flex gap-3">
                            <dt className="sr-only">Phone</dt>
                            <Phone className="w-4 h-4 mt-0.5 flex-shrink-0 text-gray-400" />
                            <dd><a href={telHref(active.phone)} className="text-gray-700 hover:text-primary-green">{active.phone}</a></dd>
                          </div>
                        )}
                      </dl>

                      <div className="mt-5 pt-4 border-t border-gray-100 flex gap-2">
                        <a
                          href={directionsUrl(active)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-primary-green px-4 py-2.5 text-sm font-inter font-semibold text-white hover:bg-green-800 transition-colors"
                        >
                          <Navigation className="w-4 h-4" /> Get directions
                        </a>
                        {active.phone ? (
                          <a href={telHref(active.phone)} className="inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-inter font-semibold text-gray-700 ring-1 ring-gray-200 hover:bg-gray-50 transition-colors">
                            <Phone className="w-4 h-4" /> Call
                          </a>
                        ) : (
                          <a href={directionsUrl(active)} target="_blank" rel="noopener noreferrer" aria-label="Open in Google Maps"
                            className="inline-flex items-center justify-center rounded-xl px-3.5 py-2.5 text-gray-700 ring-1 ring-gray-200 hover:bg-gray-50 transition-colors">
                            <ExternalLink className="w-4 h-4" />
                          </a>
                        )}
                      </div>
                    </div>
                  </motion.article>
                </AnimatePresence>
              </>
            ) : (
              <div className="absolute inset-0 flex items-center justify-center text-gray-400 font-inter text-sm">Select a location to view the map</div>
            )}
          </div>
        </motion.div>
      </div>
    </section>
  );
};

export default BranchesSection;
