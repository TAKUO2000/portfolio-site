const PARAM = "next";

/** サインインのあとに path（サイトの中のパス）へ戻る、サインインのページの URL */
export function signInHref(path: string): string {
  return `/auth/sign-in?${new URLSearchParams({ [PARAM]: path })}`;
}

/**
 * サインインのあとに移る先を、URL のクエリ（location.search）から決める。指定が無ければトップ。
 *
 * クエリはだれでも書き換えられるので、ほかのサイトへ飛ばすのに使われないよう、サイトの中のパスだけを通す。
 * 「//evil.example」「/\evil.example」はほかのサイトの URL として読まれるため、文字列の先頭だけでは判定しない
 */
export function getReturnPath(search: string): string {
  const next = new URLSearchParams(search).get(PARAM);
  if (!next?.startsWith("/")) return "/";

  const base = "http://site.invalid";
  try {
    const url = new URL(next, base);
    // 「/.//evil.example」は、同じサイトのまま「//evil.example」というパスに直される
    if (url.origin !== base || url.pathname.startsWith("//")) return "/";
    return url.pathname + url.search + url.hash;
  } catch {
    return "/";
  }
}
