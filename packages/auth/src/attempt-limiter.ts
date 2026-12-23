interface LimiterOptions {
  limit: number;
  windowMs: number;
  maxKeys?: number;
}

interface Window {
  attempts: number;
  expiresAt: number;
}

export const createAttemptLimiter = ({
  limit,
  windowMs,
  maxKeys = 10_000,
}: LimiterOptions) => {
  // Every window has the same length, so insertion order is expiry order
  const windows = new Map<string, Window>();

  const makeRoom = (now: number) => {
    for (const [key, { expiresAt }] of windows) {
      if (expiresAt > now && windows.size < maxKeys) return;
      windows.delete(key);
    }
  };

  return {
    // Counts the attempt before it is checked, so parallel guesses cannot slip through
    tryAcquire: (key: string) => {
      const now = Date.now();
      const current = windows.get(key);
      if (current && current.expiresAt > now) {
        current.attempts += 1;
        return current.attempts <= limit;
      }
      windows.delete(key);
      makeRoom(now);
      windows.set(key, { attempts: 1, expiresAt: now + windowMs });
      return true;
    },
    reset: (key: string) => {
      windows.delete(key);
    },
  };
};
