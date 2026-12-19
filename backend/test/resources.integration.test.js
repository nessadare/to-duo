const request = require("supertest");

const app = require("../src/app");
const prisma = require("../src/lib/prisma");
const { createTestUser } = require("./helpers/createTestUser");

async function createWidget(token, type = "resource") {
  const tileRes = await request(app).post("/api/v1/tiles").set("Authorization", `Bearer ${token}`).send({ title: "Tile" });
  const widgetRes = await request(app)
    .post(`/api/v1/tiles/${tileRes.body.tile.id}/widgets`)
    .set("Authorization", `Bearer ${token}`)
    .send({ title: "Resources", type });
  return widgetRes.body.widget;
}

afterAll(async () => {
  await prisma.user.deleteMany({ where: { email: { startsWith: "test-user-" } } });
  await prisma.$disconnect();
});

describe("POST /api/v1/widgets/:widgetId/resources", () => {
  it("creates a resource with a valid url", async () => {
    const { token } = await createTestUser();
    const widget = await createWidget(token);

    const res = await request(app)
      .post(`/api/v1/widgets/${widget.id}/resources`)
      .set("Authorization", `Bearer ${token}`)
      .send({ url: "https://example.com/article", title: "Article" });

    expect(res.status).toBe(201);
    expect(res.body.resource).toMatchObject({
      widgetId: widget.id,
      url: "https://example.com/article",
      title: "Article",
      read: false,
      favorite: false,
      order: 0,
    });
  });

  it("rejects an invalid url with 400", async () => {
    const { token } = await createTestUser();
    const widget = await createWidget(token);

    const res = await request(app)
      .post(`/api/v1/widgets/${widget.id}/resources`)
      .set("Authorization", `Bearer ${token}`)
      .send({ url: "not-a-url" });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("rejects a rating outside 1-5 with 400", async () => {
    const { token } = await createTestUser();
    const widget = await createWidget(token);

    const res = await request(app)
      .post(`/api/v1/widgets/${widget.id}/resources`)
      .set("Authorization", `Bearer ${token}`)
      .send({ url: "https://example.com", rating: 6 });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("returns 404 when creating a resource on another user's widget", async () => {
    const owner = await createTestUser();
    const intruder = await createTestUser();
    const widget = await createWidget(owner.token);

    const res = await request(app)
      .post(`/api/v1/widgets/${widget.id}/resources`)
      .set("Authorization", `Bearer ${intruder.token}`)
      .send({ url: "https://example.com" });

    expect(res.status).toBe(404);
  });
});

describe("GET /api/v1/widgets/:widgetId/resources", () => {
  it("lists resources ordered", async () => {
    const { token } = await createTestUser();
    const widget = await createWidget(token);
    const created = await request(app)
      .post(`/api/v1/widgets/${widget.id}/resources`)
      .set("Authorization", `Bearer ${token}`)
      .send({ url: "https://example.com" });

    const res = await request(app).get(`/api/v1/widgets/${widget.id}/resources`).set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.resources).toHaveLength(1);
    expect(res.body.resources[0].id).toBe(created.body.resource.id);
  });
});

describe("PUT /api/v1/resources/:id", () => {
  it("toggles read and favorite", async () => {
    const { token } = await createTestUser();
    const widget = await createWidget(token);
    const created = await request(app)
      .post(`/api/v1/widgets/${widget.id}/resources`)
      .set("Authorization", `Bearer ${token}`)
      .send({ url: "https://example.com" });

    const res = await request(app)
      .put(`/api/v1/resources/${created.body.resource.id}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ read: true, favorite: true });

    expect(res.status).toBe(200);
    expect(res.body.resource.read).toBe(true);
    expect(res.body.resource.favorite).toBe(true);
  });

  it("returns 404 when updating another user's resource", async () => {
    const owner = await createTestUser();
    const intruder = await createTestUser();
    const widget = await createWidget(owner.token);
    const created = await request(app)
      .post(`/api/v1/widgets/${widget.id}/resources`)
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ url: "https://example.com" });

    const res = await request(app)
      .put(`/api/v1/resources/${created.body.resource.id}`)
      .set("Authorization", `Bearer ${intruder.token}`)
      .send({ read: true });

    expect(res.status).toBe(404);
  });
});

describe("DELETE /api/v1/resources/:id", () => {
  it("removes the resource", async () => {
    const { token } = await createTestUser();
    const widget = await createWidget(token);
    const created = await request(app)
      .post(`/api/v1/widgets/${widget.id}/resources`)
      .set("Authorization", `Bearer ${token}`)
      .send({ url: "https://example.com" });

    const res = await request(app).delete(`/api/v1/resources/${created.body.resource.id}`).set("Authorization", `Bearer ${token}`);
    expect(res.status).toBe(200);

    const remaining = await prisma.resourceItem.findMany({ where: { widgetId: widget.id } });
    expect(remaining).toEqual([]);
  });
});

describe("POST /api/v1/widgets/:widgetId/resources/reorder", () => {
  it("recalculates order for all submitted resourceIds", async () => {
    const { token } = await createTestUser();
    const widget = await createWidget(token);
    const first = await request(app)
      .post(`/api/v1/widgets/${widget.id}/resources`)
      .set("Authorization", `Bearer ${token}`)
      .send({ url: "https://example.com/first" });
    const second = await request(app)
      .post(`/api/v1/widgets/${widget.id}/resources`)
      .set("Authorization", `Bearer ${token}`)
      .send({ url: "https://example.com/second" });

    const res = await request(app)
      .post(`/api/v1/widgets/${widget.id}/resources/reorder`)
      .set("Authorization", `Bearer ${token}`)
      .send({ resourceIds: [second.body.resource.id, first.body.resource.id] });

    expect(res.status).toBe(200);
    expect(res.body.resources[0].id).toBe(second.body.resource.id);
    expect(res.body.resources[0].order).toBe(0);
    expect(res.body.resources[1].id).toBe(first.body.resource.id);
    expect(res.body.resources[1].order).toBe(1);
  });

  it("rejects a partial resourceIds list with 400", async () => {
    const { token } = await createTestUser();
    const widget = await createWidget(token);
    await request(app).post(`/api/v1/widgets/${widget.id}/resources`).set("Authorization", `Bearer ${token}`).send({ url: "https://example.com" });
    await request(app).post(`/api/v1/widgets/${widget.id}/resources`).set("Authorization", `Bearer ${token}`).send({ url: "https://example.com/2" });

    const res = await request(app)
      .post(`/api/v1/widgets/${widget.id}/resources/reorder`)
      .set("Authorization", `Bearer ${token}`)
      .send({ resourceIds: [] });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });
});
