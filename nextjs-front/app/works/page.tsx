import type { Metadata } from "next";

import Footer from "@/app/components/Footer";
import Header from "@/app/components/Header";
import { SITE_DATA } from "@/app/constants/siteData";
import WorkSection from "./WorkSection";

export const metadata: Metadata = {
  title: "Works",
  description: SITE_DATA.works.description,
  alternates: { canonical: "/works" },
};

export default function WorksPage() {
  const { lead, items } = SITE_DATA.works;

  return (
    <>
      <Header />
      <main className="mx-auto w-full max-w-5xl px-5 pt-8 pb-18 md:px-4 md:pb-26">
        <div className="mb-10 flex flex-col gap-3">
          <h1 className="font-pixel text-3xl leading-tight font-bold">Works</h1>
          <p className="text-sm text-gray-700 md:text-base">{lead}</p>
        </div>

        <div className="flex flex-col gap-16 md:gap-20">
          {items.map((work, index) => (
            <WorkSection
              key={work.name}
              work={work}
              index={index + 1}
              priority={index === 0}
            />
          ))}
        </div>
      </main>
      <Footer />
    </>
  );
}
