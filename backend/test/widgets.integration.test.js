const request = require("supertest");

const app = require("../src/app");
const prisma = require("../src/lib/prisma");
const { createTestUser } = require("./helpers/createTestUser");

async function createTile(token, overrides = {}) {
  const res = await request(app)
    .post("/api/v1/tiles")
    .set("Authorization", `Bearer ${token}`)
    .send({ title: "Tile", ...overrides });
  return res.body.tile;
}

afterAll(async () => {
  await prisma.user.deleteMany({ where: { email: { startsWith: "test-user-" } } });
  await prisma.$disconnect();
});

describe("POST /api/v1/tiles/:tileId/widgets", () => {
  it("creates a widget under an owned tile", async () => {
    const { token } = await createTestUser();
    const tile = await createTile(token);

    const res = await request(app)
      .post(`/api/v1/tiles/${tile.id}/widgets`)
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "Tasks", type: "task" });

    expect(res.status).toBe(201);
    expect(res.body.widget).toMatchObject({
      tileId: tile.id,
      title: "Tasks",
      type: "task",
      order: 0,
    });
    expect(res.body.widget.id).toEqual(expect.any(String));
  });

  it("auto-increments order across multiple widgets on the same tile", async () => {
    const { token } = await createTestUser();
    const tile = await createTile(token);

    const first = await request(app)
      .post(`/api/v1/tiles/${tile.id}/widgets`)
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "First", type: "note" });
    const second = await request(app)
      .post(`/api/v1/tiles/${tile.id}/widgets`)
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "Second", type: "note" });

    expect(first.body.widget.order).toBe(0);
    expect(second.body.widget.order).toBe(1);
  });

  it("rejects an invalid type with 400", async () => {
    const { token } = await createTestUser();
    const tile = await createTile(token);

    const res = await request(app)
      .post(`/api/v1/tiles/${tile.id}/widgets`)
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "Bad", type: "not-a-real-type" });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("returns 404 when creating a widget on another user's tile", async () => {
    const owner = await createTestUser();
    const intruder = await createTestUser();
    const tile = await createTile(owner.token);

    const res = await request(app)
      .post(`/api/v1/tiles/${tile.id}/widgets`)
      .set("Authorization", `Bearer ${intruder.token}`)
      .send({ title: "Tasks", type: "task" });

    expect(res.status).toBe(404);
  });

  it("returns 404 for a non-existent tile", async () => {
    const { token } = await createTestUser();

    const res = await request(app)
      .post("/api/v1/tiles/does-not-exist/widgets")
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "Tasks", type: "task" });

    expect(res.status).toBe(404);
  });
});

describe("PUT /api/v1/widgets/:id", () => {
  it("updates order", async () => {
    const { token } = await createTestUser();
    const tile = await createTile(token);
    const created = await request(app)
      .post(`/api/v1/tiles/${tile.id}/widgets`)
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "Tasks", type: "task" });

    const res = await request(app)
      .put(`/api/v1/widgets/${created.body.widget.id}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ order: 5 });

    expect(res.status).toBe(200);
    expect(res.body.widget.order).toBe(5);
  });

  it("returns 404 for a non-existent widget", async () => {
    const { token } = await createTestUser();

    const res = await request(app)
      .put("/api/v1/widgets/does-not-exist")
      .set("Authorization", `Bearer ${token}`)
      .send({ order: 1 });

    expect(res.status).toBe(404);
  });

  it("returns 404 when updating another user's widget", async () => {
    const owner = await createTestUser();
    const intruder = await createTestUser();
    const tile = await createTile(owner.token);
    const created = await request(app)
      .post(`/api/v1/tiles/${tile.id}/widgets`)
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ title: "Tasks", type: "task" });

    const res = await request(app)
      .put(`/api/v1/widgets/${created.body.widget.id}`)
      .set("Authorization", `Bearer ${intruder.token}`)
      .send({ order: 1 });

    expect(res.status).toBe(404);
  });
});

describe("DELETE /api/v1/widgets/:id", () => {
  it("deletes a widget and cascades its child rows", async () => {
    const { token } = await createTestUser();
    const tile = await createTile(token);
    const created = await request(app)
      .post(`/api/v1/tiles/${tile.id}/widgets`)
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "Tasks", type: "task" });
    const widgetId = created.body.widget.id;

    await prisma.task.create({ data: { widgetId, text: "Do the thing" } });

    const res = await request(app)
      .delete(`/api/v1/widgets/${widgetId}`)
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);

    const remainingTasks = await prisma.task.findMany({ where: { widgetId } });
    expect(remainingTasks).toEqual([]);
  });

  it("returns 404 for a non-existent widget", async () => {
    const { token } = await createTestUser();

    const res = await request(app)
      .delete("/api/v1/widgets/does-not-exist")
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(404);
  });

  it("returns 404 when deleting another user's widget", async () => {
    const owner = await createTestUser();
    const intruder = await createTestUser();
    const tile = await createTile(owner.token);
    const created = await request(app)
      .post(`/api/v1/tiles/${tile.id}/widgets`)
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ title: "Tasks", type: "task" });

    const res = await request(app)
      .delete(`/api/v1/widgets/${created.body.widget.id}`)
      .set("Authorization", `Bearer ${intruder.token}`);

    expect(res.status).toBe(404);
  });
});
