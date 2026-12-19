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

async function listResources(req, res, next) {
  try {
    const { widgetId } = req.params;

    const widget = await findOwnedWidget(widgetId, req.userId);
    if (!widget) {
      throw notFound("Widget not found");
    }

    const resources = await prisma.resourceItem.findMany({
      where: { widgetId },
      orderBy: { order: "asc" },
    });

    res.status(200).json({ resources });
  } catch (error) {
    next(error);
  }
}

async function createResource(req, res, next) {
  try {
    const { widgetId } = req.params;
    const { url, title, description, notes, rating, tag } = req.body;

    const widget = await findOwnedWidget(widgetId, req.userId);
    if (!widget) {
      throw notFound("Widget not found");
    }

    const last = await prisma.resourceItem.findFirst({
      where: { widgetId },
      orderBy: { order: "desc" },
      select: { order: true },
    });
    const order = (last?.order ?? -1) + 1;

    const resource = await prisma.resourceItem.create({
      data: {
        widgetId,
        url,
        title: title ?? null,
        description: description ?? null,
        notes: notes ?? null,
        rating: rating ?? null,
        tag: tag ?? null,
        order,
      },
    });

    res.status(201).json({ resource });
  } catch (error) {
    next(error);
  }
}

async function updateResource(req, res, next) {
  try {
    const existing = await prisma.resourceItem.findFirst({
      where: { id: req.params.id, widget: { tile: { userId: req.userId } } },
      select: { id: true },
    });

    if (!existing) {
      throw notFound("Resource not found");
    }

    const resource = await prisma.resourceItem.update({
      where: { id: req.params.id },
      data: req.body,
    });

    res.status(200).json({ resource });
  } catch (error) {
    next(error);
  }
}

async function deleteResource(req, res, next) {
  try {
    const existing = await prisma.resourceItem.findFirst({
      where: { id: req.params.id, widget: { tile: { userId: req.userId } } },
      select: { id: true },
    });

    if (!existing) {
      throw notFound("Resource not found");
    }

    await prisma.resourceItem.delete({ where: { id: req.params.id } });

    res.status(200).json({ success: true });
  } catch (error) {
    next(error);
  }
}

async function reorderResources(req, res, next) {
  try {
    const { widgetId } = req.params;
    const { resourceIds } = req.body;

    const widget = await findOwnedWidget(widgetId, req.userId);
    if (!widget) {
      throw notFound("Widget not found");
    }

    const current = await prisma.resourceItem.findMany({
      where: { widgetId },
      select: { id: true },
    });
    const currentIds = new Set(current.map((resource) => resource.id));
    const submittedIds = new Set(resourceIds);

    const isExactMatch = currentIds.size === submittedIds.size && [...currentIds].every((id) => submittedIds.has(id));

    if (!isExactMatch) {
      throw validationError("resourceIds must exactly match the widget's current resources");
    }

    await prisma.$transaction(
      resourceIds.map((id, index) => prisma.resourceItem.update({ where: { id }, data: { order: index } }))
    );

    const resources = await prisma.resourceItem.findMany({
      where: { widgetId },
      orderBy: { order: "asc" },
    });

    res.status(200).json({ resources });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  listResources,
  createResource,
  updateResource,
  deleteResource,
  reorderResources,
};
