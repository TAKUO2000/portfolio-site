import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";

import WorksPage from "@/app/works/page";
import { SITE_DATA } from "@/app/constants/siteData";

// ヘッダーとフッターは、それぞれのテストで確かめる
vi.mock("@/app/components/Header", () => ({ default: () => null }));
vi.mock("@/app/components/Footer", () => ({ default: () => null }));

afterEach(() => {
  cleanup();
});

const WORKS = SITE_DATA.works.items;

describe("Works のページ", () => {
  it("制作物ごとに、番号の付かない名前の見出しを並べる（番号は飾りなので読み上げない）", () => {
    render(<WorksPage />);

    const headings = screen.getAllByRole("heading", { level: 2 });
    expect(headings.map((heading) => heading.textContent)).toEqual(
      WORKS.map((work) => work.name),
    );
  });

  it.each(WORKS.map((work) => [work.name, work] as const))(
    "%s の画像・期間・体制・使った技術を出す",
    (name, work) => {
      render(<WorksPage />);

      const section = screen.getByRole("region", { name });
      expect(within(section).getByRole("img").getAttribute("alt")).toBe(
        work.imageAlt,
      );
      expect(within(section).getByText(work.period)).toBeTruthy();
      expect(within(section).getByText(work.team)).toBeTruthy();

      const stack = within(section).getByRole("list", { name: "使った技術" });
      expect(
        within(stack)
          .getAllByRole("listitem")
          .map((item) => item.textContent),
      ).toEqual(work.stack);
    },
  );

  it("外のサイトへのリンクは、新しいタブで開く", () => {
    render(<WorksPage />);

    const section = screen.getByRole("region", { name: "TAKUO_Log" });
    const link = within(section).getByRole("link", { name: "GitHub" });
    expect(link.getAttribute("href")).toBe(
      "https://github.com/TAKUO2000/portfolio-site",
    );
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");
  });

  it("リンクの無い制作物には、リンクを出さない", () => {
    render(<WorksPage />);

    const section = screen.getByRole("region", { name: "hanasu" });
    expect(within(section).queryByRole("link")).toBeNull();
  });
});
