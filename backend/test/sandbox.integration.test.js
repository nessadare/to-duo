const request = require("supertest");

const app = require("../src/app");
const prisma = require("../src/lib/prisma");
const { createTestUser } = require("./helpers/createTestUser");

afterAll(async () => {
  await prisma.user.deleteMany({ where: { email: { startsWith: "test-user-" } } });
  await prisma.$disconnect();
});

describe("POST /api/v1/sandbox", () => {
  it("creates a sandbox item with a data object", async () => {
    const { token } = await createTestUser();

    const res = await request(app)
      .post("/api/v1/sandbox")
      .set("Authorization", `Bearer ${token}`)
      .send({ type: "link", text: "https://example.com", data: { url: "https://example.com" } });

    expect(res.status).toBe(201);
    expect(res.body.sandboxItem).toMatchObject({
      type: "link",
      text: "https://example.com",
      data: { url: "https://example.com" },
      tags: [],
    });
  });

  it("creates a sandbox item with no data", async () => {
    const { token } = await createTestUser();

    const res = await request(app).post("/api/v1/sandbox").set("Authorization", `Bearer ${token}`).send({ type: "task", text: "Buy milk" });

    expect(res.status).toBe(201);
    expect(res.body.sandboxItem.data).toBeNull();
  });

  it("rejects an unknown type with 400", async () => {
    const { token } = await createTestUser();

    const res = await request(app).post("/api/v1/sandbox").set("Authorization", `Bearer ${token}`).send({ type: "bogus", text: "Buy milk" });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("allows a link item with no data.url (text can serve as the fallback per §6)", async () => {
    const { token } = await createTestUser();

    const res = await request(app).post("/api/v1/sandbox").set("Authorization", `Bearer ${token}`).send({ type: "link", text: "https://example.com" });

    expect(res.status).toBe(201);
  });

  it("rejects a link item whose data.url is not a valid url", async () => {
    const { token } = await createTestUser();

    const res = await request(app)
      .post("/api/v1/sandbox")
      .set("Authorization", `Bearer ${token}`)
      .send({ type: "link", text: "example", data: { url: "not-a-url" } });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("rejects a mediagrid item whose data.source is not a valid url", async () => {
    const { token } = await createTestUser();

    const res = await request(app)
      .post("/api/v1/sandbox")
      .set("Authorization", `Bearer ${token}`)
      .send({ type: "mediagrid", text: "Photo", data: { source: "not-a-url" } });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("accepts a calendar item with endAt after startAt", async () => {
    const { token } = await createTestUser();

    const res = await request(app)
      .post("/api/v1/sandbox")
      .set("Authorization", `Bearer ${token}`)
      .send({
        type: "calendar",
        text: "Standup",
        data: { startAt: "2026-08-01T09:00:00.000Z", endAt: "2026-08-01T09:30:00.000Z" },
      });

    expect(res.status).toBe(201);
  });

  it("rejects a calendar item whose endAt is before startAt", async () => {
    const { token } = await createTestUser();

    const res = await request(app)
      .post("/api/v1/sandbox")
      .set("Authorization", `Bearer ${token}`)
      .send({
        type: "calendar",
        text: "Standup",
        data: { startAt: "2026-08-01T09:30:00.000Z", endAt: "2026-08-01T09:00:00.000Z" },
      });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("allows a task item with an arbitrary data shape (no §6 fields defined for task)", async () => {
    const { token } = await createTestUser();

    const res = await request(app)
      .post("/api/v1/sandbox")
      .set("Authorization", `Bearer ${token}`)
      .send({ type: "task", text: "Buy milk", data: { anything: "goes" } });

    expect(res.status).toBe(201);
  });

  it("rejects missing text with 400", async () => {
    const { token } = await createTestUser();

    const res = await request(app).post("/api/v1/sandbox").set("Authorization", `Bearer ${token}`).send({ type: "task" });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });
});

describe("GET /api/v1/sandbox", () => {
  it("lists only the requesting user's sandbox items", async () => {
    const owner = await createTestUser();
    const other = await createTestUser();
    await request(app).post("/api/v1/sandbox").set("Authorization", `Bearer ${owner.token}`).send({ type: "task", text: "Owner item" });
    await request(app).post("/api/v1/sandbox").set("Authorization", `Bearer ${other.token}`).send({ type: "task", text: "Other item" });

    const res = await request(app).get("/api/v1/sandbox").set("Authorization", `Bearer ${owner.token}`);

    expect(res.status).toBe(200);
    expect(res.body.sandboxItems).toHaveLength(1);
    expect(res.body.sandboxItems[0].text).toBe("Owner item");
  });
});

describe("PUT /api/v1/sandbox/:id", () => {
  it("updates text and tags", async () => {
    const { token } = await createTestUser();
    const created = await request(app).post("/api/v1/sandbox").set("Authorization", `Bearer ${token}`).send({ type: "task", text: "Buy milk" });

    const res = await request(app)
      .put(`/api/v1/sandbox/${created.body.sandboxItem.id}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ text: "Buy oat milk", tags: ["groceries"] });

    expect(res.status).toBe(200);
    expect(res.body.sandboxItem.text).toBe("Buy oat milk");
    expect(res.body.sandboxItem.tags).toEqual(["groceries"]);
  });

  it("rejects an update that sends both type and a mismatched data shape", async () => {
    const { token } = await createTestUser();
    const created = await request(app).post("/api/v1/sandbox").set("Authorization", `Bearer ${token}`).send({ type: "link", text: "https://example.com" });

    const res = await request(app)
      .put(`/api/v1/sandbox/${created.body.sandboxItem.id}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ type: "link", data: { url: "not-a-url" } });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("skips data validation on an update that omits type", async () => {
    const { token } = await createTestUser();
    const created = await request(app).post("/api/v1/sandbox").set("Authorization", `Bearer ${token}`).send({ type: "calendar", text: "Standup" });

    const res = await request(app)
      .put(`/api/v1/sandbox/${created.body.sandboxItem.id}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ data: { startAt: "2026-08-01T09:30:00.000Z", endAt: "2026-08-01T09:00:00.000Z" } });

    expect(res.status).toBe(200);
  });

  it("returns 404 when updating another user's sandbox item", async () => {
    const owner = await createTestUser();
    const intruder = await createTestUser();
    const created = await request(app).post("/api/v1/sandbox").set("Authorization", `Bearer ${owner.token}`).send({ type: "task", text: "Buy milk" });

    const res = await request(app)
      .put(`/api/v1/sandbox/${created.body.sandboxItem.id}`)
      .set("Authorization", `Bearer ${intruder.token}`)
      .send({ text: "Hijacked" });

    expect(res.status).toBe(404);
  });
});

describe("DELETE /api/v1/sandbox/:id", () => {
  it("removes the sandbox item", async () => {
    const { token } = await createTestUser();
    const created = await request(app).post("/api/v1/sandbox").set("Authorization", `Bearer ${token}`).send({ type: "task", text: "Buy milk" });

    const res = await request(app).delete(`/api/v1/sandbox/${created.body.sandboxItem.id}`).set("Authorization", `Bearer ${token}`);
    expect(res.status).toBe(200);

    const stillThere = await prisma.sandboxItem.findUnique({ where: { id: created.body.sandboxItem.id } });
    expect(stillThere).toBeNull();
  });

  it("returns 404 when deleting another user's sandbox item", async () => {
    const owner = await createTestUser();
    const intruder = await createTestUser();
    const created = await request(app).post("/api/v1/sandbox").set("Authorization", `Bearer ${owner.token}`).send({ type: "task", text: "Buy milk" });

    const res = await request(app).delete(`/api/v1/sandbox/${created.body.sandboxItem.id}`).set("Authorization", `Bearer ${intruder.token}`);
    expect(res.status).toBe(404);
  });
});
