const request = require("supertest");

const app = require("../src/app");
const prisma = require("../src/lib/prisma");

// Scoped to this file's own fixture emails — other integration test files
// share this same database and may run concurrently, so an unscoped
// deleteMany() here would delete users those files are actively using.
const FIXTURE_EMAILS = [
  "new@example.com",
  "dup@example.com",
  "case@example.com",
  "short@example.com",
  "login@example.com",
];

async function cleanFixtures() {
  await prisma.user.deleteMany({ where: { email: { in: FIXTURE_EMAILS } } });
}

afterAll(async () => {
  await cleanFixtures();
  await prisma.$disconnect();
});

describe("POST /api/v1/auth/register", () => {
  beforeEach(cleanFixtures);

  it("creates a user and returns a token", async () => {
    const res = await request(app)
      .post("/api/v1/auth/register")
      .send({ email: "new@example.com", password: "password123" });

    expect(res.status).toBe(201);
    expect(res.body).toEqual({
      user: { id: expect.any(String), email: "new@example.com" },
      token: expect.any(String),
    });
  });

  it("rejects a duplicate email with 409", async () => {
    await request(app)
      .post("/api/v1/auth/register")
      .send({ email: "dup@example.com", password: "password123" });

    const res = await request(app)
      .post("/api/v1/auth/register")
      .send({ email: "dup@example.com", password: "anotherpassword" });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("EMAIL_ALREADY_EXISTS");
  });

  it("treats email uniqueness as case-insensitive", async () => {
    await request(app)
      .post("/api/v1/auth/register")
      .send({ email: "Case@Example.com", password: "password123" });

    const res = await request(app)
      .post("/api/v1/auth/register")
      .send({ email: "case@example.com", password: "anotherpassword" });

    expect(res.status).toBe(409);
  });

  it("rejects an invalid email format with 400", async () => {
    const res = await request(app)
      .post("/api/v1/auth/register")
      .send({ email: "not-an-email", password: "password123" });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("rejects a password shorter than 8 characters with 400", async () => {
    const res = await request(app)
      .post("/api/v1/auth/register")
      .send({ email: "short@example.com", password: "short" });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });
});

describe("POST /api/v1/auth/login", () => {
  beforeEach(async () => {
    await cleanFixtures();
    await request(app)
      .post("/api/v1/auth/register")
      .send({ email: "login@example.com", password: "correctpassword" });
  });

  it("logs in successfully with correct credentials", async () => {
    const res = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: "login@example.com", password: "correctpassword" });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      user: { id: expect.any(String), email: "login@example.com" },
      token: expect.any(String),
    });
  });

  it("rejects a wrong password with 401", async () => {
    const res = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: "login@example.com", password: "wrongpassword" });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("INVALID_CREDENTIALS");
  });

  it("rejects an unknown email with the same 401 as a wrong password", async () => {
    const res = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: "nobody@example.com", password: "whatever123" });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("INVALID_CREDENTIALS");
  });

  it("rejects a missing email with 400", async () => {
    const res = await request(app)
      .post("/api/v1/auth/login")
      .send({ password: "correctpassword" });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });
});
