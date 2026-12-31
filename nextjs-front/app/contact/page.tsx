import type { Metadata } from "next";

import Footer from "@/app/components/Footer";
import Header from "@/app/components/Header";
import { SITE_DATA } from "@/app/constants/siteData";
import ContactForm from "./ContactForm";

export const metadata: Metadata = {
  title: "Contact",
  description: SITE_DATA.contact.description,
  alternates: { canonical: "/contact" },
};

export default function ContactPage() {
  return (
    <>
      <Header />
      <main className="w-full px-5 pt-8 pb-18 md:px-6 md:pb-26">
        <div className="mx-auto max-w-2xl">
          <h1 className="font-pixel text-3xl leading-tight font-bold">
            Contact
          </h1>
          <p className="mt-3 mb-7 whitespace-pre-line text-sm leading-[1.8] text-gray-700 md:mb-9 md:text-base">
            {SITE_DATA.contact.lead}
          </p>
          <ContactForm />
        </div>
      </main>
      <Footer />
    </>
  );
}
