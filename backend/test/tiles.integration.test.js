const request = require("supertest");

const app = require("../src/app");
const prisma = require("../src/lib/prisma");
const { createTestUser } = require("./helpers/createTestUser");

afterAll(async () => {
  // Scoped to this file's own createTestUser fixtures (email prefix
  // "test-user-") — other integration test files share this same database
  // and may run concurrently, so an unscoped deleteMany() would delete their
  // in-flight data too. Tiles cascade-delete with their owning user.
  await prisma.user.deleteMany({ where: { email: { startsWith: "test-user-" } } });
  await prisma.$disconnect();
});

describe("GET /api/v1/tiles", () => {
  it("returns an empty array for a brand-new user", async () => {
    const { token } = await createTestUser();

    const res = await request(app).get("/api/v1/tiles").set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.tiles).toEqual([]);
  });

  it("returns 401 with no token", async () => {
    const res = await request(app).get("/api/v1/tiles");
    expect(res.status).toBe(401);
  });
});

describe("POST /api/v1/tiles", () => {
  it("creates a tile with defaults applied", async () => {
    const { token } = await createTestUser();

    const res = await request(app)
      .post("/api/v1/tiles")
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "Study" });

    expect(res.status).toBe(201);
    expect(res.body.tile).toMatchObject({
      title: "Study",
      color: "#2A2A2A",
      pinned: false,
      w: 1,
      h: 1,
      order: 0,
      tags: [],
    });
    expect(res.body.tile.id).toEqual(expect.any(String));
    expect(res.body.tile.createdAt).toEqual(expect.any(String));
  });

  it("auto-increments order across multiple tiles for the same user", async () => {
    const { token } = await createTestUser();

    const first = await request(app).post("/api/v1/tiles").set("Authorization", `Bearer ${token}`).send({ title: "First" });
    const second = await request(app).post("/api/v1/tiles").set("Authorization", `Bearer ${token}`).send({ title: "Second" });

    expect(first.body.tile.order).toBe(0);
    expect(second.body.tile.order).toBe(1);
  });

  it("respects an explicit color instead of the default", async () => {
    const { token } = await createTestUser();

    const res = await request(app)
      .post("/api/v1/tiles")
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "Custom", color: "#FF0000" });

    expect(res.body.tile.color).toBe("#FF0000");
  });

  it("accepts an optional tags array", async () => {
    const { token } = await createTestUser();

    const res = await request(app)
      .post("/api/v1/tiles")
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "Tagged", tags: ["Study", "Work"] });

    expect(res.status).toBe(201);
    expect(res.body.tile.tags).toEqual(["Study", "Work"]);
  });

  it("rejects w outside 1-3 with 400", async () => {
    const { token } = await createTestUser();

    const res = await request(app)
      .post("/api/v1/tiles")
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "Bad", w: 4 });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });
});

describe("GET /api/v1/tiles/:id", () => {
  it("includes nested widgets", async () => {
    const { token } = await createTestUser();
    const created = await request(app)
      .post("/api/v1/tiles")
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "WithWidgets" });

    const res = await request(app).get(`/api/v1/tiles/${created.body.tile.id}`).set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.tile.widgets).toEqual([]);
  });

  it("returns 404 for a non-existent tile", async () => {
    const { token } = await createTestUser();

    const res = await request(app).get("/api/v1/tiles/does-not-exist").set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(404);
  });
});

describe("PUT /api/v1/tiles/:id", () => {
  it("updates pinned and tags", async () => {
    const { token } = await createTestUser();
    const created = await request(app)
      .post("/api/v1/tiles")
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "ToUpdate" });

    const res = await request(app)
      .put(`/api/v1/tiles/${created.body.tile.id}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ pinned: true, tags: ["Focus"] });

    expect(res.status).toBe(200);
    expect(res.body.tile.pinned).toBe(true);
    expect(res.body.tile.tags).toEqual(["Focus"]);
  });

  it("returns 404 for a non-existent tile", async () => {
    const { token } = await createTestUser();

    const res = await request(app)
      .put("/api/v1/tiles/does-not-exist")
      .set("Authorization", `Bearer ${token}`)
      .send({ pinned: true });

    expect(res.status).toBe(404);
  });
});

describe("DELETE /api/v1/tiles/:id", () => {
  it("deletes an existing tile", async () => {
    const { token } = await createTestUser();
    const created = await request(app)
      .post("/api/v1/tiles")
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "ToDelete" });

    const res = await request(app).delete(`/api/v1/tiles/${created.body.tile.id}`).set("Authorization", `Bearer ${token}`);
    expect(res.status).toBe(200);

    const getRes = await request(app).get(`/api/v1/tiles/${created.body.tile.id}`).set("Authorization", `Bearer ${token}`);
    expect(getRes.status).toBe(404);
  });

  it("returns 404 for a non-existent tile", async () => {
    const { token } = await createTestUser();

    const res = await request(app).delete("/api/v1/tiles/does-not-exist").set("Authorization", `Bearer ${token}`);
    expect(res.status).toBe(404);
  });
});

describe("cross-user isolation", () => {
  it("a user cannot see, list, update, or delete another user's tile", async () => {
    const owner = await createTestUser();
    const intruder = await createTestUser();

    const created = await request(app)
      .post("/api/v1/tiles")
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ title: "Private" });
    const tileId = created.body.tile.id;

    const getRes = await request(app).get(`/api/v1/tiles/${tileId}`).set("Authorization", `Bearer ${intruder.token}`);
    expect(getRes.status).toBe(404);

    const listRes = await request(app).get("/api/v1/tiles").set("Authorization", `Bearer ${intruder.token}`);
    expect(listRes.body.tiles).toEqual([]);

    const putRes = await request(app)
      .put(`/api/v1/tiles/${tileId}`)
      .set("Authorization", `Bearer ${intruder.token}`)
      .send({ pinned: true });
    expect(putRes.status).toBe(404);

    const deleteRes = await request(app).delete(`/api/v1/tiles/${tileId}`).set("Authorization", `Bearer ${intruder.token}`);
    expect(deleteRes.status).toBe(404);

    const stillThere = await request(app).get(`/api/v1/tiles/${tileId}`).set("Authorization", `Bearer ${owner.token}`);
    expect(stillThere.status).toBe(200);
  });
});
