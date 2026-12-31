import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";

import PrivacyPage, { metadata as privacyMetadata } from "@/app/privacy/page";
import TermsPage, { metadata as termsMetadata } from "@/app/terms/page";
import { SITE_DATA } from "@/app/constants/siteData";

// ヘッダーとフッターは、それぞれのテストで確かめる
vi.mock("@/app/components/Header", () => ({ default: () => null }));
vi.mock("@/app/components/Footer", () => ({ default: () => null }));
// next/font はビルドのときに変換されるので、vitest では動かない
vi.mock("next/font/google", () => ({
  Noto_Sans_JP: () => ({ className: "noto" }),
}));

const policies = SITE_DATA.policies;
const originalEnactedOn = policies.enactedOn;

afterEach(() => {
  cleanup();
  policies.enactedOn = originalEnactedOn;
});

describe.each([
  {
    name: "プライバシーポリシー",
    Page: PrivacyPage,
    metadata: privacyMetadata,
    path: "/privacy",
    other: { name: "利用規約を見る", href: "/terms" },
    sections: [
      "受け取る情報",
      "使いみち",
      "Cookieと解析",
      "外部のサービス",
      "保管する期間",
      "確認・訂正・削除",
      "内容の変更",
      "問い合わせ先",
    ],
  },
  {
    name: "利用規約",
    Page: TermsPage,
    metadata: termsMetadata,
    path: "/terms",
    other: { name: "プライバシーポリシーを見る", href: "/privacy" },
    sections: [
      "この規約について",
      "アカウント",
      "禁止すること",
      "書き込みの扱い",
      "記事の著作権",
      "退会",
      "免責",
      "規約の変更",
      "準拠法",
    ],
  },
])("$name のページ", ({ name, Page, metadata, path, other, sections }) => {
  it("見出しとセクションを順番どおりに出す", () => {
    render(<Page />);

    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(name);
    expect(
      screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent),
    ).toEqual(sections);
  });

  it("目次のリンクは、どれもページの中のセクションへ飛ぶ", () => {
    const { container } = render(<Page />);

    // 幅によって出す目次が違う（xl以上は右、xl未満は本文の上）ので、両方を確かめる
    const navs = screen.getAllByRole("navigation", {
      name: "このページの目次",
      hidden: true,
    });
    expect(navs).toHaveLength(2);
    for (const nav of navs) {
      const links = within(nav).getAllByRole("link", { hidden: true });
      expect(links).toHaveLength(sections.length);
      for (const link of links) {
        const id = link.getAttribute("href")!.slice(1);
        expect(container.querySelector(`section#${id}`)).not.toBeNull();
      }
    }
  });

  it("もう一方のページと、連絡先のメールへたどれる", () => {
    render(<Page />);

    expect(
      screen.getByRole("link", { name: other.name }).getAttribute("href"),
    ).toBe(other.href);
    for (const link of screen.getAllByRole("link", {
      name: SITE_DATA.footer.email,
    })) {
      expect(link.getAttribute("href")).toBe("mailto:contact@takuosblog.com");
    }
  });

  it("制定日は、決まっているときだけ出す", () => {
    policies.enactedOn = null;
    render(<Page />);
    expect(screen.queryByText(/制定日/)).toBeNull();
    cleanup();

    policies.enactedOn = "2027年1月10日";
    render(<Page />);
    expect(screen.getByText("制定日：2027年1月10日")).toBeTruthy();
  });

  it("title と canonical をページごとに付ける", () => {
    expect(metadata.title).toBe(name);
    expect(metadata.alternates?.canonical).toBe(path);
  });
});
