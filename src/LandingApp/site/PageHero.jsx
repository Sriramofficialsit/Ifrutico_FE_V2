// Compact header band for inner pages (sits under the floating nav)
import React from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ChevronRight } from "lucide-react";

export default function PageHero({ eyebrow, title, accent, subtitle, crumb, children }) {
  return (
    <section className="relative overflow-hidden bg-[#123524] text-white pt-36 sm:pt-44 pb-16 sm:pb-20">
      <div className="absolute -top-24 -right-24 w-[28rem] h-[28rem] rounded-full bg-primary-green/40 blur-3xl" aria-hidden="true" />
      <div className="absolute -bottom-32 -left-20 w-[22rem] h-[22rem] rounded-full bg-secondary-green/20 blur-3xl" aria-hidden="true" />
      <div
        className="absolute inset-0 opacity-[0.07]"
        style={{ backgroundImage: "radial-gradient(circle at 1px 1px, #fff 1px, transparent 0)", backgroundSize: "26px 26px" }}
        aria-hidden="true"
      />
      <div className="relative max-w-7xl mx-auto px-5 sm:px-8 lg:px-12">
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm text-white/60">
          <Link to="/" className="hover:text-white transition-colors">Home</Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <span className="text-white/90">{crumb || title}</span>
        </nav>
        <div className="mt-6 flex flex-col lg:flex-row lg:items-end lg:justify-between gap-8">
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="max-w-3xl">
            {eyebrow && <p className="text-xs font-bold uppercase tracking-[0.22em] text-secondary-green">{eyebrow}</p>}
            <h1 className="mt-3 font-outfit text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.05]">
              {title}{accent && <> <span className="font-berkshire font-normal text-secondary-green">{accent}</span></>}
            </h1>
            {subtitle && <p className="mt-4 text-base sm:text-lg text-white/75 leading-relaxed max-w-2xl">{subtitle}</p>}
          </motion.div>
          {children && (
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.1 }} className="shrink-0">
              {children}
            </motion.div>
          )}
        </div>
      </div>
    </section>
  );
}
