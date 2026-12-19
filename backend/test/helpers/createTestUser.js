const request = require("supertest");

const app = require("../../src/app");

let counter = 0;

// Registers through the real app (not a DB insert) so the returned token is
// genuinely valid for auth.middleware.js, and the user satisfies Tile's FK
// constraint on userId. Multiple integration test files import this helper
// and run concurrently against the same test DB, each with its own
// module-scoped `counter` starting at 1 — a random suffix keeps their emails
// from colliding.
async function createTestUser(overrides = {}) {
  counter += 1;
  const unique = Math.random().toString(36).slice(2);
  const email = overrides.email || `test-user-${unique}-${counter}@example.com`;
  const password = overrides.password || "password123";

  const res = await request(app).post("/api/v1/auth/register").send({ email, password });

  return { userId: res.body.user.id, email, token: res.body.token };
}

module.exports = { createTestUser };
