import React, { useCallback, useEffect, useRef, useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import processVideo from "../images/process.mp4";
import {
  Play, Pause, Volume2, VolumeX, RotateCcw, Leaf, Droplets, Blend, Snowflake, IceCreamCone,
  ShieldCheck, Milk, Sprout,
} from "lucide-react";

// Each step is mapped to an equal share of the video's length.
const STEPS = [
  { label: "Fresh ingredients", Icon: Leaf, description: "Handpicked fruit from Kolli Hills & the Nilgiris, paired with farm-fresh village milk." },
  { label: "Preparation", Icon: Droplets, description: "Fruit is washed, peeled and cut by hand. No chemicals, no preservatives." },
  { label: "Blending", Icon: Blend, description: "Blended to a smooth, rich base, sweetened only with sulphur-free sugar." },
  { label: "Freezing", Icon: Snowflake, description: "Quick-frozen at controlled temperatures to lock in natural flavour." },
  { label: "Serving", Icon: IceCreamCone, description: "Scooped fresh and served. Pure fruit, in every bite." },
];

const PROMISES = [
  { Icon: ShieldCheck, label: "No preservatives" },
  { Icon: Sprout, label: "Real fruit" },
  { Icon: Milk, label: "Village milk" },
];

const fmt = (s) => {
  if (!Number.isFinite(s) || s < 0) return "0:00";
  const m = Math.floor(s / 60);
  return `${m}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
};

const ease = [0.22, 1, 0.36, 1];

const ProcessVideoSection = () => {
  const videoRef = useRef(null);
  const frameRef = useRef(null);
  const reduce = useReducedMotion();
  const [isPlaying, setIsPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [started, setStarted] = useState(false);

  const stepLen = duration ? duration / STEPS.length : 0;
  const activeStep = stepLen ? Math.min(Math.floor(time / stepLen), STEPS.length - 1) : 0;
  const stepFill = (i) => {
    if (!stepLen) return 0;
    if (i < activeStep) return 1;
    if (i > activeStep) return 0;
    return Math.min(1, (time - i * stepLen) / stepLen);
  };

  // Keep state in sync with the element itself (play() can be rejected, ended, etc.)
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    const onTime = () => setTime(v.currentTime);
    const onMeta = () => setDuration(v.duration || 0);
    const onPlay = () => { setIsPlaying(true); setStarted(true); };
    const onPause = () => setIsPlaying(false);
    const onVol = () => setMuted(v.muted);
    v.addEventListener("timeupdate", onTime);
    v.addEventListener("loadedmetadata", onMeta);
    v.addEventListener("play", onPlay);
    v.addEventListener("pause", onPause);
    v.addEventListener("volumechange", onVol);
    if (v.readyState >= 1) onMeta();
    return () => {
      v.removeEventListener("timeupdate", onTime);
      v.removeEventListener("loadedmetadata", onMeta);
      v.removeEventListener("play", onPlay);
      v.removeEventListener("pause", onPause);
      v.removeEventListener("volumechange", onVol);
    };
  }, []);

  // Pause when scrolled out of view
  useEffect(() => {
    const el = frameRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting && videoRef.current && !videoRef.current.paused) videoRef.current.pause();
    }, { threshold: 0.15 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const play = useCallback(() => {
    const p = videoRef.current?.play();
    if (p && p.catch) p.catch(() => {});
  }, []);

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) play(); else v.pause();
  };

  const toggleMute = () => {
    const v = videoRef.current;
    if (v) v.muted = !v.muted;
  };

  const seekTo = (t) => {
    const v = videoRef.current;
    if (!v || !duration) return;
    v.currentTime = Math.max(0, Math.min(duration - 0.05, t));
    setTime(v.currentTime);
  };

  const seekToStep = (i) => {
    seekTo(i * stepLen + 0.01);
    play();
  };

  const onBarClick = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    seekTo(((e.clientX - r.left) / r.width) * duration);
  };

  const onBarKey = (e) => {
    if (e.key === "ArrowRight") { e.preventDefault(); seekTo(time + 5); }
    if (e.key === "ArrowLeft") { e.preventDefault(); seekTo(time - 5); }
  };

  const reveal = (delay = 0) => reduce ? {} : {
    initial: { opacity: 0, y: 24 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, margin: "-80px" },
    transition: { duration: 0.7, ease, delay },
  };

  const Current = STEPS[activeStep];

  return (
    <section
      id="process-section"
      className="relative py-24 sm:py-32 overflow-hidden bg-[#0c2418] text-white"
      aria-labelledby="process-heading"
    >
      {/* Soft background: brand-green glow + fine grid, no external assets */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute -top-40 left-1/2 -translate-x-1/2 w-[1100px] h-[600px] rounded-full bg-[radial-gradient(closest-side,rgba(52,168,83,0.22),transparent)]" />
        <div className="absolute bottom-0 right-0 w-[600px] h-[400px] rounded-full bg-[radial-gradient(closest-side,rgba(251,146,60,0.10),transparent)]" />
        <div className="absolute inset-0 opacity-[0.05] [background-image:linear-gradient(rgba(255,255,255,.6)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.6)_1px,transparent_1px)] [background-size:56px_56px] [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]" />
      </div>

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <motion.div className="grid lg:grid-cols-12 gap-8 lg:gap-12 items-end mb-12 sm:mb-16" {...reveal()}>
          <div className="lg:col-span-7">
            <p className="inline-flex items-center gap-3 text-emerald-300 font-inter text-xs font-bold tracking-[0.22em] uppercase mb-5">
              <span className="w-8 h-px bg-emerald-300/70" /> The Art of Crafting
            </p>
            <h2 id="process-heading" className="font-outfit text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.05]">
              Crafted with
              <br />
              <span className="font-berkshire font-normal text-emerald-300">Love</span>
              {" "}&{" "}
              <span className="font-berkshire font-normal text-amber-300">Nature</span>
            </h2>
          </div>
          <div className="lg:col-span-5">
            <p className="text-white/65 font-inter text-base sm:text-lg leading-relaxed">
              From the orchard to your cup, every scoop goes through five careful steps.
              Watch how we turn real fruit into ice cream, with nothing artificial added.
            </p>
            <ul className="mt-5 flex flex-wrap gap-2">
              {PROMISES.map(({ Icon, label }) => (
                <li key={label} className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.06] ring-1 ring-white/10 px-3 py-1.5 text-xs font-inter font-semibold text-white/80">
                  <Icon className="w-3.5 h-3.5 text-emerald-300" /> {label}
                </li>
              ))}
            </ul>
          </div>
        </motion.div>

        {/* Player */}
        <motion.div ref={frameRef} className="relative" {...reveal(0.1)}>
          <div className="relative rounded-[28px] overflow-hidden bg-black ring-1 ring-white/10 shadow-[0_40px_120px_-30px_rgba(0,0,0,0.7)]">
            <div className="relative aspect-[16/9] sm:aspect-[21/9]">
              <video
                ref={videoRef}
                src={`${processVideo}#t=0.5`}
                className="absolute inset-0 w-full h-full object-cover"
                preload="metadata"
                playsInline
                loop
                onClick={togglePlay}
              />

              {/* Bottom scrim for controls/legibility */}
              <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-black/75 via-black/30 to-transparent" />

              {/* Chapter label, top-left */}
              <div className="absolute top-4 left-4 sm:top-6 sm:left-6 pointer-events-none">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeStep}
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 6 }}
                    transition={{ duration: 0.3 }}
                    className="inline-flex items-center gap-2 rounded-full bg-black/45 backdrop-blur-md ring-1 ring-white/15 pl-1.5 pr-3.5 py-1.5"
                  >
                    <span className="grid place-items-center w-6 h-6 rounded-full bg-emerald-400 text-[#0c2418]">
                      <Current.Icon className="w-3.5 h-3.5" />
                    </span>
                    <span className="text-xs font-inter font-semibold tracking-wide">
                      <span className="text-white/60 tabular-nums">{String(activeStep + 1).padStart(2, "0")} / {String(STEPS.length).padStart(2, "0")}</span>
                      <span className="mx-2 text-white/30">·</span>
                      {Current.label}
                    </span>
                  </motion.div>
                </AnimatePresence>
              </div>

              {/* Big play button before start / when paused */}
              <AnimatePresence>
                {!isPlaying && (
                  <motion.button
                    type="button"
                    onClick={togglePlay}
                    aria-label={started ? "Resume video" : "Play video"}
                    className="absolute inset-0 grid place-items-center bg-black/25"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                  >
                    <span className="flex flex-col items-center gap-4">
                      <span className="relative grid place-items-center w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-white text-[#0c2418] shadow-2xl transition-transform duration-300 hover:scale-105">
                        {!started && !reduce && <span className="absolute inset-0 rounded-full ring-2 ring-white/60 animate-ping" />}
                        <Play className="w-8 h-8 sm:w-9 sm:h-9 fill-current ml-1" />
                      </span>
                      {!started && (
                        <span className="text-sm font-inter font-semibold text-white/90">
                          Watch the process{duration ? ` · ${fmt(duration)}` : ""}
                        </span>
                      )}
                    </span>
                  </motion.button>
                )}
              </AnimatePresence>

              {/* Control bar */}
              <div className="absolute inset-x-0 bottom-0 px-4 sm:px-6 pb-4 sm:pb-5">
                {/* Segmented scrubber: one segment per step */}
                <div
                  role="slider"
                  tabIndex={0}
                  aria-label="Seek video"
                  aria-valuemin={0}
                  aria-valuemax={Math.round(duration)}
                  aria-valuenow={Math.round(time)}
                  aria-valuetext={`${fmt(time)} of ${fmt(duration)}`}
                  onClick={onBarClick}
                  onKeyDown={onBarKey}
                  className="group flex gap-1.5 py-2 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 rounded"
                >
                  {STEPS.map((s, i) => (
                    <div key={s.label} className="relative flex-1 h-1 group-hover:h-1.5 transition-all rounded-full bg-white/25 overflow-hidden">
                      <div className="absolute inset-y-0 left-0 bg-white rounded-full" style={{ width: `${stepFill(i) * 100}%` }} />
                    </div>
                  ))}
                </div>

                <div className="mt-1.5 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={togglePlay}
                    aria-label={isPlaying ? "Pause" : "Play"}
                    className="grid place-items-center w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 ring-1 ring-white/15 transition"
                  >
                    {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={toggleMute}
                    aria-label={muted ? "Unmute" : "Mute"}
                    className="grid place-items-center w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 ring-1 ring-white/15 transition"
                  >
                    {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                  </button>
                  <span className="font-inter text-xs font-semibold tabular-nums text-white/80">
                    {fmt(time)} <span className="text-white/40">/ {fmt(duration)}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => seekToStep(0)}
                    className="ml-auto hidden sm:inline-flex items-center gap-1.5 rounded-full px-3 h-9 text-xs font-inter font-semibold text-white/80 hover:text-white hover:bg-white/10 transition"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Start over
                  </button>
                </div>
              </div>
            </div>
          </div>
        </motion.div>

        {/* Steps timeline */}
        <motion.ol
          className="mt-6 sm:mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4"
          {...reveal(0.15)}
        >
          {STEPS.map((step, i) => {
            const active = i === activeStep && started;
            const done = started && i < activeStep;
            return (
              <li key={step.label} className={i === STEPS.length - 1 ? "sm:col-span-2 lg:col-span-1" : ""}>
                <button
                  type="button"
                  onClick={() => seekToStep(i)}
                  aria-current={active ? "step" : undefined}
                  className={`group relative flex flex-col justify-start w-full h-full text-left rounded-2xl p-5 ring-1 transition-all duration-300 overflow-hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 ${
                    active
                      ? "bg-white text-gray-900 ring-white shadow-[0_20px_50px_-20px_rgba(0,0,0,0.6)]"
                      : "bg-white/[0.04] ring-white/10 hover:bg-white/[0.08] hover:ring-white/20"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className={`grid place-items-center w-10 h-10 rounded-xl transition-colors ${
                      active ? "bg-primary-green text-white" : done ? "bg-emerald-400/15 text-emerald-300" : "bg-white/[0.06] text-white/70 group-hover:text-white"
                    }`}>
                      <step.Icon className="w-5 h-5" />
                    </span>
                    <span className={`font-outfit text-sm font-bold tabular-nums ${active ? "text-primary-green" : "text-white/35"}`}>
                      {String(i + 1).padStart(2, "0")}
                    </span>
                  </div>
                  <h3 className={`mt-4 font-outfit text-lg font-bold tracking-tight ${active ? "text-gray-900" : "text-white"}`}>
                    {step.label}
                  </h3>
                  <p className={`mt-1.5 font-inter text-sm leading-relaxed ${active ? "text-gray-600" : "text-white/55"}`}>
                    {step.description}
                  </p>
                  {/* Per-step progress line */}
                  <span aria-hidden className={`absolute left-0 bottom-0 h-[3px] ${active ? "bg-primary-green" : "bg-emerald-400/60"}`} style={{ width: `${started ? stepFill(i) * 100 : 0}%` }} />
                </button>
              </li>
            );
          })}
        </motion.ol>
      </div>
    </section>
  );
};

export default ProcessVideoSection;
