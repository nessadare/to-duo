const request = require("supertest");

const app = require("../src/app");
const prisma = require("../src/lib/prisma");
const { createTestUser } = require("./helpers/createTestUser");

async function createTile(token, title = "Tile") {
  const res = await request(app).post("/api/v1/tiles").set("Authorization", `Bearer ${token}`).send({ title });
  return res.body.tile;
}

async function createWidget(token, tileId, type, title = "Widget") {
  const res = await request(app)
    .post(`/api/v1/tiles/${tileId}/widgets`)
    .set("Authorization", `Bearer ${token}`)
    .send({ title, type });
  return res.body.widget;
}

afterAll(async () => {
  await prisma.user.deleteMany({ where: { email: { startsWith: "test-user-" } } });
  await prisma.$disconnect();
});

describe("GET /api/v1/tasks/today", () => {
  it("includes a task due today and excludes one due tomorrow", async () => {
    const { token } = await createTestUser();
    const tile = await createTile(token);
    const widget = await createWidget(token, tile.id, "task");

    const today = new Date();
    today.setUTCHours(12, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);

    const dueToday = await request(app)
      .post(`/api/v1/widgets/${widget.id}/tasks`)
      .set("Authorization", `Bearer ${token}`)
      .send({ text: "Due today", dueDate: today.toISOString() });
    await request(app)
      .post(`/api/v1/widgets/${widget.id}/tasks`)
      .set("Authorization", `Bearer ${token}`)
      .send({ text: "Due tomorrow", dueDate: tomorrow.toISOString() });

    const res = await request(app).get("/api/v1/tasks/today").set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.tasks).toHaveLength(1);
    expect(res.body.tasks[0].id).toBe(dueToday.body.task.id);
  });

  it("excludes a task due today that is already done", async () => {
    const { token } = await createTestUser();
    const tile = await createTile(token);
    const widget = await createWidget(token, tile.id, "task");

    const today = new Date();
    today.setUTCHours(12, 0, 0, 0);

    const created = await request(app)
      .post(`/api/v1/widgets/${widget.id}/tasks`)
      .set("Authorization", `Bearer ${token}`)
      .send({ text: "Done today", dueDate: today.toISOString() });
    await request(app)
      .put(`/api/v1/tasks/${created.body.task.id}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ done: true });

    const res = await request(app).get("/api/v1/tasks/today").set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.tasks).toEqual([]);
  });

  it("only returns the requesting user's tasks", async () => {
    const owner = await createTestUser();
    const other = await createTestUser();
    const tile = await createTile(owner.token);
    const widget = await createWidget(owner.token, tile.id, "task");

    const today = new Date();
    today.setUTCHours(12, 0, 0, 0);
    await request(app)
      .post(`/api/v1/widgets/${widget.id}/tasks`)
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ text: "Owner's task", dueDate: today.toISOString() });

    const res = await request(app).get("/api/v1/tasks/today").set("Authorization", `Bearer ${other.token}`);

    expect(res.status).toBe(200);
    expect(res.body.tasks).toEqual([]);
  });

  describe("with tzOffsetMinutes", () => {
    afterEach(() => {
      vi.useRealTimers();
    });

    it("shifts the day boundary to the caller's local calendar day", async () => {
      // Fixed "now": 2026-07-17T02:00:00Z. For a UTC-7 caller (tzOffsetMinutes
      // 420, e.g. PDT), that's still 2026-07-16 19:00 local — so a task due
      // 2026-07-16T23:00:00Z (4pm local the same day) is "today" locally even
      // though its UTC calendar date is already the 16th relative to a UTC
      // "today" of the 17th.
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date("2026-07-17T02:00:00.000Z"));

      const { token } = await createTestUser();
      const tile = await createTile(token);
      const widget = await createWidget(token, tile.id, "task");
      const created = await request(app)
        .post(`/api/v1/widgets/${widget.id}/tasks`)
        .set("Authorization", `Bearer ${token}`)
        .send({ text: "Late local task", dueDate: "2026-07-16T23:00:00.000Z" });

      const withoutTz = await request(app).get("/api/v1/tasks/today").set("Authorization", `Bearer ${token}`);
      expect(withoutTz.body.tasks).toEqual([]);

      const withTz = await request(app)
        .get("/api/v1/tasks/today")
        .query({ tzOffsetMinutes: 420 })
        .set("Authorization", `Bearer ${token}`);
      expect(withTz.body.tasks).toHaveLength(1);
      expect(withTz.body.tasks[0].id).toBe(created.body.task.id);
    });
  });
});

describe("GET /api/v1/search", () => {
  it("returns grouped empty arrays when nothing matches", async () => {
    const { token } = await createTestUser();

    const res = await request(app).get("/api/v1/search").query({ q: "nonexistent-keyword" }).set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ tiles: [], tasks: [], resources: [], notes: [], events: [], mediaItems: [] });
  });

  it("matches a tile by title", async () => {
    const { token } = await createTestUser();
    await createTile(token, "Zephyr Project");

    const res = await request(app).get("/api/v1/search").query({ q: "zephyr" }).set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.tiles).toHaveLength(1);
    expect(res.body.tiles[0].title).toBe("Zephyr Project");
  });

  it("matches a task by text and includes a reference to its parent tile", async () => {
    const { token } = await createTestUser();
    const tile = await createTile(token, "Errands");
    const widget = await createWidget(token, tile.id, "task");
    await request(app)
      .post(`/api/v1/widgets/${widget.id}/tasks`)
      .set("Authorization", `Bearer ${token}`)
      .send({ text: "Buy zephyr filters" });

    const res = await request(app).get("/api/v1/search").query({ q: "zephyr" }).set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.tasks).toHaveLength(1);
    expect(res.body.tasks[0].text).toBe("Buy zephyr filters");
    expect(res.body.tasks[0].widget.tile.id).toBe(tile.id);
  });

  it("matches a resource by url when title doesn't match", async () => {
    const { token } = await createTestUser();
    const tile = await createTile(token);
    const widget = await createWidget(token, tile.id, "resource");
    await request(app)
      .post(`/api/v1/widgets/${widget.id}/resources`)
      .set("Authorization", `Bearer ${token}`)
      .send({ url: "https://zephyr.example.com", title: "Unrelated title" });

    const res = await request(app).get("/api/v1/search").query({ q: "zephyr" }).set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.resources).toHaveLength(1);
  });

  it("matches a note by content", async () => {
    const { token } = await createTestUser();
    const tile = await createTile(token);
    const widget = await createWidget(token, tile.id, "note");
    await request(app)
      .put(`/api/v1/widgets/${widget.id}/note`)
      .set("Authorization", `Bearer ${token}`)
      .send({ content: "Remember the zephyr meeting" });

    const res = await request(app).get("/api/v1/search").query({ q: "zephyr" }).set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.notes).toHaveLength(1);
  });

  it("matches a calendar event by title", async () => {
    const { token } = await createTestUser();
    const tile = await createTile(token);
    const widget = await createWidget(token, tile.id, "calendar");
    await request(app)
      .post(`/api/v1/widgets/${widget.id}/events`)
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "Zephyr sync", startAt: "2026-08-01T09:00:00.000Z", endAt: "2026-08-01T09:30:00.000Z" });

    const res = await request(app).get("/api/v1/search").query({ q: "zephyr" }).set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.events).toHaveLength(1);
  });

  it("matches a media item by title", async () => {
    const { token } = await createTestUser();
    const tile = await createTile(token);
    const widget = await createWidget(token, tile.id, "mediagrid");
    await request(app)
      .post(`/api/v1/widgets/${widget.id}/media`)
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "Zephyr photo" });

    const res = await request(app).get("/api/v1/search").query({ q: "zephyr" }).set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.mediaItems).toHaveLength(1);
  });

  it("matches case-insensitively and on a partial word", async () => {
    const { token } = await createTestUser();
    await createTile(token, "Zephyrus Winds");

    const res = await request(app).get("/api/v1/search").query({ q: "ZEPH" }).set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.tiles).toHaveLength(1);
  });

  it("only returns the requesting user's matches", async () => {
    const owner = await createTestUser();
    const other = await createTestUser();
    await createTile(owner.token, "Zephyr Owner Tile");

    const res = await request(app).get("/api/v1/search").query({ q: "zephyr" }).set("Authorization", `Bearer ${other.token}`);

    expect(res.status).toBe(200);
    expect(res.body.tiles).toEqual([]);
  });
});
