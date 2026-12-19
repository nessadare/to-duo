const { verifyToken } = require("../lib/jwt");

function authMiddleware(req, _res, next) {
  const header = req.headers.authorization || "";
  const [scheme, token] = header.split(" ");

  if (scheme !== "Bearer" || !token) {
    const error = new Error("Missing or malformed Authorization header");
    error.status = 401;
    error.code = "MISSING_TOKEN";
    next(error);
    return;
  }

  try {
    const payload = verifyToken(token);
    req.userId = payload.userId;
    next();
  } catch (err) {
    const expired = err.name === "TokenExpiredError";
    const error = new Error(expired ? "Token has expired" : "Invalid token");
    error.status = 401;
    error.code = expired ? "TOKEN_EXPIRED" : "INVALID_TOKEN";
    next(error);
  }
}

module.exports = authMiddleware;
