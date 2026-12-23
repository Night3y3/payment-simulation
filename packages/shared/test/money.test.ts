import { describe, expect, it } from "vitest";
import { formatPaise, MAX_AMOUNT, parseRupees } from "../src/money";

describe("parseRupees", () => {
  it.each([
    ["1", 100],
    ["0.01", 1],
    ["19.99", 1999],
    ["1.1", 110],
    [" 250.50 ", 25050],
    ["100000", MAX_AMOUNT],
  ])("parses %j as %i paise", (input, paise) => {
    expect(parseRupees(input)).toBe(paise);
  });

  it.each(["", "0", "-5", "1.234", "1e3", "0x10", "NaN", "100000.01", "1,000"])(
    "rejects %j",
    (input) => {
      expect(parseRupees(input)).toBeNull();
    },
  );
});

it("formats with Indian digit grouping", () => {
  expect(formatPaise(12345678)).toBe("₹1,23,456.78");
});
