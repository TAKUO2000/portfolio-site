import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

import OutlineLink from "@/app/components/ui/OutlineLink";

afterEach(() => {
  cleanup();
});

describe("OutlineLink", () => {
  it.each(["https://github.com/TAKUO2000", "http://example.com"])(
    "外のサイト（%s）は、新しいタブで開き、「↗」を添える",
    (href) => {
      render(<OutlineLink href={href}>GitHub</OutlineLink>);
      const link = screen.getByRole("link");

      expect(link.getAttribute("href")).toBe(href);
      expect(link.getAttribute("target")).toBe("_blank");
      expect(link.getAttribute("rel")).toBe("noopener noreferrer");
      expect(link.textContent).toBe("GitHub ↗");
    },
  );

  it("サイトの中は、同じタブで開き、「▶」を添える", () => {
    render(<OutlineLink href="/works">Worksで見る</OutlineLink>);
    const link = screen.getByRole("link");

    expect(link.getAttribute("href")).toBe("/works");
    expect(link.getAttribute("target")).toBeNull();
    expect(link.textContent).toBe("Worksで見る ▶");
  });

  // 矢印は飾りなので読み上げない
  it("矢印は、読み上げない", () => {
    render(<OutlineLink href="/works">Worksで見る</OutlineLink>);

    expect(
      screen.getByRole("link").querySelector('[aria-hidden="true"]')
        ?.textContent,
    ).toBe(" ▶");
  });
});
