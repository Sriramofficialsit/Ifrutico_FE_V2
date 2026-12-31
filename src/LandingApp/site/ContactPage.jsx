import React from "react";
import SEO from "../Components/SEO";
import { seoData } from "../../utils/seoData";
import PageHero from "./PageHero";
import ContactSection from "./ContactSection";

export default function ContactPage() {
  return (
    <>
      <SEO {...seoData.contact} />
      <PageHero eyebrow="We're here to help" title="Get in" accent="Touch" crumb="Contact"
        subtitle="Orders, bulk and event enquiries, dealership questions or feedback: call, email or drop by." />
      <ContactSection />
    </>
  );
}
