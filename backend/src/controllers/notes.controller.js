const prisma = require("../lib/prisma");

// Placeholder tint palette — real design tokens land in Micro-task 14.
const NOTE_COLORS = ["#F4B400", "#E07A5F", "#81B29A", "#3D405B", "#F2CC8F", "#457B9D"];

function randomNoteColor() {
  return NOTE_COLORS[Math.floor(Math.random() * NOTE_COLORS.length)];
}

function notFound(message) {
  const error = new Error(message);
  error.status = 404;
  error.code = "NOT_FOUND";
  return error;
}

async function findOwnedWidget(widgetId, userId) {
  return prisma.widget.findFirst({
    where: { id: widgetId, tile: { userId } },
    select: { id: true },
  });
}

async function getNote(req, res, next) {
  try {
    const { widgetId } = req.params;

    const widget = await findOwnedWidget(widgetId, req.userId);
    if (!widget) {
      throw notFound("Widget not found");
    }

    const note = await prisma.note.findUnique({ where: { widgetId } });

    res.status(200).json({ note: note ?? null });
  } catch (error) {
    next(error);
  }
}

async function upsertNote(req, res, next) {
  try {
    const { widgetId } = req.params;
    const { title, content, color } = req.body;

    const widget = await findOwnedWidget(widgetId, req.userId);
    if (!widget) {
      throw notFound("Widget not found");
    }

    const note = await prisma.note.upsert({
      where: { widgetId },
      update: req.body,
      create: {
        widgetId,
        title: title === undefined ? "Untitled" : title,
        content: content ?? null,
        color: color === undefined ? randomNoteColor() : color,
      },
    });

    res.status(200).json({ note });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getNote,
  upsertNote,
};
