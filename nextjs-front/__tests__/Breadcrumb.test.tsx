import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";

import Breadcrumb from "@/app/components/ui/Breadcrumb";

const ITEMS = [
  { name: "トップ", href: "/" },
  { name: "記事一覧", href: "/articles" },
  { name: "記事のタイトル", href: "/articles/12" },
];

beforeEach(() => {
  vi.stubEnv("SITE_URL", "https://takuosblog.com");
});

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

describe("Breadcrumb", () => {
  it("今のページより前の項目はリンクにし、今のページはリンクにしない", () => {
    render(<Breadcrumb items={ITEMS} />);
    const nav = screen.getByRole("navigation", { name: "パンくずリスト" });
    const links = within(nav).getAllByRole("link");

    expect(
      links.map((link) => [link.textContent, link.getAttribute("href")]),
    ).toEqual([
      ["トップ", "/"],
      ["記事一覧", "/articles"],
    ]);

    const current = within(nav).getByText("記事のタイトル");
    expect(current.closest("a")).toBeNull();
    expect(current.getAttribute("aria-current")).toBe("page");
  });

  it("項目を順序つきのリストで並べる", () => {
    render(<Breadcrumb items={ITEMS} />);

    expect(screen.getAllByRole("listitem")).toHaveLength(3);
  });

  it("同じ項目から、絶対URLの BreadcrumbList の構造化データを出す", () => {
    const { container } = render(<Breadcrumb items={ITEMS} />);
    const script = container.querySelector(
      'script[type="application/ld+json"]',
    );
    const data = JSON.parse(script!.innerHTML);

    expect(data).toEqual({
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: "トップ",
          item: "https://takuosblog.com",
        },
        {
          "@type": "ListItem",
          position: 2,
          name: "記事一覧",
          item: "https://takuosblog.com/articles",
        },
        {
          "@type": "ListItem",
          position: 3,
          name: "記事のタイトル",
          item: "https://takuosblog.com/articles/12",
        },
      ],
    });
  });
});
