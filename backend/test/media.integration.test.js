const request = require("supertest");

const app = require("../src/app");
const prisma = require("../src/lib/prisma");
const { createTestUser } = require("./helpers/createTestUser");

async function createWidget(token, type = "mediagrid") {
  const tileRes = await request(app).post("/api/v1/tiles").set("Authorization", `Bearer ${token}`).send({ title: "Tile" });
  const widgetRes = await request(app)
    .post(`/api/v1/tiles/${tileRes.body.tile.id}/widgets`)
    .set("Authorization", `Bearer ${token}`)
    .send({ title: "Media", type });
  return widgetRes.body.widget;
}

afterAll(async () => {
  await prisma.user.deleteMany({ where: { email: { startsWith: "test-user-" } } });
  await prisma.$disconnect();
});

describe("POST /api/v1/widgets/:widgetId/media", () => {
  it("creates a media item with a source url", async () => {
    const { token } = await createTestUser();
    const widget = await createWidget(token);

    const res = await request(app)
      .post(`/api/v1/widgets/${widget.id}/media`)
      .set("Authorization", `Bearer ${token}`)
      .send({ source: "https://example.com/photo.jpg", title: "Photo", tags: ["vacation"] });

    expect(res.status).toBe(201);
    expect(res.body.mediaItem).toMatchObject({
      widgetId: widget.id,
      source: "https://example.com/photo.jpg",
      title: "Photo",
      tags: ["vacation"],
      favorite: false,
      order: 0,
    });
  });

  it("allows creating a media item with no source", async () => {
    const { token } = await createTestUser();
    const widget = await createWidget(token);

    const res = await request(app)
      .post(`/api/v1/widgets/${widget.id}/media`)
      .set("Authorization", `Bearer ${token}`)
      .send({ caption: "Placeholder" });

    expect(res.status).toBe(201);
    expect(res.body.mediaItem.source).toBeNull();
  });

  it("rejects an invalid source url with 400", async () => {
    const { token } = await createTestUser();
    const widget = await createWidget(token);

    const res = await request(app)
      .post(`/api/v1/widgets/${widget.id}/media`)
      .set("Authorization", `Bearer ${token}`)
      .send({ source: "not-a-url" });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("returns 404 when creating a media item on another user's widget", async () => {
    const owner = await createTestUser();
    const intruder = await createTestUser();
    const widget = await createWidget(owner.token);

    const res = await request(app)
      .post(`/api/v1/widgets/${widget.id}/media`)
      .set("Authorization", `Bearer ${intruder.token}`)
      .send({ source: "https://example.com/photo.jpg" });

    expect(res.status).toBe(404);
  });
});

describe("GET /api/v1/widgets/:widgetId/media", () => {
  it("lists media items ordered", async () => {
    const { token } = await createTestUser();
    const widget = await createWidget(token);
    const created = await request(app)
      .post(`/api/v1/widgets/${widget.id}/media`)
      .set("Authorization", `Bearer ${token}`)
      .send({ source: "https://example.com/photo.jpg" });

    const res = await request(app).get(`/api/v1/widgets/${widget.id}/media`).set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.mediaItems).toHaveLength(1);
    expect(res.body.mediaItems[0].id).toBe(created.body.mediaItem.id);
  });
});

describe("PUT /api/v1/media/:id", () => {
  it("toggles favorite", async () => {
    const { token } = await createTestUser();
    const widget = await createWidget(token);
    const created = await request(app)
      .post(`/api/v1/widgets/${widget.id}/media`)
      .set("Authorization", `Bearer ${token}`)
      .send({ source: "https://example.com/photo.jpg" });

    const res = await request(app)
      .put(`/api/v1/media/${created.body.mediaItem.id}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ favorite: true });

    expect(res.status).toBe(200);
    expect(res.body.mediaItem.favorite).toBe(true);
  });

  it("updates source and caption", async () => {
    const { token } = await createTestUser();
    const widget = await createWidget(token);
    const created = await request(app)
      .post(`/api/v1/widgets/${widget.id}/media`)
      .set("Authorization", `Bearer ${token}`)
      .send({ source: "https://example.com/photo.jpg" });

    const res = await request(app)
      .put(`/api/v1/media/${created.body.mediaItem.id}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ source: "https://example.com/updated.jpg", caption: "Updated" });

    expect(res.status).toBe(200);
    expect(res.body.mediaItem.source).toBe("https://example.com/updated.jpg");
    expect(res.body.mediaItem.caption).toBe("Updated");
  });

  it("returns 404 when updating another user's media item", async () => {
    const owner = await createTestUser();
    const intruder = await createTestUser();
    const widget = await createWidget(owner.token);
    const created = await request(app)
      .post(`/api/v1/widgets/${widget.id}/media`)
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ source: "https://example.com/photo.jpg" });

    const res = await request(app)
      .put(`/api/v1/media/${created.body.mediaItem.id}`)
      .set("Authorization", `Bearer ${intruder.token}`)
      .send({ favorite: true });

    expect(res.status).toBe(404);
  });
});

describe("DELETE /api/v1/media/:id", () => {
  it("removes the media item", async () => {
    const { token } = await createTestUser();
    const widget = await createWidget(token);
    const created = await request(app)
      .post(`/api/v1/widgets/${widget.id}/media`)
      .set("Authorization", `Bearer ${token}`)
      .send({ source: "https://example.com/photo.jpg" });

    const res = await request(app).delete(`/api/v1/media/${created.body.mediaItem.id}`).set("Authorization", `Bearer ${token}`);
    expect(res.status).toBe(200);

    const remaining = await prisma.mediaItem.findMany({ where: { widgetId: widget.id } });
    expect(remaining).toEqual([]);
  });
});

describe("POST /api/v1/widgets/:widgetId/media/reorder", () => {
  it("recalculates order for all submitted mediaIds", async () => {
    const { token } = await createTestUser();
    const widget = await createWidget(token);
    const first = await request(app)
      .post(`/api/v1/widgets/${widget.id}/media`)
      .set("Authorization", `Bearer ${token}`)
      .send({ source: "https://example.com/first.jpg" });
    const second = await request(app)
      .post(`/api/v1/widgets/${widget.id}/media`)
      .set("Authorization", `Bearer ${token}`)
      .send({ source: "https://example.com/second.jpg" });

    const res = await request(app)
      .post(`/api/v1/widgets/${widget.id}/media/reorder`)
      .set("Authorization", `Bearer ${token}`)
      .send({ mediaIds: [second.body.mediaItem.id, first.body.mediaItem.id] });

    expect(res.status).toBe(200);
    expect(res.body.mediaItems[0].id).toBe(second.body.mediaItem.id);
    expect(res.body.mediaItems[0].order).toBe(0);
    expect(res.body.mediaItems[1].id).toBe(first.body.mediaItem.id);
    expect(res.body.mediaItems[1].order).toBe(1);
  });

  it("rejects a partial mediaIds list with 400", async () => {
    const { token } = await createTestUser();
    const widget = await createWidget(token);
    await request(app).post(`/api/v1/widgets/${widget.id}/media`).set("Authorization", `Bearer ${token}`).send({ source: "https://example.com/1.jpg" });
    await request(app).post(`/api/v1/widgets/${widget.id}/media`).set("Authorization", `Bearer ${token}`).send({ source: "https://example.com/2.jpg" });

    const res = await request(app)
      .post(`/api/v1/widgets/${widget.id}/media/reorder`)
      .set("Authorization", `Bearer ${token}`)
      .send({ mediaIds: [] });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });
});
