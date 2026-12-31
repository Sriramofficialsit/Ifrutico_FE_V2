// Home: a route into each inner page, so the home page stays short but nothing is hard to find
import React from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowUpRight, BookOpen, Handshake, IceCreamCone, MapPin, Phone } from "lucide-react";

const PAGES = [
  { to: "/flavours", icon: IceCreamCone, title: "Flavours", text: "55+ natural flavours across six categories, and what's in stock today.", tone: "bg-[#FFF1E6] text-[#C2410C]", big: true },
  { to: "/our-story", icon: BookOpen, title: "Our Story", text: "How we make it, our certifications and the journey since 2007.", tone: "bg-[#EEF5E6] text-primary-green" },
  { to: "/branches", icon: MapPin, title: "Branches", text: "Find an outlet near you, with hours and directions.", tone: "bg-[#E8F3FB] text-[#0369A1]" },
  { to: "/dealership", icon: Handshake, title: "Dealership", text: "Bring Frutico to your town. Become a dealer.", tone: "bg-[#FEF9C3] text-[#A16207]" },
  { to: "/contact", icon: Phone, title: "Contact", text: "Orders, events and bulk enquiries: we're a call away.", tone: "bg-[#EDE9FE] text-[#6D28D9]" },
];

export default function HomeExplore() {
  return (
    <section className="relative py-20 sm:py-28 bg-[#FBF8F1]">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-10 sm:mb-12">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary-green">Explore Frutico</p>
            <h2 className="mt-3 font-outfit text-4xl sm:text-5xl font-extrabold tracking-tight text-gray-900 leading-[1.05]">
              Everything <span className="font-berkshire font-normal text-primary-green">natural</span>, one tap away
            </h2>
          </div>
          <p className="text-gray-600 max-w-sm">Pick where you'd like to go next.</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4 sm:gap-5">
          {PAGES.map((p, i) => (
            <motion.div key={p.to} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-60px" }} transition={{ delay: i * 0.05 }}
              className={`${i < 2 ? "lg:col-span-3" : "lg:col-span-2"} ${i === PAGES.length - 1 ? "sm:col-span-2 lg:col-span-2" : ""}`}>
              <Link to={p.to}
                className="group h-full flex flex-col rounded-3xl bg-white border border-[#EDE6D6] p-6 sm:p-7 hover:border-transparent hover:shadow-xl hover:shadow-gray-900/5 hover:-translate-y-1 transition-all duration-300">
                <div className="flex items-start justify-between">
                  <span className={`w-12 h-12 rounded-2xl flex items-center justify-center ${p.tone}`}><p.icon className="w-6 h-6" /></span>
                  <span className="w-10 h-10 rounded-full border border-gray-200 flex items-center justify-center text-gray-400 group-hover:bg-gray-900 group-hover:border-gray-900 group-hover:text-white transition-colors">
                    <ArrowUpRight className="w-5 h-5" />
                  </span>
                </div>
                <h3 className="mt-8 font-outfit text-2xl font-extrabold text-gray-900 tracking-tight">{p.title}</h3>
                <p className="mt-2 text-gray-600 text-sm leading-relaxed">{p.text}</p>
              </Link>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
