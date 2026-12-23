interface LimiterOptions {
  limit: number;
  windowMs: number;
}

interface Window {
  attempts: number;
  expiresAt: number;
}

const CLEANUP_SIZE = 1_000;

export const createAttemptLimiter = ({ limit, windowMs }: LimiterOptions) => {
  const windows = new Map<string, Window>();

  const removeExpired = (now: number) => {
    for (const [key, { expiresAt }] of windows) {
      if (expiresAt <= now) windows.delete(key);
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
      if (windows.size >= CLEANUP_SIZE) removeExpired(now);
      windows.set(key, { attempts: 1, expiresAt: now + windowMs });
      return true;
    },
    reset: (key: string) => {
      windows.delete(key);
    },
  };
};
