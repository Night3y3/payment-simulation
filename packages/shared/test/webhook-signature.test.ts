import { describe, expect, it } from "vitest";
import { signWebhook, verifyWebhook } from "../src/webhook-signature";

const secret = "test-secret";
const body = JSON.stringify({ amount: 100 });

describe("verifyWebhook", () => {
  it("accepts a fresh signature", () => {
    expect(verifyWebhook(secret, body, signWebhook(secret, body))).toBe(true);
  });

  it("rejects a tampered body", () => {
    const signature = signWebhook(secret, body);
    expect(verifyWebhook(secret, `${body} `, signature)).toBe(false);
  });

  it("rejects another secret", () => {
    expect(verifyWebhook(secret, body, signWebhook("other", body))).toBe(false);
  });

  it("rejects a replay outside the tolerance", () => {
    const old = Math.floor(Date.now() / 1000) - 301;
    expect(verifyWebhook(secret, body, signWebhook(secret, body, old))).toBe(
      false,
    );
  });

  it.each([undefined, "", "t=1", "t=abc,v1=00"])("rejects %j", (header) => {
    expect(verifyWebhook(secret, body, header)).toBe(false);
  });
});
