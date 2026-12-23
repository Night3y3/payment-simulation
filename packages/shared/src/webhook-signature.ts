import { createHmac, timingSafeEqual } from "node:crypto";

export const SIGNATURE_HEADER = "x-bank-signature";

const TOLERANCE_SECONDS = 300;
const SIGNATURE_PATTERN = /^t=(\d+),v1=([0-9a-f]{64})$/;

const digest = (secret: string, timestamp: string | number, body: string) =>
  createHmac("sha256", secret).update(`${timestamp}.${body}`).digest();

const nowInSeconds = () => Math.floor(Date.now() / 1000);

export const signWebhook = (
  secret: string,
  body: string,
  timestamp = nowInSeconds(),
) => `t=${timestamp},v1=${digest(secret, timestamp, body).toString("hex")}`;

export const verifyWebhook = (
  secret: string,
  body: string,
  header: string | undefined,
) => {
  const [, timestamp, signature] = header?.match(SIGNATURE_PATTERN) ?? [];
  if (!timestamp || !signature) return false;
  if (Math.abs(nowInSeconds() - Number(timestamp)) > TOLERANCE_SECONDS) {
    return false;
  }
  return timingSafeEqual(
    Buffer.from(signature, "hex"),
    digest(secret, timestamp, body),
  );
};
