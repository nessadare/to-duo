const cors = require("cors");
const dotenv = require("dotenv");
const express = require("express");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");

const authRoutes = require("./routes/auth.routes");
const globalRoutes = require("./routes/global.routes");
const tilesRoutes = require("./routes/tiles.routes");
const widgetsRoutes = require("./routes/widgets.routes");
const tasksRoutes = require("./routes/tasks.routes");
const subtasksRoutes = require("./routes/subtasks.routes");
const resourcesRoutes = require("./routes/resources.routes");
const calendarRoutes = require("./routes/calendar.routes");
const mediaRoutes = require("./routes/media.routes");
const sandboxRoutes = require("./routes/sandbox.routes");
const errorMiddleware = require("./middleware/error.middleware");

dotenv.config();

if (!process.env.JWT_SECRET) {
  throw new Error("Missing JWT_SECRET");
}

const app = express();
const port = Number(process.env.PORT || 5000);

app.use(helmet());
app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:5173",
  })
);
app.use(express.json());

// Scoped to unauthenticated routes only — protected route groups bring their
// own authRateLimiter (500/min, keyed by user) instead of stacking under this,
// otherwise authenticated traffic would still be capped at 100/min here first.
const generalLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 100,
});

app.get("/health", generalLimiter, (_req, res) => {
  res.status(200).json({ status: "ok" });
});

app.use("/api/v1/auth", generalLimiter, authRoutes);
// Mounted at the shared /api/v1 prefix before tasksRoutes so GET /tasks/today
// resolves here — tasksRoutes (mounted at /api/v1/tasks) defines no GET routes
// of its own, but registration order still governs which router sees it first.
app.use("/api/v1", globalRoutes);
app.use("/api/v1/tiles", tilesRoutes);
app.use("/api/v1/widgets", widgetsRoutes);
app.use("/api/v1/tasks", tasksRoutes);
app.use("/api/v1/subtasks", subtasksRoutes);
app.use("/api/v1/resources", resourcesRoutes);
app.use("/api/v1/events", calendarRoutes);
app.use("/api/v1/media", mediaRoutes);
app.use("/api/v1/sandbox", sandboxRoutes);

app.use((req, res, next) => {
  const err = new Error(`Route not found: ${req.method} ${req.originalUrl}`);
  err.status = 404;
  err.code = "NOT_FOUND";
  next(err);
});

app.use(errorMiddleware);

if (require.main === module) {
  app.listen(port, () => {
    console.log(`TO-DUO backend listening on port ${port}`);
  });
}

module.exports = app;
