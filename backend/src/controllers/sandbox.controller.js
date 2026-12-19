const prisma = require("../lib/prisma");

function notFound() {
  const error = new Error("Sandbox item not found");
  error.status = 404;
  error.code = "NOT_FOUND";
  return error;
}

async function listSandboxItems(req, res, next) {
  try {
    const sandboxItems = await prisma.sandboxItem.findMany({
      where: { userId: req.userId },
      orderBy: { createdAt: "desc" },
    });

    res.status(200).json({ sandboxItems });
  } catch (error) {
    next(error);
  }
}

async function createSandboxItem(req, res, next) {
  try {
    const { type, text, data, tags } = req.body;

    const sandboxItem = await prisma.sandboxItem.create({
      data: {
        userId: req.userId,
        type,
        text,
        data: data ?? null,
        tags: tags ?? [],
      },
    });

    res.status(201).json({ sandboxItem });
  } catch (error) {
    next(error);
  }
}

async function updateSandboxItem(req, res, next) {
  try {
    const existing = await prisma.sandboxItem.findFirst({
      where: { id: req.params.id, userId: req.userId },
      select: { id: true },
    });

    if (!existing) {
      throw notFound();
    }

    const sandboxItem = await prisma.sandboxItem.update({
      where: { id: req.params.id },
      data: req.body,
    });

    res.status(200).json({ sandboxItem });
  } catch (error) {
    next(error);
  }
}

async function deleteSandboxItem(req, res, next) {
  try {
    const existing = await prisma.sandboxItem.findFirst({
      where: { id: req.params.id, userId: req.userId },
      select: { id: true },
    });

    if (!existing) {
      throw notFound();
    }

    await prisma.sandboxItem.delete({ where: { id: req.params.id } });

    res.status(200).json({ success: true });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  listSandboxItems,
  createSandboxItem,
  updateSandboxItem,
  deleteSandboxItem,
};
