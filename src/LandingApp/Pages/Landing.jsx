import React, { useCallback, useEffect, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { Link } from "react-router-dom";
import { ArrowRight, CalendarDays, ChevronLeft, ChevronRight, MapPin, Pause, Play, Tag } from "lucide-react";
import { assetUrl } from "../../utils/api";
import slideA from "../images/gsap3.webp";
import slideB from "../images/gsap1.webp";
import slideC from "../images/dealer.webp";
import slideD from "../images/gsap2.webp";

const SLIDE_MS = 6500;

// Shown until the admin uploads slides in the dashboard (Website → Hero Slides)
const FALLBACK = [
  { _id: "f0", image: slideA },
  { _id: "f1", image: slideB },
  { _id: "f2", image: slideC },
  { _id: "f3", image: slideD },
];

const fmtDay = (ymd) => new Date(`${ymd}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
const rupees = (n) => `₹${Number(n || 0).toLocaleString("en-IN")}`;

const src = (path) => (path?.startsWith("/uploads") ? assetUrl(path) : path);

const Landing = () => {
  const [slides, setSlides] = useState(FALLBACK);
  const [index, setIndex] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const [inView, setInView] = useState(true);
  const [tabVisible, setTabVisible] = useState(true);
  const [seen, setSeen] = useState(() => new Set([0, 1]));
  const reduceMotion = useReducedMotion();
  const sectionRef = useRef(null);
  const touch = useRef(null);

  useEffect(() => {
    let alive = true;
    fetch("/api/hero-slides/public")
      .then((r) => r.json())
      .then((res) => {
        if (!alive || !res?.success) return;
        // Bookable offers (switched on in Offers → Show in hero) lead the carousel, then the image slides
        const offers = (res.offers || []).map((o) => ({ ...o, _id: `offer-${o._id}`, offerId: o._id, isOffer: true }));
        if (!offers.length && !res.data?.length) return;
        setSlides([...offers, ...(res.data?.length ? res.data : FALLBACK)]);
        setIndex(0);
        setSeen(new Set([0, 1]));
      })
      .catch(() => {});
    return () => { alive = false; };
  }, []);

  // Stop the clock while the hero is off-screen or the tab is hidden
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0.25 });
    io.observe(el);
    const onVis = () => setTabVisible(!document.hidden);
    document.addEventListener("visibilitychange", onVis);
    return () => { io.disconnect(); document.removeEventListener("visibilitychange", onVis); };
  }, []);

  const count = slides.length;
  // Mounts the new and following image; images already shown stay mounted so cross-fades never flash
  const go = useCallback((i) => {
    const n = ((i % count) + count) % count;
    setIndex(n);
    setSeen((prev) => (prev.has(n) && prev.has((n + 1) % count) ? prev : new Set([...prev, n, (n + 1) % count])));
  }, [count]);
  const next = useCallback(() => go(index + 1), [go, index]);
  const prev = useCallback(() => go(index - 1), [go, index]);

  // Portrait frame only when every slide has a portrait mobile image, or an offer needs room for its copy
  const mobileAspect = slides.every((s) => s.mobileImage) || slides.some((s) => s.isOffer) ? "aspect-[4/5]" : "aspect-[4/3]";

  const paused = count < 2 || hovered || userPaused || !inView || !tabVisible;

  const onKeyDown = (e) => {
    if (e.key === "ArrowRight") { e.preventDefault(); next(); }
    if (e.key === "ArrowLeft") { e.preventDefault(); prev(); }
  };
  const onTouchStart = (e) => { touch.current = e.touches[0].clientX; };
  const onTouchEnd = (e) => {
    if (touch.current == null) return;
    const dx = e.changedTouches[0].clientX - touch.current;
    touch.current = null;
    if (Math.abs(dx) > 50) (dx < 0 ? next : prev)();
  };


  return (
    <section
      ref={sectionRef}
      className="relative w-full bg-[#FBF8F1] px-3 pt-24 pb-4 sm:px-5 sm:pt-28 md:p-0 md:h-[100svh] md:min-h-[560px] md:max-h-[1100px] md:bg-gray-950 text-white"
      aria-roledescription="carousel"
      aria-label="Featured"
      tabIndex={0}
      onKeyDown={onKeyDown}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      <style>{`
        @keyframes hero-progress { from { transform: scaleX(0); } to { transform: scaleX(1); } }
        @keyframes hero-kenburns { from { transform: scale(1.12); } to { transform: scale(1); } }
        @keyframes hero-rise { from { opacity: 0; transform: translateY(18px); } to { opacity: 1; transform: none; } }
      `}</style>

      {/* Mobile: a framed card with space around it (below the floating nav). md+: full-bleed */}
      <div className={`relative w-full overflow-hidden bg-gray-950 rounded-[1.75rem] shadow-[0_20px_40px_-20px_rgba(0,0,0,0.45)] ${mobileAspect} md:aspect-auto md:h-full md:rounded-none md:shadow-none`}>
      {/* Images — stacked and cross-faded so there is never a blank frame */}
      {slides.map((s, i) => {
        const isActive = i === index;
        return (
          <div
            key={s._id}
            className={`absolute inset-0 transition-opacity duration-[1200ms] ease-out ${isActive ? "opacity-100 z-[1]" : "opacity-0 z-0"}`}
            aria-hidden={!isActive}
          >
            {seen.has(i) && (
              <picture>
                {s.mobileImage && <source media="(max-width: 767px)" srcSet={src(s.mobileImage)} />}
                <img
                  key={isActive ? `on-${index}` : "off"}
                  src={src(s.image)}
                  alt={s.isOffer ? s.title : `Frutico natural fruit ice cream — slide ${i + 1}`}
                  loading={i === 0 ? "eager" : "lazy"}
                  fetchPriority={i === 0 ? "high" : "auto"}
                  decoding="async"
                  className="absolute inset-0 w-full h-full object-cover"
                  style={isActive && !reduceMotion ? { animation: `hero-kenburns ${SLIDE_MS + 1500}ms ease-out forwards` } : undefined}
                />
              </picture>
            )}
          </div>
        );
      })}

      {/* Offer slide: copy + Book now over a left-side scrim (plain image slides stay image-only) */}
      {slides[index]?.isOffer && (() => {
        const o = slides[index];
        return (
          <div key={o._id} className="absolute inset-0 z-[3] flex items-end md:items-center pointer-events-none">
            <div className="absolute inset-0 bg-gradient-to-t md:bg-gradient-to-r from-black/80 via-black/45 to-transparent" />
            <div className="relative w-full max-w-7xl mx-auto px-5 sm:px-8 lg:px-12 pb-20 sm:pb-24 md:pb-0 pointer-events-auto">
              <div className="max-w-xl motion-safe:animate-[hero-rise_700ms_ease-out_both]">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400 text-gray-950 text-[11px] font-bold uppercase tracking-[0.18em]">
                  <Tag className="w-3.5 h-3.5" /> Limited offer
                </span>
                <h2 className="mt-3 md:mt-4 font-outfit font-extrabold text-2xl sm:text-4xl md:text-5xl lg:text-6xl leading-[1.05] tracking-tight text-white">{o.title}</h2>
                {o.tagline && <p className="mt-2 md:mt-3 text-sm sm:text-base md:text-lg text-white/85 leading-relaxed line-clamp-2 md:line-clamp-none">{o.tagline}</p>}
                <div className="mt-3 md:mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-white/85">
                  <span className="flex items-baseline gap-2">
                    <span className="font-outfit text-2xl md:text-3xl font-extrabold text-white">{rupees(o.pricePerPerson)}</span>
                    <span className="text-white/70">/ person</span>
                    {o.originalPrice > o.pricePerPerson && <span className="text-white/55 line-through">{rupees(o.originalPrice)}</span>}
                  </span>
                  <span className="flex items-center gap-1.5"><CalendarDays className="w-4 h-4" />{o.startDate === o.endDate ? fmtDay(o.startDate) : `${fmtDay(o.startDate)} – ${fmtDay(o.endDate)}`}</span>
                  <span className="flex items-center gap-1.5"><MapPin className="w-4 h-4" />{o.branchCount} branch{o.branchCount === 1 ? "" : "es"}</span>
                </div>
                <Link to={`/offers/${o.offerId}`}
                  className="mt-4 md:mt-7 inline-flex items-center gap-2 h-11 sm:h-14 px-6 sm:px-7 rounded-full bg-white text-gray-950 font-semibold text-base hover:bg-amber-300 transition-colors shadow-lg shadow-black/20">
                  Book now <ArrowRight className="w-5 h-5" />
                </Link>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Light scrims so the nav and slide controls stay readable on any image */}
      <div className="hidden md:block absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-black/30 to-transparent z-[2] pointer-events-none" />
      <div className="absolute inset-x-0 bottom-0 h-28 md:h-40 bg-gradient-to-t from-black/50 via-black/15 to-transparent z-[2] pointer-events-none" />

      {/* Controls */}
      {count > 1 && (
        <div className="absolute inset-x-0 bottom-0 z-[4]">
          <div className="max-w-7xl mx-auto px-4 sm:px-8 lg:px-12 pb-4 sm:pb-10 flex items-end gap-3 sm:gap-6">
            <p className="font-outfit font-bold tabular-nums text-sm text-white/90 shrink-0 pb-0.5">
              <span className="text-white text-lg">{String(index + 1).padStart(2, "0")}</span>
              <span className="text-white/50"> / {String(count).padStart(2, "0")}</span>
            </p>

            <div className="flex-1 flex gap-2 pb-2" role="tablist" aria-label="Choose slide">
              {slides.map((s, i) => (
                <button
                  key={s._id}
                  role="tab"
                  aria-selected={i === index}
                  aria-label={`Slide ${i + 1}`}
                  onClick={() => go(i)}
                  className="group relative flex-1 h-6 -my-2.5 flex items-center"
                >
                  <span className="relative block w-full h-[3px] rounded-full bg-white/25 overflow-hidden group-hover:bg-white/40 transition-colors">
                    {i < index && <span className="absolute inset-0 bg-white/80" />}
                    {i === index && (
                      <span
                        key={`p-${index}-${count}`}
                        className="absolute inset-0 bg-white origin-left"
                        style={{
                          animation: `hero-progress ${SLIDE_MS}ms linear forwards`,
                          animationPlayState: paused ? "paused" : "running",
                        }}
                        onAnimationEnd={next}
                      />
                    )}
                  </span>
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button onClick={() => setUserPaused((p) => !p)} aria-label={userPaused ? "Play slideshow" : "Pause slideshow"}
                className="hidden sm:flex w-11 h-11 items-center justify-center rounded-full border border-white/25 bg-white/10 backdrop-blur-md hover:bg-white hover:text-gray-900 transition-colors">
                {userPaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
              </button>
              <button onClick={prev} aria-label="Previous slide"
                className="w-9 h-9 sm:w-11 sm:h-11 flex items-center justify-center rounded-full border border-white/25 bg-white/10 backdrop-blur-md hover:bg-white hover:text-gray-900 transition-colors">
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button onClick={next} aria-label="Next slide"
                className="w-9 h-9 sm:w-11 sm:h-11 flex items-center justify-center rounded-full border border-white/25 bg-white/10 backdrop-blur-md hover:bg-white hover:text-gray-900 transition-colors">
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      )}
      </div>
    </section>
  );
};


export default Landing;
