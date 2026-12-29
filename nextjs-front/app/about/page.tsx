import type { Metadata } from "next";

import Footer from "@/app/components/Footer";
import Header from "@/app/components/Header";
import JsonLd from "@/app/components/JsonLd";
import NumberedHeading from "@/app/components/ui/NumberedHeading";
import OutlineLink from "@/app/components/ui/OutlineLink";
import {
  PageTocBox,
  PageTocRail,
  type TocGroup,
} from "@/app/components/ui/PageToc";
import TagBox from "@/app/components/ui/TagBox";
import { SITE_DATA } from "@/app/constants/siteData";
import { getSiteUrl } from "@/app/lib/site";
import {
  CareerTimeline,
  CategoryList,
  CertificationList,
  InfoList,
  InfoWindow,
  Intro,
  SubHeading,
} from "./AboutParts";

export const metadata: Metadata = {
  title: "About",
  description: SITE_DATA.about.description,
  alternates: { canonical: "/about" },
};

/** 目次。id は下のセクション・小見出しの id と合わせる */
const TOC_GROUPS: TocGroup[] = [
  {
    id: "site",
    label: "このサイトについて",
    items: [
      { id: "site-info", label: "サイトの情報" },
      { id: "categories", label: "記事のカテゴリ" },
    ],
  },
  {
    id: "me",
    label: "TAKUO2000について",
    items: [
      { id: "profile", label: "プロフィール" },
      { id: "certifications", label: "資格" },
      { id: "career", label: "経歴" },
    ],
  },
];

export default function AboutPage() {
  const { site, categoriesLead, categories, me, certifications, career } =
    SITE_DATA.about;
  const { name, accounts } = SITE_DATA.footer;
  const siteUrl = getSiteUrl();

  return (
    <>
      {/*
        自己紹介のページであることと、その人物を検索エンジンに伝える。
        image は付けない（ページの画像は犬のチロで、本人の画像として伝わると実態と合わない）
      */}
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "ProfilePage",
          url: `${siteUrl}/about`,
          mainEntity: {
            "@type": "Person",
            name,
            url: `${siteUrl}/about`,
            jobTitle: me.job,
            sameAs: accounts.map((account) => account.href),
          },
        }}
      />
      <Header />
      <main className="relative w-full">
        {/* xl以上は、本文の右の空きに目次を置き、スクロールしても画面に残す */}
        <div className="pointer-events-none absolute inset-y-0 right-6 hidden w-43 xl:block">
          <div className="pointer-events-auto sticky top-24 mt-35">
            <PageTocRail groups={TOC_GROUPS} />
          </div>
        </div>

        <div className="mx-auto max-w-220 px-5 pt-8 pb-18 md:px-6 md:pb-26">
          <div className="mb-7 flex flex-col gap-3 md:mb-14">
            <h1 className="font-pixel text-3xl leading-tight font-bold">
              About
            </h1>
            <p className="text-sm text-gray-700 md:text-base">
              {SITE_DATA.about.lead}
            </p>
          </div>

          {/* xl未満は、本文の上に開け閉めできる目次を置く */}
          <div className="mb-14 xl:hidden">
            <PageTocBox groups={TOC_GROUPS} />
          </div>

          <div className="flex flex-col gap-20 md:gap-28">
            <section
              id="site"
              aria-labelledby="site-heading"
              className="flex scroll-mt-8 flex-col gap-6 md:gap-8"
            >
              <NumberedHeading
                number="01"
                id="site-heading"
                subtitle="このサイトについて"
              >
                About This Site
              </NumberedHeading>
              <Intro
                icon="/IconAboutSitePixel.png"
                iconAlt="サイトのアイコン（ドット絵）"
                priority
              >
                <p>{site.lead}</p>
              </Intro>

              <div className="mt-4 flex flex-col gap-5">
                <SubHeading id="site-info">サイトの情報</SubHeading>
                <InfoWindow>
                  <InfoList
                    rows={[
                      { label: "このサイトの名前", content: site.name },
                      {
                        label: "サイトの作り",
                        content: (
                          <>
                            {site.build}
                            <div className="mt-3 flex flex-wrap gap-3 px-0.5 py-0.5">
                              <OutlineLink href="/works">
                                Worksで見る
                              </OutlineLink>
                              <OutlineLink href={site.repositoryUrl}>
                                GitHub
                              </OutlineLink>
                            </div>
                          </>
                        ),
                      },
                    ]}
                  />
                </InfoWindow>
              </div>

              <div className="mt-4 flex flex-col gap-5">
                <SubHeading id="categories">記事のカテゴリ</SubHeading>
                <InfoWindow className="px-4 pt-4 pb-0.5 md:px-6 md:pt-5">
                  <p className="text-sm leading-[1.75] text-gray-700 md:text-base">
                    {categoriesLead}
                  </p>
                  <CategoryList categories={categories} />
                </InfoWindow>
              </div>
            </section>

            <section
              id="me"
              aria-labelledby="me-heading"
              className="flex scroll-mt-8 flex-col gap-6 md:gap-8"
            >
              <NumberedHeading
                number="02"
                id="me-heading"
                subtitle="TAKUO2000について"
              >
                About TAKUO2000
              </NumberedHeading>
              <Intro
                icon="/IconAboutMePixel.png"
                iconAlt="犬のチロ（ドット絵）"
              >
                {me.intro.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
              </Intro>

              <div className="mt-4 flex flex-col gap-5">
                <SubHeading id="profile">プロフィール</SubHeading>
                <InfoWindow>
                  <InfoList
                    rows={[
                      { label: "名前", content: name },
                      { label: "仕事", content: me.job },
                      {
                        label: "よく使う技術",
                        content: (
                          // TagBox は右に余白を持つので、横の gap は付けない
                          <div className="flex flex-wrap gap-y-2 px-0.5 py-0.5">
                            {me.stack.map((tech) => (
                              <TagBox key={tech} tag={tech} />
                            ))}
                          </div>
                        ),
                      },
                      {
                        label: "アカウント",
                        content: (
                          <div className="flex flex-wrap gap-3 px-0.5 py-0.5">
                            {accounts.map((account) => (
                              <OutlineLink
                                key={account.service}
                                href={account.href}
                              >
                                {account.service}
                              </OutlineLink>
                            ))}
                          </div>
                        ),
                      },
                    ]}
                  />
                </InfoWindow>
              </div>

              <div className="mt-4 flex flex-col gap-6">
                <SubHeading id="certifications">資格</SubHeading>
                <CertificationList certifications={certifications} />
              </div>

              <div className="mt-4 flex flex-col gap-5">
                <SubHeading id="career">経歴</SubHeading>
                <InfoWindow className="py-6 pr-4 pl-1 md:py-8 md:pr-8 md:pl-4">
                  <CareerTimeline career={career} />
                </InfoWindow>
              </div>
            </section>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
