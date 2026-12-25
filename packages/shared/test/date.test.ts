import { describe, expect, it } from "vitest";
import { formatDate, formatDateTime } from "../src/date";

describe("formatDateTime", () => {
  it("shows the time in India", () => {
    expect(formatDateTime(new Date("2026-01-02T03:04:05Z"))).toBe(
      "2 Jan 2026, 8:34 AM",
    );
  });

  it("shows midnight and noon as 12", () => {
    expect(formatDateTime(new Date("2026-01-01T18:35:00Z"))).toBe(
      "2 Jan 2026, 12:05 AM",
    );
    expect(formatDateTime(new Date("2026-01-02T06:35:00Z"))).toBe(
      "2 Jan 2026, 12:05 PM",
    );
  });

  it("writes September the same everywhere", () => {
    const date = new Date("2026-09-02T09:34:00Z");
    expect(formatDateTime(date)).toBe("2 Sep 2026, 3:04 PM");
    expect(formatDate(date)).toBe("02 Sep 2026");
  });

  it("names the same day as formatDate late at night", () => {
    const date = new Date("2026-01-01T20:00:00Z");
    expect(formatDateTime(date)).toBe("2 Jan 2026, 1:30 AM");
    expect(formatDate(date)).toBe("02 Jan 2026");
  });

  it("copes with a missing or impossible date", () => {
    expect(formatDateTime(null)).toBe("Unknown date");
    expect(formatDateTime(new Date(NaN))).toBe("Unknown date");
  });
});
