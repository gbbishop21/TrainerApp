const test = require("node:test");
const assert = require("node:assert/strict");

const { createAttemptLimiter } = require("../utils/rateLimit");

test("limiter blocks after the maximum failures and unblocks when the window ends", () => {
  let clock = 0;
  const limiter = createAttemptLimiter({ max: 3, windowMs: 60_000, now: () => clock });

  for (let i = 0; i < 3; i += 1) {
    assert.equal(limiter.retryAfter("a"), 0);
    limiter.recordFailure("a");
  }
  assert.equal(limiter.retryAfter("a"), 60);
  assert.equal(limiter.retryAfter("b"), 0, "other keys are unaffected");

  clock = 60_000;
  assert.equal(limiter.retryAfter("a"), 0);
});

test("reset clears a key's failures", () => {
  const limiter = createAttemptLimiter({ max: 1, windowMs: 60_000 });
  limiter.recordFailure("a");
  assert.ok(limiter.retryAfter("a") > 0);
  limiter.reset("a");
  assert.equal(limiter.retryAfter("a"), 0);
});
