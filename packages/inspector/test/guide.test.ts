import { expect, it } from "vitest";
import { matchesPath } from "../src/guide";

it.each([
  ["/", "/", true],
  ["/", "/signin", false],
  ["/pay/:id", "/pay/123", true],
  ["/pay/:id", "/pay", false],
  ["/pay/:id", "/pay/123/more", false],
  ["/signin", "/signin/", true],
])("matches %s against %s: %s", (pattern, pathname, expected) => {
  expect(matchesPath(pattern, pathname)).toBe(expected);
});
