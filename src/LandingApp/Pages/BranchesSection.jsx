import React, { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { MapPin, Phone, Clock, Navigation, Store, Sprout, ArrowUpRight } from "lucide-react";
import { assetUrl } from "../../utils/api";

// Shown until the admin creates branches in the dashboard (Website Branches page)
const FALLBACK = [
  { _id: "f0", name: "Annanagar Ulavar Sandhai", kind: "sourcing", area: "Anna Nagar", city: "Trichy", tagline: "Sourced from regulated local markets", mapLink: "https://maps.app.goo.gl/DGArAJELjnvbCRKY8", mapQuery: "Annanagar Ulavar Sandhai, Trichy, Tamil Nadu" },
  { _id: "f1", name: "Palakarai Market", kind: "sourcing", area: "Committee Regulated Market", city: "Trichy", tagline: "Sourced from regulated local markets", mapLink: "https://maps.app.goo.gl/r4kXZ94JGiNaJdLo6", mapQuery: "Palakarai Market, Trichy, Tamil Nadu" },
  { _id: "f2", name: "Kulithalai Ulavar Sandhai", kind: "sourcing", area: "Kulithalai", city: "Karur", tagline: "Direct farm sourcing with natural quality", mapLink: "https://maps.app.goo.gl/1swoGdmhDYcSdE8T9", mapQuery: "Kulithalai Ulavar Sandhai, Karur, Tamil Nadu" },
  { _id: "f3", name: "Avalanche – Ooty", kind: "sourcing", area: "The Nilgiris", city: "Ooty", tagline: "Premium produce from high-altitude hills", mapLink: "https://maps.app.goo.gl/j7ojXbf8vjiynwFu6", mapQuery: "Avalanche, Ooty, Nilgiris, Tamil Nadu" },
];

const KIND = {
  outlet: { label: "Outlet", Icon: Store },
  sourcing: { label: "Sourcing partner", Icon: Sprout },
};

const locality = (b) => [b.area, b.city].filter(Boolean).join(", ");
const mapSearch = (b) => b.mapQuery || [b.name, b.address, b.area, b.city].filter(Boolean).join(", ");
const embedUrl = (b) => `https://maps.google.com/maps?q=${encodeURIComponent(mapSearch(b))}&output=embed&z=15`;
const directionsUrl = (b) => b.mapLink || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapSearch(b))}`;
const telHref = (phone) => `tel:${phone.replace(/[^\d+]/g, "")}`;

const BranchesSection = () => {
  const [branches, setBranches] = useState(FALLBACK);
  const [city, setCity] = useState("All");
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

  const cities = useMemo(() => {
    const list = [...new Set(branches.map((b) => b.city).filter(Boolean))];
    return list.length > 1 ? ["All", ...list] : [];
  }, [branches]);

  const visible = city === "All" ? branches : branches.filter((b) => b.city === city);
  const active = visible.find((b) => b._id === activeId) || visible[0];

  const select = (id) => {
    if (id === active?._id) return;
    setActiveId(id);
    setMapLoaded(false);
  };

  const pickCity = (c) => {
    setCity(c);
    const first = c === "All" ? branches[0] : branches.find((b) => b.city === c);
    if (first) select(first._id);
  };

  if (!branches.length) return null;

  const outlets = branches.filter((b) => b.kind === "outlet").length;
  const heading = outlets === branches.length ? "Our Branches" : outlets === 0 ? "Where We Source" : "Our Locations";
  const cityCount = new Set(branches.map((b) => b.city).filter(Boolean)).size;

  return (
    <section id="branches" className="relative py-24 sm:py-32 bg-white overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">

        {/* Header */}
        <motion.div
          className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-8 mb-12"
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="max-w-2xl">
            <p className="text-primary-green font-inter text-xs font-bold tracking-[0.25em] uppercase mb-4">Find us</p>
            <h2 className="font-outfit text-4xl sm:text-5xl font-black text-gray-900 tracking-tight mb-4">{heading}</h2>
            <p className="text-gray-500 font-inter text-base sm:text-lg leading-relaxed">
              Fresh fruit from trusted markets and farms, served across Tamil Nadu. Pick a location to see it on the map.
            </p>
          </div>

          <div className="flex items-center gap-8 lg:pb-1">
            <div>
              <p className="font-outfit text-3xl font-black text-gray-900 leading-none">{branches.length}</p>
              <p className="text-gray-500 font-inter text-xs uppercase tracking-wider mt-1.5">{branches.length === 1 ? "Location" : "Locations"}</p>
            </div>
            {cityCount > 0 && (
              <>
                <div className="w-px h-10 bg-gray-200" />
                <div>
                  <p className="font-outfit text-3xl font-black text-gray-900 leading-none">{cityCount}</p>
                  <p className="text-gray-500 font-inter text-xs uppercase tracking-wider mt-1.5">{cityCount === 1 ? "City" : "Cities"}</p>
                </div>
              </>
            )}
          </div>
        </motion.div>

        {/* City filter */}
        {cities.length > 0 && (
          <div className="flex gap-2 overflow-x-auto pb-2 mb-6 -mx-4 px-4 sm:mx-0 sm:px-0" role="tablist" aria-label="Filter by city">
            {cities.map((c) => (
              <button
                key={c}
                role="tab"
                aria-selected={city === c}
                onClick={() => pickCity(c)}
                className={`flex-shrink-0 px-4 py-2 rounded-full text-sm font-inter font-semibold border transition-colors ${
                  city === c
                    ? "bg-gray-900 text-white border-gray-900"
                    : "bg-white text-gray-600 border-gray-200 hover:border-gray-400 hover:text-gray-900"
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-6 lg:gap-8">

          {/* List */}
          <div className="order-2 lg:order-1 lg:max-h-[600px] lg:overflow-y-auto lg:pr-2 space-y-3 [scrollbar-width:thin]">
            {visible.map((b, i) => {
              const isActive = b._id === active?._id;
              const { label, Icon } = KIND[b.kind] || KIND.outlet;
              return (
                <motion.div
                  key={b._id}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.4, delay: Math.min(i, 6) * 0.05 }}
                  className={`group relative rounded-2xl border transition-all duration-300 ${
                    isActive
                      ? "border-primary-green bg-green-50/50 shadow-[0_8px_30px_rgba(21,128,61,0.10)]"
                      : "border-gray-200 bg-white hover:border-gray-300 hover:shadow-sm"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => select(b._id)}
                    aria-pressed={isActive}
                    className="w-full text-left p-5 flex gap-4"
                  >
                    <div className={`w-12 h-12 rounded-xl overflow-hidden flex-shrink-0 flex items-center justify-center transition-colors ${
                      isActive ? "bg-primary-green text-white" : "bg-gray-100 text-gray-500"
                    }`}>
                      {b.photo ? <img src={assetUrl(b.photo)} alt="" loading="lazy" className="w-full h-full object-cover" /> : <Icon className="w-5 h-5" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-3">
                        <h3 className="font-outfit font-bold text-gray-900 text-base leading-snug">{b.name}</h3>
                        <span className="flex-shrink-0 text-[10px] font-inter font-bold uppercase tracking-wider text-gray-400 mt-1">{label}</span>
                      </div>
                      {locality(b) && (
                        <p className="flex items-center gap-1.5 text-gray-500 font-inter text-sm mt-1">
                          <MapPin className="w-3.5 h-3.5 flex-shrink-0" />
                          <span className="truncate">{locality(b)}</span>
                        </p>
                      )}
                      {b.address && <p className="text-gray-500 font-inter text-sm mt-1 leading-relaxed">{b.address}</p>}
                      {b.hours && (
                        <p className="flex items-center gap-1.5 text-gray-500 font-inter text-sm mt-1">
                          <Clock className="w-3.5 h-3.5 flex-shrink-0" />{b.hours}
                        </p>
                      )}
                      {b.tagline && <p className="text-gray-400 font-inter text-xs mt-2">{b.tagline}</p>}
                    </div>
                  </button>

                  {/* Actions (always on the selected card; on hover for the rest on desktop) */}
                  <div className={`gap-2 px-5 pb-5 -mt-1 pl-[84px] ${isActive ? "flex" : "hidden sm:flex sm:opacity-0 sm:group-hover:opacity-100 sm:transition-opacity"}`}>
                    <a
                      href={directionsUrl(b)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-primary-green text-white text-xs font-inter font-semibold hover:bg-green-800 transition-colors"
                    >
                      <Navigation className="w-3.5 h-3.5" /> Directions
                    </a>
                    {b.phone && (
                      <a
                        href={telHref(b.phone)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-gray-200 bg-white text-gray-700 text-xs font-inter font-semibold hover:border-gray-400 transition-colors"
                      >
                        <Phone className="w-3.5 h-3.5" /> {b.phone}
                      </a>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </div>

          {/* Map */}
          {active && (
            <div className="order-1 lg:order-2 lg:sticky lg:top-28 self-start">
              <div className="relative rounded-3xl overflow-hidden border border-gray-200 bg-gray-100 h-[320px] sm:h-[420px] lg:h-[600px] shadow-[0_20px_60px_rgba(0,0,0,0.08)]">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={active._id}
                    className="absolute inset-0"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.3 }}
                  >
                    {!mapLoaded && (
                      <div className="absolute inset-0 flex items-center justify-center bg-gray-100">
                        <div className="w-8 h-8 rounded-full border-2 border-gray-300 border-t-primary-green animate-spin" />
                      </div>
                    )}
                    <iframe
                      title={`Map of ${active.name}`}
                      src={embedUrl(active)}
                      className="absolute inset-0 w-full h-full border-0"
                      allowFullScreen
                      loading="lazy"
                      referrerPolicy="no-referrer-when-downgrade"
                      onLoad={() => setMapLoaded(true)}
                    />
                  </motion.div>
                </AnimatePresence>

                {/* Info card over the map */}
                <motion.div
                  key={`card-${active._id}`}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.35, delay: 0.1 }}
                  className="absolute left-3 right-3 bottom-3 sm:left-5 sm:right-auto sm:bottom-5 sm:w-80 bg-white rounded-2xl shadow-xl border border-gray-100 overflow-hidden"
                >
                  {active.photo && (
                    <img src={assetUrl(active.photo)} alt={active.name} className="w-full h-28 object-cover hidden sm:block" />
                  )}
                  <div className="p-4 flex items-center gap-4">
                    <div className="min-w-0 flex-1">
                      <p className="font-outfit font-bold text-gray-900 truncate">{active.name}</p>
                      <p className="text-gray-500 font-inter text-xs truncate mt-0.5">{active.address || locality(active)}</p>
                    </div>
                    <a
                      href={directionsUrl(active)}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Open ${active.name} in Google Maps`}
                      className="flex-shrink-0 w-10 h-10 rounded-full bg-gray-900 text-white flex items-center justify-center hover:bg-primary-green transition-colors"
                    >
                      <ArrowUpRight className="w-4 h-4" />
                    </a>
                  </div>
                </motion.div>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

export default BranchesSection;
