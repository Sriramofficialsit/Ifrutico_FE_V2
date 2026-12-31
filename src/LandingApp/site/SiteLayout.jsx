// Shell shared by every public page: smooth scrolling, the floating nav, the closing CTA banner,
// the footer and the "Order Now" enquiry form. Pages render into <Outlet />.
import React, { Suspense, lazy, useEffect, useRef } from "react";
import { Outlet, useLocation } from "react-router-dom";
import Lenis from "lenis";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Nav from "../Components/Nav";
import LazySection from "../Components/LazySection";
import OrderEnquiryModal from "../Components/OrderEnquiryModal";

gsap.registerPlugin(ScrollTrigger);

const FooterBanner = lazy(() => import("../Pages/FooterBanner"));
const Footer = lazy(() => import("../Pages/Footer"));

export default function SiteLayout() {
  const { pathname, hash } = useLocation();
  const lenisRef = useRef(null);

  useEffect(() => {
    const lenis = new Lenis({
      duration: 1.2,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
    });
    lenisRef.current = lenis;
    lenis.on("scroll", ScrollTrigger.update);
    const raf = (time) => lenis.raf(time * 1000);
    gsap.ticker.add(raf);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(raf);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  // New page: start at the top, or at #section when the link carries one (sections may still be loading)
  useEffect(() => {
    const lenis = lenisRef.current;
    if (!hash) {
      lenis ? lenis.scrollTo(0, { immediate: true }) : window.scrollTo(0, 0);
      return;
    }
    let tries = 0;
    let timer;
    const go = () => {
      const el = document.getElementById(decodeURIComponent(hash.slice(1)));
      if (el) {
        lenis ? lenis.scrollTo(el, { offset: -90 }) : el.scrollIntoView({ behavior: "smooth" });
      } else if (++tries < 20) {
        timer = setTimeout(go, 150);
      }
    };
    timer = setTimeout(go, 50);
    return () => clearTimeout(timer);
  }, [pathname, hash]);

  // Page height changes completely between routes: recompute pinned / scrubbed GSAP sections
  useEffect(() => {
    const t = setTimeout(() => ScrollTrigger.refresh(), 500);
    return () => clearTimeout(t);
  }, [pathname]);

  return (
    <div className="bg-gray-50 overflow-x-hidden min-h-screen flex flex-col">
      <Nav />
      <main className="flex-1">
        <Suspense fallback={<div className="min-h-[70vh]" />}>
          <Outlet />
        </Suspense>
      </main>
      <LazySection minHeight="40vh"><FooterBanner /></LazySection>
      <LazySection id="contact-us" minHeight="40vh"><Footer /></LazySection>
      <OrderEnquiryModal />
    </div>
  );
}
