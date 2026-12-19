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

async function findOwnedWidget(widgetId, userId) {
  return prisma.widget.findFirst({
    where: { id: widgetId, tile: { userId } },
    select: { id: true },
  });
}

async function listEvents(req, res, next) {
  try {
    const { widgetId } = req.params;

    const widget = await findOwnedWidget(widgetId, req.userId);
    if (!widget) {
      throw notFound("Widget not found");
    }

    const events = await prisma.calendarEvent.findMany({
      where: { widgetId },
      orderBy: { order: "asc" },
    });

    res.status(200).json({ events });
  } catch (error) {
    next(error);
  }
}

async function createEvent(req, res, next) {
  try {
    const { widgetId } = req.params;
    const { title, startAt, endAt, allDay, location, description, color, recurrence } = req.body;

    const widget = await findOwnedWidget(widgetId, req.userId);
    if (!widget) {
      throw notFound("Widget not found");
    }

    const last = await prisma.calendarEvent.findFirst({
      where: { widgetId },
      orderBy: { order: "desc" },
      select: { order: true },
    });
    const order = (last?.order ?? -1) + 1;

    const event = await prisma.calendarEvent.create({
      data: {
        widgetId,
        title,
        startAt,
        endAt,
        allDay: allDay ?? false,
        location: location ?? null,
        description: description ?? null,
        color: color ?? null,
        recurrence: recurrence ?? null,
        order,
      },
    });

    res.status(201).json({ event });
  } catch (error) {
    next(error);
  }
}

async function updateEvent(req, res, next) {
  try {
    const existing = await prisma.calendarEvent.findFirst({
      where: { id: req.params.id, widget: { tile: { userId: req.userId } } },
    });

    if (!existing) {
      throw notFound("Event not found");
    }

    const startAt = req.body.startAt ?? existing.startAt;
    const endAt = req.body.endAt ?? existing.endAt;

    if (!(new Date(endAt) > new Date(startAt))) {
      throw validationError("endAt must be after startAt");
    }

    const event = await prisma.calendarEvent.update({
      where: { id: req.params.id },
      data: req.body,
    });

    res.status(200).json({ event });
  } catch (error) {
    next(error);
  }
}

async function deleteEvent(req, res, next) {
  try {
    const existing = await prisma.calendarEvent.findFirst({
      where: { id: req.params.id, widget: { tile: { userId: req.userId } } },
      select: { id: true },
    });

    if (!existing) {
      throw notFound("Event not found");
    }

    await prisma.calendarEvent.delete({ where: { id: req.params.id } });

    res.status(200).json({ success: true });
  } catch (error) {
    next(error);
  }
}

async function reorderEvents(req, res, next) {
  try {
    const { widgetId } = req.params;
    const { eventIds } = req.body;

    const widget = await findOwnedWidget(widgetId, req.userId);
    if (!widget) {
      throw notFound("Widget not found");
    }

    const current = await prisma.calendarEvent.findMany({
      where: { widgetId },
      select: { id: true },
    });
    const currentIds = new Set(current.map((event) => event.id));
    const submittedIds = new Set(eventIds);

    const isExactMatch = currentIds.size === submittedIds.size && [...currentIds].every((id) => submittedIds.has(id));

    if (!isExactMatch) {
      throw validationError("eventIds must exactly match the widget's current events");
    }

    await prisma.$transaction(eventIds.map((id, index) => prisma.calendarEvent.update({ where: { id }, data: { order: index } })));

    const events = await prisma.calendarEvent.findMany({
      where: { widgetId },
      orderBy: { order: "asc" },
    });

    res.status(200).json({ events });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  listEvents,
  createEvent,
  updateEvent,
  deleteEvent,
  reorderEvents,
};
