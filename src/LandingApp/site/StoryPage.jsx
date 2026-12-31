import React, { lazy } from "react";
import SEO from "../Components/SEO";
import { seoData } from "../../utils/seoData";
import LazySection from "../Components/LazySection";
import PageHero from "./PageHero";

const Aboutus = lazy(() => import("../Pages/Aboutus"));
const ProcessVideoSection = lazy(() => import("../Pages/ProcessVideoSection"));
const Certifications = lazy(() => import("../Pages/Certifications"));
const NewsSection = lazy(() => import("../Pages/NewsSection"));
const HorizontalGallery = lazy(() => import("../Pages/HorizontalGallery"));

export default function StoryPage() {
  return (
    <>
      <SEO {...seoData.story} />
      <PageHero eyebrow="Since 2007" title="Our" accent="Story" crumb="Our Story"
        subtitle="From a village dairy in Musiri to scoops across Tamil Nadu: how we make ice cream from real fruit and fresh milk." />
      <LazySection id="about-us" rootMargin="400px 0px"><Aboutus /></LazySection>
      <LazySection id="process-section"><ProcessVideoSection /></LazySection>
      <LazySection id="certifications"><Certifications /></LazySection>
      <LazySection id="news"><NewsSection /></LazySection>
      <LazySection id="gallery" minHeight="100vh"><HorizontalGallery /></LazySection>
    </>
  );
}
