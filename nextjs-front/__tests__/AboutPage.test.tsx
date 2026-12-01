import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";

import AboutPage from "@/app/about/page";
import { SITE_DATA } from "@/app/constants/siteData";

// ヘッダーとフッターは、それぞれのテストで確かめる
vi.mock("@/app/components/Header", () => ({ default: () => null }));
vi.mock("@/app/components/Footer", () => ({ default: () => null }));
// vitestではSVGRが効かずSVGがURL文字列になるため、空のコンポーネントに置き換える
vi.mock("@/public/Code.svg", () => ({ default: () => null }));
vi.mock("@/public/Controller.svg", () => ({ default: () => null }));
vi.mock("@/public/Necktie.svg", () => ({ default: () => null }));
vi.mock("@/public/ThreeDots.svg", () => ({ default: () => null }));

beforeEach(() => {
  vi.stubEnv("SITE_URL", "https://takuosblog.com");
});

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

describe("About のページ", () => {
  it("「このサイトについて」と「TAKUO2000について」の2つのセクションに分ける", () => {
    render(<AboutPage />);

    expect(
      screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent),
    ).toEqual(["About This Site", "About TAKUO2000"]);
    expect(
      screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent),
    ).toEqual([
      "サイトの情報",
      "記事のカテゴリ",
      "プロフィール",
      "資格",
      "経歴",
    ]);
  });

  it("目次のリンクは、どれもページの中の見出しへ飛ぶ", () => {
    const { container } = render(<AboutPage />);

    // 幅によって出す目次が違う（xl以上は右、xl未満は本文の上）ので、両方を確かめる
    const navs = screen.getAllByRole("navigation", {
      name: "このページの目次",
      hidden: true,
    });
    expect(navs).toHaveLength(2);
    for (const nav of navs) {
      const links = within(nav).getAllByRole("link", { hidden: true });
      expect(links).toHaveLength(7);
      for (const link of links) {
        const id = link.getAttribute("href")!.slice(1);
        expect(container.querySelector(`#${id}`)).not.toBeNull();
      }
    }
  });

  it("記事のカテゴリを3つ、説明と一緒に出す", () => {
    render(<AboutPage />);

    expect(
      screen.getAllByRole("heading", { level: 4 }).map((h) => h.textContent),
    ).toEqual(["技術", "趣味", "ビジネス"]);
    for (const category of SITE_DATA.about.categories) {
      expect(screen.getByText(category.description)).toBeTruthy();
    }
  });

  it("資格を取得した順に並べ、取得予定のものには「取得予定」を添える", () => {
    render(<AboutPage />);

    const section = screen.getByRole("heading", {
      name: "資格",
    }).parentElement!;
    const items = within(section).getAllByRole("listitem");
    expect(items.map((item) => item.querySelector("p")?.textContent)).toEqual([
      "第一種電気工事士",
      "基本情報技術者試験",
      "AWS 認定 ソリューションアーキテクト – アソシエイト（SAA）",
    ]);
    expect(within(items[2]).getByText("取得予定")).toBeTruthy();
    expect(within(items[1]).queryByText("取得予定")).toBeNull();
  });

  it("経歴を古い順に並べ、今も続いているものにだけ「Now」を付ける", () => {
    render(<AboutPage />);

    const timeline = screen.getByRole("list", { name: "経歴（古い順）" });
    const items = within(timeline).getAllByRole("listitem");
    expect(items).toHaveLength(SITE_DATA.about.career.length);
    expect(within(items[items.length - 1]).getByText("Now")).toBeTruthy();
    expect(within(items[0]).queryByText("Now")).toBeNull();
  });

  it("アカウントのリンクは、新しいタブで開く", () => {
    render(<AboutPage />);

    // 「サイトの作り」にもリポジトリへの GitHub のリンクがあるので、プロフィールの中だけを見る
    const profile = screen.getByRole("heading", {
      name: "プロフィール",
    }).parentElement!;
    for (const { service, href } of SITE_DATA.footer.accounts) {
      const link = within(profile).getByRole("link", { name: service });
      expect(link.getAttribute("href")).toBe(href);
      expect(link.getAttribute("target")).toBe("_blank");
    }
  });

  it("構造化データで、自己紹介のページ（ProfilePage）とその人物を伝える", () => {
    const { container } = render(<AboutPage />);

    const script = container.querySelector(
      'script[type="application/ld+json"]',
    );
    expect(JSON.parse(script!.innerHTML)).toEqual({
      "@context": "https://schema.org",
      "@type": "ProfilePage",
      url: "https://takuosblog.com/about",
      mainEntity: {
        "@type": "Person",
        name: "TAKUO2000",
        url: "https://takuosblog.com/about",
        image: "https://takuosblog.com/IconAboutMePixel.png",
        jobTitle: "Webアプリ バックエンドエンジニア",
        sameAs: [
          "https://x.com/TAKUO2000",
          "https://qiita.com/TAKUO2000",
          "https://github.com/TAKUO2000",
        ],
      },
    });
  });
});
