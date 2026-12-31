/**
 * APIが返すpublished_at(UTCのISO文字列)を「2026.09.14」表記にする。
 *
 * toLocaleDateStringはサーバーとブラウザで結果がずれてハイドレーション不一致に
 * なりうるため、日本時間へ手で寄せてから組み立てる。
 */
export function formatPublishedDate(publishedAt: string): string {
  const jst = toJst(publishedAt);
  const month = String(jst.getUTCMonth() + 1).padStart(2, "0");
  const day = String(jst.getUTCDate()).padStart(2, "0");

  return `${jst.getUTCFullYear()}.${month}.${day}`;
}

/** コメントの日時（UTCのISO文字列）を「2026.09.14 21:04」表記にする */
export function formatDateTime(isoString: string): string {
  const jst = toJst(isoString);
  const hours = String(jst.getUTCHours()).padStart(2, "0");
  const minutes = String(jst.getUTCMinutes()).padStart(2, "0");

  return `${formatPublishedDate(isoString)} ${hours}:${minutes}`;
}

/** getUTC〜 で日本時間の値が取れるように、9時間進めた Date */
function toJst(isoString: string): Date {
  return new Date(new Date(isoString).getTime() + 9 * 60 * 60 * 1000);
}
