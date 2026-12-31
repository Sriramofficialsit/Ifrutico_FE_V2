import React, { lazy, Suspense } from "react";
import SEO from "../Components/SEO";
import { seoData } from "../../utils/seoData";
import PageHero from "./PageHero";

const Mailus = lazy(() => import("../Pages/Mailus"));

export default function DealershipPage() {
  return (
    <>
      <SEO {...seoData.dealership} />
      <PageHero eyebrow="Grow with us" title="Become a" accent="Dealer" crumb="Dealership"
        subtitle="Bring natural ice cream to your town. Tell us about yourself and our team will get in touch." />
      <Suspense fallback={<div className="min-h-[60vh]" />}><Mailus /></Suspense>
    </>
  );
}
