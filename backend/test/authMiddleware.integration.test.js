const express = require("express");
const request = require("supertest");

const authMiddleware = require("../src/middleware/auth.middleware");
const { createAuthRateLimiter } = require("../src/middleware/rateLimit.middleware");
const errorMiddleware = require("../src/middleware/error.middleware");
const prisma = require("../src/lib/prisma");
const { signToken } = require("../src/lib/jwt");

function buildTestApp({ rateLimitMax } = {}) {
  const app = express();
  app.use(express.json());

  const middleware = [authMiddleware];
  if (rateLimitMax) {
    middleware.push(createAuthRateLimiter(rateLimitMax));
  }

  app.get("/protected", ...middleware, (req, res) => {
    res.status(200).json({ userId: req.userId });
  });

  app.use(errorMiddleware);

  return app;
}

afterAll(async () => {
  await prisma.$disconnect();
});

describe("GET /protected", () => {
  const app = buildTestApp();

  it("returns 401 with no token", async () => {
    const res = await request(app).get("/protected");

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("MISSING_TOKEN");
  });

  it("returns 401 for a malformed token", async () => {
    const res = await request(app).get("/protected").set("Authorization", "Bearer not-a-real-token");

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("INVALID_TOKEN");
  });

  it("returns 200 with a valid token and attaches req.userId", async () => {
    const token = signToken({ userId: "user-123", email: "a@test.com" });

    const res = await request(app).get("/protected").set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ userId: "user-123" });
  });
});

describe("authenticated rate limiter", () => {
  it("allows up to its own max per user, independent of other users", async () => {
    const app = buildTestApp({ rateLimitMax: 3 });
    const tokenA = signToken({ userId: "user-a", email: "a@test.com" });
    const tokenB = signToken({ userId: "user-b", email: "b@test.com" });

    for (let i = 0; i < 3; i += 1) {
      const res = await request(app).get("/protected").set("Authorization", `Bearer ${tokenA}`);
      expect(res.status).toBe(200);
    }

    const fourthForA = await request(app).get("/protected").set("Authorization", `Bearer ${tokenA}`);
    expect(fourthForA.status).toBe(429);

    const firstForB = await request(app).get("/protected").set("Authorization", `Bearer ${tokenB}`);
    expect(firstForB.status).toBe(200);
  });
});
