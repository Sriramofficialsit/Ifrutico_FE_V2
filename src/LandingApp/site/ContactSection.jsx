// Contact page body: ways to reach us, the main unit on a map, and quick next steps
import React from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowUpRight, Handshake, Mail, MapPin, Navigation, Phone, ShoppingBag } from "lucide-react";

const PHONES = ["+91 88703 70349", "+91 88703 70354", "+91 85080 54616"];
const EMAIL = "enquiries@ifrutico.com";
const ADDRESS = ["1/173 Vadugar Street, Karikali", "Musiri, Tamil Nadu 621210"];
const MAP_QUERY = "Vadugar Street, Karikali, Musiri, Tamil Nadu 621210";
const INSTAGRAM = "https://www.instagram.com/ifrutico";

const Instagram = (props) => (
  <svg {...props} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
    <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
  </svg>
);

const openEnquiry = () => window.dispatchEvent(new CustomEvent("open-order-modal", { detail: { productName: "General Enquiry" } }));

function Card({ icon: Icon, title, children, delay = 0 }) {
  return (
    <motion.div initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay }}
      className="rounded-3xl bg-white border border-[#EDE6D6] p-6">
      <span className="w-11 h-11 rounded-2xl bg-[#EEF5E6] text-primary-green flex items-center justify-center"><Icon className="w-5 h-5" /></span>
      <h3 className="mt-5 font-outfit text-lg font-extrabold text-gray-900">{title}</h3>
      <div className="mt-2 text-gray-600 text-sm leading-relaxed">{children}</div>
    </motion.div>
  );
}

export default function ContactSection() {
  return (
    <section className="relative py-16 sm:py-24 bg-[#FBF8F1]">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12 grid lg:grid-cols-[1fr_1.15fr] gap-6 lg:gap-8 items-stretch">
        <div className="grid sm:grid-cols-2 gap-4 sm:gap-5 content-start">
          <Card icon={Phone} title="Call us">
            <ul className="space-y-1">
              {PHONES.map((p) => (
                <li key={p}><a href={`tel:${p.replace(/\s/g, "")}`} className="font-semibold text-gray-900 hover:text-primary-green">{p}</a></li>
              ))}
            </ul>
          </Card>
          <Card icon={Mail} title="Email" delay={0.05}>
            <a href={`mailto:${EMAIL}`} className="font-semibold text-gray-900 hover:text-primary-green break-all">{EMAIL}</a>
            <p className="mt-1">We reply within one working day.</p>
          </Card>
          <Card icon={MapPin} title="Main unit" delay={0.1}>
            <p>{ADDRESS[0]}<br />{ADDRESS[1]}</p>
            <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(MAP_QUERY)}`} target="_blank" rel="noopener noreferrer"
              className="mt-3 inline-flex items-center gap-1.5 font-semibold text-primary-green hover:underline">
              <Navigation className="w-4 h-4" /> Get directions
            </a>
          </Card>
          <Card icon={Instagram} title="Instagram" delay={0.15}>
            <a href={INSTAGRAM} target="_blank" rel="noopener noreferrer" className="font-semibold text-gray-900 hover:text-primary-green">@ifrutico</a>
            <p className="mt-1">New flavours, events and offers.</p>
          </Card>

          <motion.div initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: 0.2 }}
            className="sm:col-span-2 rounded-3xl bg-primary-green text-white p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-5 overflow-hidden relative">
            <div className="absolute -right-12 -bottom-16 w-48 h-48 rounded-full bg-secondary-green/30" aria-hidden="true" />
            <div className="relative">
              <h3 className="font-outfit text-xl sm:text-2xl font-extrabold">Ordering for an event?</h3>
              <p className="text-white/80 text-sm mt-1">Weddings, parties and bulk orders: tell us what you need.</p>
            </div>
            <div className="relative flex flex-wrap gap-2">
              <button type="button" onClick={openEnquiry}
                className="inline-flex items-center gap-2 h-11 px-5 rounded-full bg-white text-primary-green text-sm font-bold hover:bg-[#FBF8F1] transition">
                <ShoppingBag className="w-4 h-4" /> Send enquiry
              </button>
              <Link to="/dealership"
                className="inline-flex items-center gap-2 h-11 px-5 rounded-full border border-white/40 text-sm font-semibold hover:bg-white/10 transition">
                <Handshake className="w-4 h-4" /> Dealership
              </Link>
            </div>
          </motion.div>
        </div>

        <motion.div initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
          className="relative rounded-3xl overflow-hidden border border-[#EDE6D6] bg-white min-h-[380px] lg:min-h-0">
          <iframe
            title="Frutico main unit on the map"
            src={`https://www.google.com/maps?q=${encodeURIComponent(MAP_QUERY)}&output=embed`}
            className="absolute inset-0 w-full h-full border-0"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
          <Link to="/branches"
            className="absolute left-4 bottom-4 inline-flex items-center gap-2 h-11 px-5 rounded-full bg-white shadow-lg text-sm font-semibold text-gray-900 hover:bg-gray-900 hover:text-white transition">
            See all branches <ArrowUpRight className="w-4 h-4" />
          </Link>
        </motion.div>
      </div>
    </section>
  );
}
