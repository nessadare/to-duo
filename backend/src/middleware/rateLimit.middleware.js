const rateLimit = require("express-rate-limit");

// Authenticated traffic gets a higher ceiling than the general limiter in
// app.js (§10: 100/min general, 500/min authenticated) and is keyed by user,
// not IP, so one user can't starve others behind a shared NAT/IP. Exposed as
// a factory (not just a singleton) so tests can exercise the tiering logic
// with a small max instead of sending hundreds of real requests.
function createAuthRateLimiter(max = 500) {
  return rateLimit({
    windowMs: 60 * 1000,
    max,
    keyGenerator: (req) => req.userId,
  });
}

const authRateLimiter = createAuthRateLimiter();

module.exports = { authRateLimiter, createAuthRateLimiter };
