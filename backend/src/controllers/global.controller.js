const prisma = require("../lib/prisma");

const SEARCH_TAKE = 20;

// tzOffsetMinutes follows JS's Date.getTimezoneOffset() convention (UTC =
// local + offset, e.g. PDT = +420) — client sends its own live offset, so
// DST is handled automatically without a timezone database on the server.
// Defaults to 0 (UTC) when omitted or unparseable.
function todayRangeUtc(now, tzOffsetMinutes) {
  const offsetMs = tzOffsetMinutes * 60 * 1000;
  const localNow = new Date(now.getTime() - offsetMs);
  const localStart = new Date(localNow);
  localStart.setUTCHours(0, 0, 0, 0);
  const localEnd = new Date(localStart);
  localEnd.setUTCDate(localEnd.getUTCDate() + 1);

  return {
    start: new Date(localStart.getTime() + offsetMs),
    end: new Date(localEnd.getTime() + offsetMs),
  };
}

async function getTodayTasks(req, res, next) {
  try {
    const parsedOffset = Number.parseInt(req.query.tzOffsetMinutes, 10);
    const tzOffsetMinutes = Number.isFinite(parsedOffset) ? parsedOffset : 0;
    const { start, end } = todayRangeUtc(new Date(), tzOffsetMinutes);

    const tasks = await prisma.task.findMany({
      where: {
        done: false,
        dueDate: { gte: start, lt: end },
        widget: { tile: { userId: req.userId } },
      },
      orderBy: { order: "asc" },
    });

    res.status(200).json({ tasks });
  } catch (error) {
    next(error);
  }
}

async function search(req, res, next) {
  try {
    const q = (req.query.q ?? "").trim();

    if (!q) {
      res.status(200).json({ tiles: [], tasks: [], resources: [], notes: [], events: [], mediaItems: [] });
      return;
    }

    const userId = req.userId;
    const contains = { contains: q, mode: "insensitive" };
    // Every non-Tile type walks Widget -> Tile to both scope by userId and
    // surface the parent tile reference the search result needs.
    const tileRef = { select: { tile: { select: { id: true, title: true } } } };

    const [tiles, tasks, resources, notes, events, mediaItems] = await Promise.all([
      prisma.tile.findMany({
        where: { userId, title: contains },
        take: SEARCH_TAKE,
      }),
      prisma.task.findMany({
        where: { text: contains, widget: { tile: { userId } } },
        include: { widget: tileRef },
        take: SEARCH_TAKE,
      }),
      prisma.resourceItem.findMany({
        where: { OR: [{ title: contains }, { url: contains }], widget: { tile: { userId } } },
        include: { widget: tileRef },
        take: SEARCH_TAKE,
      }),
      prisma.note.findMany({
        where: { content: contains, widget: { tile: { userId } } },
        include: { widget: tileRef },
        take: SEARCH_TAKE,
      }),
      prisma.calendarEvent.findMany({
        where: { title: contains, widget: { tile: { userId } } },
        include: { widget: tileRef },
        take: SEARCH_TAKE,
      }),
      prisma.mediaItem.findMany({
        where: { title: contains, widget: { tile: { userId } } },
        include: { widget: tileRef },
        take: SEARCH_TAKE,
      }),
    ]);

    res.status(200).json({ tiles, tasks, resources, notes, events, mediaItems });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getTodayTasks,
  search,
};
