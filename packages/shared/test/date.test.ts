import { describe, expect, it } from "vitest";
import { formatDateTime } from "../src/date";

describe("formatDateTime", () => {
  it("shows the time in India", () => {
    expect(formatDateTime(new Date("2026-01-02T03:04:05Z"))).toBe(
      "2 Jan 2026, 8:34 AM",
    );
  });

  it("copes with a missing or impossible date", () => {
    expect(formatDateTime(null)).toBe("Unknown date");
    expect(formatDateTime(new Date(NaN))).toBe("Unknown date");
  });
});
