const express = require("express");

const { getTodayTasks, search } = require("../controllers/global.controller");
const authMiddleware = require("../middleware/auth.middleware");
const { authRateLimiter } = require("../middleware/rateLimit.middleware");

const router = express.Router();

// Applied per-route, not via router.use() — this router is mounted at the
// shared /api/v1 prefix (so /tasks/today and /search stay top-level, not
// nested under a resource), and a bare .use() here would run auth for every
// /api/v1/* request, including genuinely unmatched ones, turning their 404
// into a 401 before the app-level catch-all ever runs.
router.get("/tasks/today", authMiddleware, authRateLimiter, getTodayTasks);
router.get("/search", authMiddleware, authRateLimiter, search);

module.exports = router;
