const prisma = require("../src/lib/prisma");
const { clearCompleted } = require("../src/controllers/tasks.controller");

function mockRes() {
  return { status: vi.fn().mockReturnThis(), json: vi.fn() };
}

describe("clearCompleted", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("wraps the deleteMany in a transaction and returns the deleted count", async () => {
    vi.spyOn(prisma.widget, "findFirst").mockResolvedValue({ id: "widget-1" });
    vi.spyOn(prisma.task, "deleteMany").mockReturnValue(Promise.resolve({ count: 3 }));
    const transactionSpy = vi.spyOn(prisma, "$transaction").mockResolvedValue([{ count: 3 }]);

    const req = { params: { widgetId: "widget-1" }, userId: "user-1" };
    const res = mockRes();
    const next = vi.fn();

    await clearCompleted(req, res, next);

    expect(prisma.task.deleteMany).toHaveBeenCalledWith({ where: { widgetId: "widget-1", done: true } });
    expect(transactionSpy).toHaveBeenCalledTimes(1);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ deletedCount: 3 });
    expect(next).not.toHaveBeenCalled();
  });

  it("forwards to next(error) when the widget isn't owned by the requesting user", async () => {
    vi.spyOn(prisma.widget, "findFirst").mockResolvedValue(null);
    const transactionSpy = vi.spyOn(prisma, "$transaction");

    const req = { params: { widgetId: "widget-2" }, userId: "user-1" };
    const res = mockRes();
    const next = vi.fn();

    await clearCompleted(req, res, next);

    expect(transactionSpy).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ status: 404, code: "NOT_FOUND" }));
  });
});
