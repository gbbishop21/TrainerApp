// Small in-memory limiter for failed attempts (e.g. wrong passwords).
// Counts live in this process only, which is enough for a single server; a
// multi-server deployment would move them to a shared store such as Redis.
function createAttemptLimiter({ max, windowMs, now = () => Date.now() }) {
  const attempts = new Map(); // key -> { count, resetAt }

  function current(key) {
    const entry = attempts.get(key);
    if (entry && entry.resetAt <= now()) {
      attempts.delete(key);
      return null;
    }
    return entry || null;
  }

  // Drops expired entries so the map can't grow without limit.
  function prune() {
    for (const [key, entry] of attempts) {
      if (entry.resetAt <= now()) attempts.delete(key);
    }
  }

  return {
    // Seconds until `key` may try again, or 0 if it isn't blocked.
    retryAfter(key) {
      const entry = current(key);
      return entry && entry.count >= max ? Math.ceil((entry.resetAt - now()) / 1000) : 0;
    },
    recordFailure(key) {
      if (attempts.size > 10000) prune();
      const entry = current(key);
      if (entry) entry.count += 1;
      else attempts.set(key, { count: 1, resetAt: now() + windowMs });
    },
    reset(key) {
      attempts.delete(key);
    },
  };
}

module.exports = { createAttemptLimiter };
