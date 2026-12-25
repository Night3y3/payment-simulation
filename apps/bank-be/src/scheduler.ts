import { withoutValues } from "@repo/db/errors";
import { untraced } from "@repo/trace";
import { deliverDueEvents, nextDeliveryAt } from "./services/outbox";
import { expirePayments, nextPaymentExpiry } from "./services/payments";

const MAX_SLEEP_MS = 60_000;
const MIN_SLEEP_MS = 50;

let timer: NodeJS.Timeout | undefined;
let running: Promise<void> | undefined;
let wakeRequested = false;
let stopped = true;

const runDueWork = async () => {
  await expirePayments();
  await deliverDueEvents();
  const due = await Promise.all([nextDeliveryAt(), nextPaymentExpiry()]);
  const next = Math.min(...due.map((date) => date?.getTime() ?? Infinity));
  return Math.min(Math.max(next - Date.now(), MIN_SLEEP_MS), MAX_SLEEP_MS);
};

const tick = async () => {
  wakeRequested = false;
  const sleepMs = await runDueWork().catch((error) => {
    console.error(withoutValues(error));
    return MAX_SLEEP_MS;
  });
  running = undefined;
  if (stopped) return;
  if (wakeRequested) wakeScheduler();
  else timer = setTimeout(wakeScheduler, sleepMs);
};

export const wakeScheduler = () => {
  if (stopped) return;
  wakeRequested = true;
  if (running) return;
  clearTimeout(timer);
  running = untraced(tick);
};

export const startScheduler = () => {
  stopped = false;
  wakeScheduler();
};

export const stopScheduler = async () => {
  stopped = true;
  clearTimeout(timer);
  await running;
};
