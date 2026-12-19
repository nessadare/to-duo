const prisma = require("../src/lib/prisma");

async function main() {
  const user = await prisma.user.findUnique({
    where: { email: "demo@tout.local" },
    select: { id: true, email: true },
  });

  if (!user) {
    throw new Error("Demo user was not found");
  }

  const tileCount = await prisma.tile.count({ where: { userId: user.id } });
  const widgetCount = await prisma.widget.count({
    where: { tile: { userId: user.id } },
  });
  const taskCount = await prisma.task.count({
    where: { widget: { tile: { userId: user.id } } },
  });
  const subtaskCount = await prisma.subtask.count({
    where: { task: { widget: { tile: { userId: user.id } } } },
  });
  const resourceCount = await prisma.resourceItem.count({
    where: { widget: { tile: { userId: user.id } } },
  });
  const noteCount = await prisma.note.count({
    where: { widget: { tile: { userId: user.id } } },
  });
  const calendarEventCount = await prisma.calendarEvent.count({
    where: { widget: { tile: { userId: user.id } } },
  });
  const mediaCount = await prisma.mediaItem.count({
    where: { widget: { tile: { userId: user.id } } },
  });
  const sandboxCount = await prisma.sandboxItem.count({
    where: { userId: user.id },
  });

  const widgetTypeBreakdown = await prisma.widget.groupBy({
    by: ["type"],
    _count: {
      type: true,
    },
    where: { tile: { userId: user.id } },
  });

  console.log(
    JSON.stringify(
      {
        user,
        tileCount,
        widgetCount,
        taskCount,
        subtaskCount,
        resourceCount,
        noteCount,
        calendarEventCount,
        mediaCount,
        sandboxCount,
        widgetTypeBreakdown,
      },
      null,
      2,
    ),
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
