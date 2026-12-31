import { describe, expect, it } from "vitest";

import { getReturnPath, signInHref } from "@/app/lib/returnPath";

describe("サインインのあとの戻り先", () => {
  it("signInHref で渡したパスへ、クエリと # も含めて戻る", () => {
    const path = "/articles/12?a=1&b=2#comments";

    const url = new URL(signInHref(path), "https://takuosblog.com");
    expect(url.pathname).toBe("/auth/sign-in");
    expect(getReturnPath(url.search)).toBe(path);
  });

  it("指定が無ければトップへ移る", () => {
    expect(getReturnPath("")).toBe("/");
    expect(getReturnPath("?next=")).toBe("/");
  });

  it.each([
    "https://evil.example/",
    "//evil.example",
    "/\\evil.example",
    "\\\\evil.example",
    "/\t/evil.example",
    "/.//evil.example",
    "/a/..//evil.example",
    "javascript:alert(1)",
    "articles/12",
  ])("ほかのサイトへ飛ばせる値（%j）は、トップにする", (next) => {
    expect(getReturnPath(`?${new URLSearchParams({ next })}`)).toBe("/");
  });
});
