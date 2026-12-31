import React, { lazy } from "react";
import SEO from "../Components/SEO";
import { seoData } from "../../utils/seoData";
import LazySection from "../Components/LazySection";
import PageHero from "./PageHero";

const Categories = lazy(() => import("../Pages/Categories"));
const AvailableFlavors = lazy(() => import("../Pages/AvailableFlavors"));

export default function FlavoursPage() {
  return (
    <>
      <SEO {...seoData.flavours} />
      <PageHero eyebrow="The menu" title="Our" accent="Flavours" crumb="Flavours"
        subtitle="Real fruit, garden vegetables, flowers, nuts, spices and herbs, churned into ice cream with no preservatives." />
      <LazySection id="categories" rootMargin="400px 0px" minHeight="100vh"><Categories /></LazySection>
      <LazySection id="available" minHeight="60vh"><AvailableFlavors /></LazySection>
    </>
  );
}
