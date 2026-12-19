const request = require("supertest");

const app = require("../src/app");
const prisma = require("../src/lib/prisma");
const { createTestUser } = require("./helpers/createTestUser");

async function createWidget(token, type = "note") {
  const tileRes = await request(app).post("/api/v1/tiles").set("Authorization", `Bearer ${token}`).send({ title: "Tile" });
  const widgetRes = await request(app)
    .post(`/api/v1/tiles/${tileRes.body.tile.id}/widgets`)
    .set("Authorization", `Bearer ${token}`)
    .send({ title: "Note", type });
  return widgetRes.body.widget;
}

afterAll(async () => {
  await prisma.user.deleteMany({ where: { email: { startsWith: "test-user-" } } });
  await prisma.$disconnect();
});

describe("GET /api/v1/widgets/:widgetId/note", () => {
  it("returns 200 with note: null when no note exists yet", async () => {
    const { token } = await createTestUser();
    const widget = await createWidget(token);

    const res = await request(app).get(`/api/v1/widgets/${widget.id}/note`).set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.note).toBeNull();
  });

  it("returns the note once one exists", async () => {
    const { token } = await createTestUser();
    const widget = await createWidget(token);
    await request(app)
      .put(`/api/v1/widgets/${widget.id}/note`)
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "Ideas", content: "Write more tests" });

    const res = await request(app).get(`/api/v1/widgets/${widget.id}/note`).set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.note).toMatchObject({ widgetId: widget.id, title: "Ideas", content: "Write more tests" });
  });

  it("returns 404 when the widget belongs to another user", async () => {
    const owner = await createTestUser();
    const intruder = await createTestUser();
    const widget = await createWidget(owner.token);

    const res = await request(app).get(`/api/v1/widgets/${widget.id}/note`).set("Authorization", `Bearer ${intruder.token}`);

    expect(res.status).toBe(404);
  });
});

describe("PUT /api/v1/widgets/:widgetId/note", () => {
  it("creates a note when absent", async () => {
    const { token } = await createTestUser();
    const widget = await createWidget(token);

    const res = await request(app)
      .put(`/api/v1/widgets/${widget.id}/note`)
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "First note", content: "Some content", color: "#FFD700" });

    expect(res.status).toBe(200);
    expect(res.body.note).toMatchObject({
      widgetId: widget.id,
      title: "First note",
      content: "Some content",
      color: "#FFD700",
    });
  });

  it("defaults title to 'Untitled' and assigns a random color when both are omitted on creation", async () => {
    const { token } = await createTestUser();
    const widget = await createWidget(token);

    const res = await request(app).put(`/api/v1/widgets/${widget.id}/note`).set("Authorization", `Bearer ${token}`).send({});

    expect(res.status).toBe(200);
    expect(res.body.note.title).toBe("Untitled");
    expect(res.body.note.color).toMatch(/^#[0-9A-Fa-f]{6}$/);
  });

  it("updates the existing note in place rather than creating a second row", async () => {
    const { token } = await createTestUser();
    const widget = await createWidget(token);
    const first = await request(app)
      .put(`/api/v1/widgets/${widget.id}/note`)
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "Draft", content: "v1" });

    const second = await request(app)
      .put(`/api/v1/widgets/${widget.id}/note`)
      .set("Authorization", `Bearer ${token}`)
      .send({ content: "v2" });

    expect(second.status).toBe(200);
    expect(second.body.note.id).toBe(first.body.note.id);
    expect(second.body.note.content).toBe("v2");
    expect(second.body.note.title).toBe("Draft");

    const rows = await prisma.note.findMany({ where: { widgetId: widget.id } });
    expect(rows).toHaveLength(1);
  });

  it("returns 404 when the widget belongs to another user", async () => {
    const owner = await createTestUser();
    const intruder = await createTestUser();
    const widget = await createWidget(owner.token);

    const res = await request(app)
      .put(`/api/v1/widgets/${widget.id}/note`)
      .set("Authorization", `Bearer ${intruder.token}`)
      .send({ title: "Sneaky" });

    expect(res.status).toBe(404);
  });
});

describe("Note.widgetId uniqueness", () => {
  it("rejects a second Note row for the same widgetId at the database level", async () => {
    const { token } = await createTestUser();
    const widget = await createWidget(token);
    await prisma.note.create({ data: { widgetId: widget.id, title: "Direct" } });

    await expect(prisma.note.create({ data: { widgetId: widget.id, title: "Duplicate" } })).rejects.toThrow();
  });
});
