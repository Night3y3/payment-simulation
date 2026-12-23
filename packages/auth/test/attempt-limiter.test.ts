import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createAttemptLimiter } from "../src/attempt-limiter";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const attempt = (
  limiter: ReturnType<typeof createAttemptLimiter>,
  times: number,
  key = "alice",
) => Array.from({ length: times }, () => limiter.tryAcquire(key));

it("blocks attempts over the limit until the window ends", () => {
  const limiter = createAttemptLimiter({ limit: 2, windowMs: 1_000 });
  expect(attempt(limiter, 3)).toEqual([true, true, false]);
  vi.advanceTimersByTime(999);
  expect(limiter.tryAcquire("alice")).toBe(false);
  vi.advanceTimersByTime(1);
  expect(limiter.tryAcquire("alice")).toBe(true);
});

it("counts each account separately", () => {
  const limiter = createAttemptLimiter({ limit: 1, windowMs: 1_000 });
  attempt(limiter, 2);
  expect(limiter.tryAcquire("bob")).toBe(true);
});

it("starts again after a reset", () => {
  const limiter = createAttemptLimiter({ limit: 1, windowMs: 1_000 });
  attempt(limiter, 2);
  limiter.reset("alice");
  expect(limiter.tryAcquire("alice")).toBe(true);
});

it("drops the oldest account when full", () => {
  const limiter = createAttemptLimiter({
    limit: 1,
    windowMs: 1_000,
    maxKeys: 2,
  });
  attempt(limiter, 1, "alice");
  attempt(limiter, 1, "bob");
  attempt(limiter, 1, "carol");
  expect(limiter.tryAcquire("bob")).toBe(false);
  expect(limiter.tryAcquire("carol")).toBe(false);
  expect(limiter.tryAcquire("alice")).toBe(true);
});
