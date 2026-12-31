import { describe, expect, it } from "vitest";

import { formatDateTime, formatPublishedDate } from "@/app/lib/formatDate";

describe("日本時間での日付の表記", () => {
  it.each([
    ["日本では次の日になる", "2026-09-14T15:30:00Z", "2026.09.15", "00:30"],
    ["日付が変わる直前", "2026-12-31T14:59:00Z", "2026.12.31", "23:59"],
    ["年をまたぐ", "2026-12-31T15:00:00Z", "2027.01.01", "00:00"],
  ])("%s", (_name, isoString, date, time) => {
    expect(formatPublishedDate(isoString)).toBe(date);
    expect(formatDateTime(isoString)).toBe(`${date} ${time}`);
  });
});
