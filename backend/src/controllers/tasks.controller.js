const prisma = require("../lib/prisma");

function notFound(message) {
  const error = new Error(message);
  error.status = 404;
  error.code = "NOT_FOUND";
  return error;
}

function validationError(message) {
  const error = new Error(message);
  error.status = 400;
  error.code = "VALIDATION_ERROR";
  return error;
}

function addDays(dateValue, days) {
  const base = dateValue ? new Date(dateValue) : new Date();
  if (Number.isNaN(base.getTime())) {
    return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  }

  const next = new Date(base);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

async function findOwnedWidget(widgetId, userId) {
  return prisma.widget.findFirst({
    where: { id: widgetId, tile: { userId } },
    select: { id: true },
  });
}

async function listTasks(req, res, next) {
  try {
    const { widgetId } = req.params;

    const widget = await findOwnedWidget(widgetId, req.userId);
    if (!widget) {
      throw notFound("Widget not found");
    }

    const tasks = await prisma.task.findMany({
      where: { widgetId },
      orderBy: { order: "asc" },
      include: { subtasks: { orderBy: { order: "asc" } } },
    });

    res.status(200).json({ tasks });
  } catch (error) {
    next(error);
  }
}

async function createTask(req, res, next) {
  try {
    const { widgetId } = req.params;
    const { text, today, priority, dueDate, recurrence, note } = req.body;

    const widget = await findOwnedWidget(widgetId, req.userId);
    if (!widget) {
      throw notFound("Widget not found");
    }

    const last = await prisma.task.findFirst({
      where: { widgetId },
      orderBy: { order: "desc" },
      select: { order: true },
    });
    const order = (last?.order ?? -1) + 1;

    const task = await prisma.task.create({
      data: {
        widgetId,
        text,
        priority: priority ?? null,
        dueDate: dueDate ?? null,
        recurrence: recurrence ?? null,
        note: note ?? null,
        today: today ?? true,
        order,
      },
    });

    res.status(201).json({ task });
  } catch (error) {
    next(error);
  }
}

async function updateTask(req, res, next) {
  try {
    const existing = await prisma.task.findFirst({
      where: { id: req.params.id, widget: { tile: { userId: req.userId } } },
      select: {
        id: true,
        widgetId: true,
        text: true,
        done: true,
        today: true,
        priority: true,
        dueDate: true,
        recurrence: true,
        note: true,
      },
    });

    if (!existing) {
      throw notFound("Task not found");
    }

    const shouldCreateNextTask =
      req.body.done === true &&
      existing.recurrence &&
      ["daily", "weekly"].includes(existing.recurrence);

    if (shouldCreateNextTask) {
      const nextDueDate = addDays(
        existing.dueDate,
        existing.recurrence === "daily" ? 1 : 7,
      );

      const maxOrderTask = await prisma.task.findFirst({
        where: { widgetId: existing.widgetId },
        orderBy: { order: "desc" },
        select: { order: true },
      });
      const nextOrder = (maxOrderTask?.order ?? -1) + 1;

      const [updatedTask, nextTask] = await prisma.$transaction(async (tx) => {
        const task = await tx.task.update({
          where: { id: existing.id },
          data: { ...req.body, done: true },
        });

        const created = await tx.task.create({
          data: {
            widgetId: existing.widgetId,
            text: existing.text,
            done: false,
            today: existing.today ?? true,
            priority: existing.priority ?? null,
            dueDate: nextDueDate,
            recurrence: existing.recurrence,
            note: existing.note ?? null,
            order: nextOrder,
          },
        });

        return [task, created];
      });

      res.status(200).json({ task: updatedTask, nextTask });
      return;
    }

    const task = await prisma.task.update({
      where: { id: req.params.id },
      data: req.body,
    });

    res.status(200).json({ task });
  } catch (error) {
    next(error);
  }
}

async function deleteTask(req, res, next) {
  try {
    const existing = await prisma.task.findFirst({
      where: { id: req.params.id, widget: { tile: { userId: req.userId } } },
      select: { id: true },
    });

    if (!existing) {
      throw notFound("Task not found");
    }

    await prisma.task.delete({ where: { id: req.params.id } });

    res.status(200).json({ success: true });
  } catch (error) {
    next(error);
  }
}

async function reorderTasks(req, res, next) {
  try {
    const { widgetId } = req.params;
    const { taskIds } = req.body;

    const widget = await findOwnedWidget(widgetId, req.userId);
    if (!widget) {
      throw notFound("Widget not found");
    }

    const current = await prisma.task.findMany({
      where: { widgetId },
      select: { id: true },
    });
    const currentIds = new Set(current.map((task) => task.id));
    const submittedIds = new Set(taskIds);

    const isExactMatch =
      currentIds.size === submittedIds.size &&
      [...currentIds].every((id) => submittedIds.has(id));

    if (!isExactMatch) {
      throw validationError(
        "taskIds must exactly match the widget's current tasks",
      );
    }

    await prisma.$transaction(
      taskIds.map((id, index) =>
        prisma.task.update({ where: { id }, data: { order: index } }),
      ),
    );

    const tasks = await prisma.task.findMany({
      where: { widgetId },
      orderBy: { order: "asc" },
    });

    res.status(200).json({ tasks });
  } catch (error) {
    next(error);
  }
}

async function clearCompleted(req, res, next) {
  try {
    const { widgetId } = req.params;

    const widget = await findOwnedWidget(widgetId, req.userId);
    if (!widget) {
      throw notFound("Widget not found");
    }

    const [{ count }] = await prisma.$transaction([
      prisma.task.deleteMany({ where: { widgetId, done: true } }),
    ]);

    res.status(200).json({ deletedCount: count });
  } catch (error) {
    next(error);
  }
}

async function createSubtask(req, res, next) {
  try {
    const { id: taskId } = req.params;
    const { text, dueDate, note } = req.body;

    const task = await prisma.task.findFirst({
      where: { id: taskId, widget: { tile: { userId: req.userId } } },
      select: { id: true },
    });

    if (!task) {
      throw notFound("Task not found");
    }

    const last = await prisma.subtask.findFirst({
      where: { taskId },
      orderBy: { order: "desc" },
      select: { order: true },
    });
    const order = (last?.order ?? -1) + 1;

    const subtask = await prisma.subtask.create({
      data: {
        taskId,
        text,
        dueDate: dueDate ?? null,
        note: note ?? null,
        order,
      },
    });

    res.status(201).json({ subtask });
  } catch (error) {
    next(error);
  }
}

async function updateSubtask(req, res, next) {
  try {
    const existing = await prisma.subtask.findFirst({
      where: {
        id: req.params.id,
        task: { widget: { tile: { userId: req.userId } } },
      },
      select: { id: true },
    });

    if (!existing) {
      throw notFound("Subtask not found");
    }

    const subtask = await prisma.subtask.update({
      where: { id: req.params.id },
      data: req.body,
    });

    res.status(200).json({ subtask });
  } catch (error) {
    next(error);
  }
}

async function deleteSubtask(req, res, next) {
  try {
    const existing = await prisma.subtask.findFirst({
      where: {
        id: req.params.id,
        task: { widget: { tile: { userId: req.userId } } },
      },
      select: { id: true },
    });

    if (!existing) {
      throw notFound("Subtask not found");
    }

    await prisma.subtask.delete({ where: { id: req.params.id } });

    res.status(200).json({ success: true });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  listTasks,
  createTask,
  updateTask,
  deleteTask,
  reorderTasks,
  clearCompleted,
  createSubtask,
  updateSubtask,
  deleteSubtask,
};
