import React, { lazy } from "react";
import SEO from "../Components/SEO";
import { seoData } from "../../utils/seoData";
import LazySection from "../Components/LazySection";
import Landing from "../Pages/Landing";
import HomeExplore from "./HomeExplore";

const IntroVideoHero = lazy(() => import("../Pages/IntroVideoHero"));
const Favorites = lazy(() => import("../Pages/Favorites"));
const Promote = lazy(() => import("../Pages/Promote"));
const Testimonial = lazy(() => import("../Pages/Testimonial"));

// Home: the brand story at a glance, then a route into every other page
export default function HomePage() {
  return (
    <>
      <SEO {...seoData.home} />
      <Landing />
      <LazySection id="favorites" rootMargin="200px 0px"><Favorites /></LazySection>
      <LazySection minHeight="60vh"><IntroVideoHero /></LazySection>
      <LazySection id="promote"><Promote /></LazySection>
      <HomeExplore />
      <LazySection id="testimonial"><Testimonial /></LazySection>
    </>
  );
}
