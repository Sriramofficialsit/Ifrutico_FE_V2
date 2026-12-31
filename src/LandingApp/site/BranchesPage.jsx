import React, { lazy, Suspense } from "react";
import SEO from "../Components/SEO";
import { seoData } from "../../utils/seoData";
import PageHero from "./PageHero";

const BranchesSection = lazy(() => import("../Pages/BranchesSection"));

export default function BranchesPage() {
  return (
    <>
      <SEO {...seoData.branches} />
      <PageHero eyebrow="Visit us" title="Our" accent="Branches" crumb="Branches"
        subtitle="Drop in for a scoop. Opening hours, directions and phone numbers for every Frutico outlet." />
      <Suspense fallback={<div className="min-h-[60vh]" />}><div id="branches"><BranchesSection /></div></Suspense>
    </>
  );
}
