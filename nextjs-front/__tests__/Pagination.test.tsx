import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import Pagination, { getPageItems } from "@/app/components/ui/Pagination";

afterEach(() => {
  cleanup();
});

describe("getPageItems", () => {
  it("先頭にいるときは先頭3ページと最終ページを出す", () => {
    expect(getPageItems(1, 12)).toEqual([1, 2, 3, "ellipsis", 12]);
  });

  it("途中にいるときは前後1ページを出し、両側を詰める", () => {
    expect(getPageItems(6, 12)).toEqual([
      1,
      "ellipsis",
      5,
      6,
      7,
      "ellipsis",
      12,
    ]);
  });

  it("末尾にいるときは先頭ページと末尾3ページを出す", () => {
    expect(getPageItems(12, 12)).toEqual([1, "ellipsis", 10, 11, 12]);
  });

  it("1ページ分しか隠さない「…」は番号にする", () => {
    expect(getPageItems(3, 12)).toEqual([1, 2, 3, 4, "ellipsis", 12]);
  });

  it("ページが少ないときは全ページを出す", () => {
    expect(getPageItems(1, 1)).toEqual([1]);
    expect(getPageItems(1, 2)).toEqual([1, 2]);
    expect(getPageItems(2, 5)).toEqual([1, 2, 3, 4, 5]);
  });
});

describe("Pagination（hrefFor を渡したとき）", () => {
  const hrefFor = (page: number) => `/articles?page=${page}`;

  it("ページ番号と前へ・次へを、リンクとして出す", () => {
    render(<Pagination currentPage={2} lastPage={3} hrefFor={hrefFor} />);

    const nav = screen.getByRole("navigation", { name: "ページ送り" });
    const links = [...nav.querySelectorAll("a")].map((link) => [
      link.getAttribute("aria-label") ?? link.textContent,
      link.getAttribute("href"),
    ]);

    // JS で読み込むボタンにすると、クローラーが2ページ目以降をたどれない
    expect(links).toEqual([
      ["前のページ", "/articles?page=1"],
      ["1", "/articles?page=1"],
      ["2", "/articles?page=2"],
      ["3", "/articles?page=3"],
      ["次のページ", "/articles?page=3"],
    ]);
    expect(nav.querySelector("button")).toBeNull();
  });

  it("今のページにだけ aria-current を付ける", () => {
    render(<Pagination currentPage={2} lastPage={3} hrefFor={hrefFor} />);

    const current = document.querySelectorAll('[aria-current="page"]');
    expect(current).toHaveLength(1);
    expect(current[0].textContent).toBe("2");
  });

  it("最初のページでは「前のページ」を、最後のページでは「次のページ」をリンクにしない", () => {
    const { unmount } = render(
      <Pagination currentPage={1} lastPage={3} hrefFor={hrefFor} />,
    );
    expect(screen.queryByRole("link", { name: "前のページ" })).toBeNull();
    expect(screen.getByRole("link", { name: "次のページ" })).toBeTruthy();
    unmount();

    render(<Pagination currentPage={3} lastPage={3} hrefFor={hrefFor} />);
    expect(screen.getByRole("link", { name: "前のページ" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "次のページ" })).toBeNull();
  });
});

describe("Pagination（onChange を渡したとき）", () => {
  it("ボタンとして出し、押したページを渡す", () => {
    const onChange = vi.fn();
    render(<Pagination currentPage={2} lastPage={3} onChange={onChange} />);

    fireEvent.click(screen.getByRole("button", { name: "3" }));
    fireEvent.click(screen.getByRole("button", { name: "前のページ" }));

    expect(onChange.mock.calls).toEqual([[3], [1]]);
    expect(document.querySelector("a")).toBeNull();
  });

  it("端では、前へ・次へを押せなくする", () => {
    render(<Pagination currentPage={1} lastPage={1} onChange={vi.fn()} />);

    expect(
      screen.getByRole<HTMLButtonElement>("button", { name: "前のページ" })
        .disabled,
    ).toBe(true);
    expect(
      screen.getByRole<HTMLButtonElement>("button", { name: "次のページ" })
        .disabled,
    ).toBe(true);
  });
});
