const request = require("supertest");

const app = require("../src/app");
const prisma = require("../src/lib/prisma");
const { createTestUser } = require("./helpers/createTestUser");

async function createWidget(token, type = "calendar") {
  const tileRes = await request(app).post("/api/v1/tiles").set("Authorization", `Bearer ${token}`).send({ title: "Tile" });
  const widgetRes = await request(app)
    .post(`/api/v1/tiles/${tileRes.body.tile.id}/widgets`)
    .set("Authorization", `Bearer ${token}`)
    .send({ title: "Calendar", type });
  return widgetRes.body.widget;
}

function isoIn(hours) {
  return new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();
}

afterAll(async () => {
  await prisma.user.deleteMany({ where: { email: { startsWith: "test-user-" } } });
  await prisma.$disconnect();
});

describe("POST /api/v1/widgets/:widgetId/events", () => {
  it("creates an event with allDay defaulted to false", async () => {
    const { token } = await createTestUser();
    const widget = await createWidget(token);

    const res = await request(app)
      .post(`/api/v1/widgets/${widget.id}/events`)
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "Standup", startAt: isoIn(1), endAt: isoIn(2) });

    expect(res.status).toBe(201);
    expect(res.body.event).toMatchObject({ widgetId: widget.id, title: "Standup", allDay: false, order: 0 });
  });

  it("persists allDay: true when provided", async () => {
    const { token } = await createTestUser();
    const widget = await createWidget(token);

    const res = await request(app)
      .post(`/api/v1/widgets/${widget.id}/events`)
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "Holiday", startAt: isoIn(24), endAt: isoIn(48), allDay: true });

    expect(res.status).toBe(201);
    expect(res.body.event.allDay).toBe(true);
  });

  it("rejects endAt before startAt with 400", async () => {
    const { token } = await createTestUser();
    const widget = await createWidget(token);

    const res = await request(app)
      .post(`/api/v1/widgets/${widget.id}/events`)
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "Backwards", startAt: isoIn(2), endAt: isoIn(1) });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("rejects an invalid recurrence with 400", async () => {
    const { token } = await createTestUser();
    const widget = await createWidget(token);

    const res = await request(app)
      .post(`/api/v1/widgets/${widget.id}/events`)
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "Bad", startAt: isoIn(1), endAt: isoIn(2), recurrence: "yearly" });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("returns 404 when creating an event on another user's widget", async () => {
    const owner = await createTestUser();
    const intruder = await createTestUser();
    const widget = await createWidget(owner.token);

    const res = await request(app)
      .post(`/api/v1/widgets/${widget.id}/events`)
      .set("Authorization", `Bearer ${intruder.token}`)
      .send({ title: "Sneaky", startAt: isoIn(1), endAt: isoIn(2) });

    expect(res.status).toBe(404);
  });

  it("allows overlapping events on the same widget", async () => {
    const { token } = await createTestUser();
    const widget = await createWidget(token);

    const first = await request(app)
      .post(`/api/v1/widgets/${widget.id}/events`)
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "Meeting A", startAt: isoIn(1), endAt: isoIn(3) });
    const second = await request(app)
      .post(`/api/v1/widgets/${widget.id}/events`)
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "Meeting B", startAt: isoIn(2), endAt: isoIn(4) });

    expect(first.status).toBe(201);
    expect(second.status).toBe(201);
  });
});

describe("GET /api/v1/widgets/:widgetId/events", () => {
  it("lists events ordered", async () => {
    const { token } = await createTestUser();
    const widget = await createWidget(token);
    const created = await request(app)
      .post(`/api/v1/widgets/${widget.id}/events`)
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "Only event", startAt: isoIn(1), endAt: isoIn(2) });

    const res = await request(app).get(`/api/v1/widgets/${widget.id}/events`).set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.events).toHaveLength(1);
    expect(res.body.events[0].id).toBe(created.body.event.id);
  });
});

describe("PUT /api/v1/events/:id", () => {
  it("updates location and color", async () => {
    const { token } = await createTestUser();
    const widget = await createWidget(token);
    const created = await request(app)
      .post(`/api/v1/widgets/${widget.id}/events`)
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "Lunch", startAt: isoIn(1), endAt: isoIn(2) });

    const res = await request(app)
      .put(`/api/v1/events/${created.body.event.id}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ location: "Cafe", color: "#00FF00" });

    expect(res.status).toBe(200);
    expect(res.body.event.location).toBe("Cafe");
    expect(res.body.event.color).toBe("#00FF00");
  });

  it("rejects an update that would make endAt <= startAt", async () => {
    const { token } = await createTestUser();
    const widget = await createWidget(token);
    const created = await request(app)
      .post(`/api/v1/widgets/${widget.id}/events`)
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "Lunch", startAt: isoIn(1), endAt: isoIn(2) });

    const res = await request(app)
      .put(`/api/v1/events/${created.body.event.id}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ startAt: isoIn(3) });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("returns 404 when updating another user's event", async () => {
    const owner = await createTestUser();
    const intruder = await createTestUser();
    const widget = await createWidget(owner.token);
    const created = await request(app)
      .post(`/api/v1/widgets/${widget.id}/events`)
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ title: "Private", startAt: isoIn(1), endAt: isoIn(2) });

    const res = await request(app)
      .put(`/api/v1/events/${created.body.event.id}`)
      .set("Authorization", `Bearer ${intruder.token}`)
      .send({ location: "Nowhere" });

    expect(res.status).toBe(404);
  });
});

describe("DELETE /api/v1/events/:id", () => {
  it("removes the event", async () => {
    const { token } = await createTestUser();
    const widget = await createWidget(token);
    const created = await request(app)
      .post(`/api/v1/widgets/${widget.id}/events`)
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "Gone soon", startAt: isoIn(1), endAt: isoIn(2) });

    const res = await request(app).delete(`/api/v1/events/${created.body.event.id}`).set("Authorization", `Bearer ${token}`);
    expect(res.status).toBe(200);

    const remaining = await prisma.calendarEvent.findMany({ where: { widgetId: widget.id } });
    expect(remaining).toEqual([]);
  });
});

describe("POST /api/v1/widgets/:widgetId/events/reorder", () => {
  it("recalculates order for all submitted eventIds", async () => {
    const { token } = await createTestUser();
    const widget = await createWidget(token);
    const first = await request(app)
      .post(`/api/v1/widgets/${widget.id}/events`)
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "First", startAt: isoIn(1), endAt: isoIn(2) });
    const second = await request(app)
      .post(`/api/v1/widgets/${widget.id}/events`)
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "Second", startAt: isoIn(3), endAt: isoIn(4) });

    const res = await request(app)
      .post(`/api/v1/widgets/${widget.id}/events/reorder`)
      .set("Authorization", `Bearer ${token}`)
      .send({ eventIds: [second.body.event.id, first.body.event.id] });

    expect(res.status).toBe(200);
    expect(res.body.events[0].id).toBe(second.body.event.id);
    expect(res.body.events[0].order).toBe(0);
    expect(res.body.events[1].id).toBe(first.body.event.id);
    expect(res.body.events[1].order).toBe(1);
  });

  it("rejects a partial eventIds list with 400", async () => {
    const { token } = await createTestUser();
    const widget = await createWidget(token);
    await request(app).post(`/api/v1/widgets/${widget.id}/events`).set("Authorization", `Bearer ${token}`).send({ title: "First", startAt: isoIn(1), endAt: isoIn(2) });
    await request(app).post(`/api/v1/widgets/${widget.id}/events`).set("Authorization", `Bearer ${token}`).send({ title: "Second", startAt: isoIn(3), endAt: isoIn(4) });

    const res = await request(app)
      .post(`/api/v1/widgets/${widget.id}/events/reorder`)
      .set("Authorization", `Bearer ${token}`)
      .send({ eventIds: [] });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });
});
