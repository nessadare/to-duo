const request = require("supertest");

const app = require("../src/app");
const prisma = require("../src/lib/prisma");
const { createTestUser } = require("./helpers/createTestUser");

async function createWidget(token, type = "task") {
  const tileRes = await request(app)
    .post("/api/v1/tiles")
    .set("Authorization", `Bearer ${token}`)
    .send({ title: "Tile" });
  const widgetRes = await request(app)
    .post(`/api/v1/tiles/${tileRes.body.tile.id}/widgets`)
    .set("Authorization", `Bearer ${token}`)
    .send({ title: "Tasks", type });
  return widgetRes.body.widget;
}

afterAll(async () => {
  await prisma.user.deleteMany({
    where: { email: { startsWith: "test-user-" } },
  });
  await prisma.$disconnect();
});

describe("POST /api/v1/widgets/:widgetId/tasks", () => {
  it("creates a task with today defaulted to true", async () => {
    const { token } = await createTestUser();
    const widget = await createWidget(token);

    const res = await request(app)
      .post(`/api/v1/widgets/${widget.id}/tasks`)
      .set("Authorization", `Bearer ${token}`)
      .send({ text: "Write report" });

    expect(res.status).toBe(201);
    expect(res.body.task).toMatchObject({
      widgetId: widget.id,
      text: "Write report",
      today: true,
      done: false,
      order: 0,
    });
  });

  it("rejects an invalid priority with 400", async () => {
    const { token } = await createTestUser();
    const widget = await createWidget(token);

    const res = await request(app)
      .post(`/api/v1/widgets/${widget.id}/tasks`)
      .set("Authorization", `Bearer ${token}`)
      .send({ text: "Bad", priority: "urgent" });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("returns 404 when creating a task on another user's widget", async () => {
    const owner = await createTestUser();
    const intruder = await createTestUser();
    const widget = await createWidget(owner.token);

    const res = await request(app)
      .post(`/api/v1/widgets/${widget.id}/tasks`)
      .set("Authorization", `Bearer ${intruder.token}`)
      .send({ text: "Sneaky" });

    expect(res.status).toBe(404);
  });
});

describe("GET /api/v1/widgets/:widgetId/tasks", () => {
  it("lists tasks ordered with nested subtasks", async () => {
    const { token } = await createTestUser();
    const widget = await createWidget(token);
    const created = await request(app)
      .post(`/api/v1/widgets/${widget.id}/tasks`)
      .set("Authorization", `Bearer ${token}`)
      .send({ text: "Parent" });

    const res = await request(app)
      .get(`/api/v1/widgets/${widget.id}/tasks`)
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.tasks).toHaveLength(1);
    expect(res.body.tasks[0].id).toBe(created.body.task.id);
    expect(res.body.tasks[0].subtasks).toEqual([]);
  });
});

describe("PUT /api/v1/tasks/:id", () => {
  it("toggles done", async () => {
    const { token } = await createTestUser();
    const widget = await createWidget(token);
    const created = await request(app)
      .post(`/api/v1/widgets/${widget.id}/tasks`)
      .set("Authorization", `Bearer ${token}`)
      .send({ text: "Toggle me" });

    const res = await request(app)
      .put(`/api/v1/tasks/${created.body.task.id}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ done: true });

    expect(res.status).toBe(200);
    expect(res.body.task.done).toBe(true);
  });

  it("creates the next recurring task when a recurring task is marked done", async () => {
    const { token } = await createTestUser();
    const widget = await createWidget(token);
    const created = await request(app)
      .post(`/api/v1/widgets/${widget.id}/tasks`)
      .set("Authorization", `Bearer ${token}`)
      .send({
        text: "Daily review",
        dueDate: "2026-08-20T00:00:00.000Z",
        recurrence: "daily",
      });

    const res = await request(app)
      .put(`/api/v1/tasks/${created.body.task.id}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ done: true });

    expect(res.status).toBe(200);
    expect(res.body.task.done).toBe(true);

    const tasks = await prisma.task.findMany({
      where: { widgetId: widget.id },
      orderBy: { order: "asc" },
    });

    expect(tasks).toHaveLength(2);
    expect(tasks[0]).toMatchObject({
      widgetId: widget.id,
      text: "Daily review",
      done: true,
      recurrence: "daily",
      order: 0,
    });
    expect(tasks[1]).toMatchObject({
      widgetId: widget.id,
      text: "Daily review",
      done: false,
      recurrence: "daily",
      order: 1,
    });
    expect(new Date(tasks[1].dueDate).toISOString()).toBe(
      "2026-08-21T00:00:00.000Z",
    );
  });

  it("returns 404 when updating another user's task", async () => {
    const owner = await createTestUser();
    const intruder = await createTestUser();
    const widget = await createWidget(owner.token);
    const created = await request(app)
      .post(`/api/v1/widgets/${widget.id}/tasks`)
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ text: "Private" });

    const res = await request(app)
      .put(`/api/v1/tasks/${created.body.task.id}`)
      .set("Authorization", `Bearer ${intruder.token}`)
      .send({ done: true });

    expect(res.status).toBe(404);
  });
});

describe("DELETE /api/v1/tasks/:id", () => {
  it("cascade-deletes its subtasks", async () => {
    const { token } = await createTestUser();
    const widget = await createWidget(token);
    const task = await request(app)
      .post(`/api/v1/widgets/${widget.id}/tasks`)
      .set("Authorization", `Bearer ${token}`)
      .send({ text: "Parent" });
    const taskId = task.body.task.id;

    await request(app)
      .post(`/api/v1/tasks/${taskId}/subtasks`)
      .set("Authorization", `Bearer ${token}`)
      .send({ text: "Child" });

    const res = await request(app)
      .delete(`/api/v1/tasks/${taskId}`)
      .set("Authorization", `Bearer ${token}`);
    expect(res.status).toBe(200);

    const remaining = await prisma.subtask.findMany({ where: { taskId } });
    expect(remaining).toEqual([]);
  });
});

describe("subtasks", () => {
  it("adds and updates a subtask", async () => {
    const { token } = await createTestUser();
    const widget = await createWidget(token);
    const task = await request(app)
      .post(`/api/v1/widgets/${widget.id}/tasks`)
      .set("Authorization", `Bearer ${token}`)
      .send({ text: "Parent" });

    const created = await request(app)
      .post(`/api/v1/tasks/${task.body.task.id}/subtasks`)
      .set("Authorization", `Bearer ${token}`)
      .send({ text: "Buy ingredients" });

    expect(created.status).toBe(201);
    expect(created.body.subtask).toMatchObject({
      taskId: task.body.task.id,
      text: "Buy ingredients",
      done: false,
      order: 0,
    });

    const updated = await request(app)
      .put(`/api/v1/subtasks/${created.body.subtask.id}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ done: true });

    expect(updated.status).toBe(200);
    expect(updated.body.subtask.done).toBe(true);
  });

  it("returns 404 when updating another user's subtask", async () => {
    const owner = await createTestUser();
    const intruder = await createTestUser();
    const widget = await createWidget(owner.token);
    const task = await request(app)
      .post(`/api/v1/widgets/${widget.id}/tasks`)
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ text: "Parent" });
    const subtask = await request(app)
      .post(`/api/v1/tasks/${task.body.task.id}/subtasks`)
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ text: "Child" });

    const res = await request(app)
      .delete(`/api/v1/subtasks/${subtask.body.subtask.id}`)
      .set("Authorization", `Bearer ${intruder.token}`);

    expect(res.status).toBe(404);
  });
});

describe("POST /api/v1/widgets/:widgetId/tasks/reorder", () => {
  it("recalculates order for all submitted taskIds", async () => {
    const { token } = await createTestUser();
    const widget = await createWidget(token);
    const first = await request(app)
      .post(`/api/v1/widgets/${widget.id}/tasks`)
      .set("Authorization", `Bearer ${token}`)
      .send({ text: "First" });
    const second = await request(app)
      .post(`/api/v1/widgets/${widget.id}/tasks`)
      .set("Authorization", `Bearer ${token}`)
      .send({ text: "Second" });

    const res = await request(app)
      .post(`/api/v1/widgets/${widget.id}/tasks/reorder`)
      .set("Authorization", `Bearer ${token}`)
      .send({ taskIds: [second.body.task.id, first.body.task.id] });

    expect(res.status).toBe(200);
    expect(res.body.tasks[0].id).toBe(second.body.task.id);
    expect(res.body.tasks[0].order).toBe(0);
    expect(res.body.tasks[1].id).toBe(first.body.task.id);
    expect(res.body.tasks[1].order).toBe(1);
  });

  it("rejects a partial taskIds list with 400", async () => {
    const { token } = await createTestUser();
    const widget = await createWidget(token);
    await request(app)
      .post(`/api/v1/widgets/${widget.id}/tasks`)
      .set("Authorization", `Bearer ${token}`)
      .send({ text: "First" });
    await request(app)
      .post(`/api/v1/widgets/${widget.id}/tasks`)
      .set("Authorization", `Bearer ${token}`)
      .send({ text: "Second" });

    const res = await request(app)
      .post(`/api/v1/widgets/${widget.id}/tasks/reorder`)
      .set("Authorization", `Bearer ${token}`)
      .send({ taskIds: [] });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });
});

describe("POST /api/v1/widgets/:widgetId/tasks/clear-completed", () => {
  it("removes only done tasks and returns the deleted count", async () => {
    const { token } = await createTestUser();
    const widget = await createWidget(token);
    const done = await request(app)
      .post(`/api/v1/widgets/${widget.id}/tasks`)
      .set("Authorization", `Bearer ${token}`)
      .send({ text: "Done one" });
    const notDone = await request(app)
      .post(`/api/v1/widgets/${widget.id}/tasks`)
      .set("Authorization", `Bearer ${token}`)
      .send({ text: "Still open" });
    await request(app)
      .put(`/api/v1/tasks/${done.body.task.id}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ done: true });

    const res = await request(app)
      .post(`/api/v1/widgets/${widget.id}/tasks/clear-completed`)
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.deletedCount).toBe(1);

    const remaining = await prisma.task.findMany({
      where: { widgetId: widget.id },
    });
    expect(remaining).toHaveLength(1);
    expect(remaining[0].id).toBe(notDone.body.task.id);
  });
});
