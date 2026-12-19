function errorMiddleware(err, _req, res, _next) {
  const status = err.status || 500;
  const code = err.code || "INTERNAL_SERVER_ERROR";
  const message = err.message || "Internal server error";
  const details = Array.isArray(err.details) ? err.details : [];

  res.status(status).json({
    error: {
      code,
      message,
      details,
    },
  });
}

module.exports = errorMiddleware;
