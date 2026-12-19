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

async function listMediaItems(req, res, next) {
  try {
    const { widgetId } = req.params;

    const widget = await findOwnedWidget(widgetId, req.userId);
    if (!widget) {
      throw notFound("Widget not found");
    }

    const mediaItems = await prisma.mediaItem.findMany({
      where: { widgetId },
      orderBy: { order: "asc" },
    });

    res.status(200).json({ mediaItems });
  } catch (error) {
    next(error);
  }
}

async function createMediaItem(req, res, next) {
  try {
    const { widgetId } = req.params;
    const { title, source, caption, alt, tags } = req.body;

    const widget = await findOwnedWidget(widgetId, req.userId);
    if (!widget) {
      throw notFound("Widget not found");
    }

    const last = await prisma.mediaItem.findFirst({
      where: { widgetId },
      orderBy: { order: "desc" },
      select: { order: true },
    });
    const order = (last?.order ?? -1) + 1;

    const mediaItem = await prisma.mediaItem.create({
      data: {
        widgetId,
        title: title ?? null,
        source: source ?? null,
        caption: caption ?? null,
        alt: alt ?? null,
        tags: tags ?? [],
        order,
      },
    });

    res.status(201).json({ mediaItem });
  } catch (error) {
    next(error);
  }
}

async function updateMediaItem(req, res, next) {
  try {
    const existing = await prisma.mediaItem.findFirst({
      where: { id: req.params.id, widget: { tile: { userId: req.userId } } },
      select: { id: true },
    });

    if (!existing) {
      throw notFound("Media item not found");
    }

    const mediaItem = await prisma.mediaItem.update({
      where: { id: req.params.id },
      data: req.body,
    });

    res.status(200).json({ mediaItem });
  } catch (error) {
    next(error);
  }
}

async function deleteMediaItem(req, res, next) {
  try {
    const existing = await prisma.mediaItem.findFirst({
      where: { id: req.params.id, widget: { tile: { userId: req.userId } } },
      select: { id: true },
    });

    if (!existing) {
      throw notFound("Media item not found");
    }

    await prisma.mediaItem.delete({ where: { id: req.params.id } });

    res.status(200).json({ success: true });
  } catch (error) {
    next(error);
  }
}

async function reorderMediaItems(req, res, next) {
  try {
    const { widgetId } = req.params;
    const { mediaIds } = req.body;

    const widget = await findOwnedWidget(widgetId, req.userId);
    if (!widget) {
      throw notFound("Widget not found");
    }

    const current = await prisma.mediaItem.findMany({
      where: { widgetId },
      select: { id: true },
    });
    const currentIds = new Set(current.map((item) => item.id));
    const submittedIds = new Set(mediaIds);

    const isExactMatch = currentIds.size === submittedIds.size && [...currentIds].every((id) => submittedIds.has(id));

    if (!isExactMatch) {
      throw validationError("mediaIds must exactly match the widget's current media items");
    }

    await prisma.$transaction(mediaIds.map((id, index) => prisma.mediaItem.update({ where: { id }, data: { order: index } })));

    const mediaItems = await prisma.mediaItem.findMany({
      where: { widgetId },
      orderBy: { order: "asc" },
    });

    res.status(200).json({ mediaItems });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  listMediaItems,
  createMediaItem,
  updateMediaItem,
  deleteMediaItem,
  reorderMediaItems,
};
