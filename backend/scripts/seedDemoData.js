const bcrypt = require("bcrypt");
const prisma = require("../src/lib/prisma");

function dateAtOffset(days, hours, minutes = 0) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  date.setHours(hours, minutes, 0, 0);
  return date;
}

async function main() {
  const email = "demo@tout.local";
  const password = "demo1234";

  const hashedPassword = await bcrypt.hash(password, 10);

  const user = await prisma.user.upsert({
    where: { email },
    update: {
      password: hashedPassword,
    },
    create: {
      email,
      password: hashedPassword,
    },
  });

  // Keep repeated runs deterministic: wipe prior demo-owned content first.
  await prisma.sandboxItem.deleteMany({ where: { userId: user.id } });
  await prisma.tile.deleteMany({ where: { userId: user.id } });

  const tiles = [
    {
      id: "demo-tile-discrete-math",
      title: "Discrete Math",
      emoji: "∑",
      color: "#9B6BFF",
      tags: ["Study", "Deep-Work", "Today"],
      pinned: false,
      w: 2,
      h: 2,
      order: 0,
    },
    {
      id: "demo-tile-hairdressers",
      title: "Hairdressers",
      emoji: "✦",
      color: "#2A9D8F",
      tags: ["Personal", "Durham"],
      pinned: false,
      w: 1,
      h: 2,
      order: 1,
    },
    {
      id: "demo-tile-djing",
      title: "DJing",
      emoji: "◈",
      color: "#D95B78",
      tags: ["Creative", "Personal"],
      pinned: true,
      w: 1,
      h: 1,
      order: 2,
    },
    {
      id: "demo-tile-bible-study",
      title: "Bible Study",
      emoji: "◆",
      color: "#E5B143",
      tags: ["Faith", "Today"],
      pinned: false,
      w: 1,
      h: 1,
      order: 3,
    },
    {
      id: "demo-tile-french-essay",
      title: "French Essay",
      emoji: "⬡",
      color: "#6DBB57",
      tags: ["Study", "Work"],
      pinned: false,
      w: 1,
      h: 1,
      order: 4,
    },
    {
      id: "demo-tile-week-plan",
      title: "Week Plan",
      emoji: "◉",
      color: "#3B82F6",
      tags: ["Today", "Work", "Health"],
      pinned: false,
      w: 3,
      h: 1,
      order: 5,
    },
    {
      id: "demo-tile-health",
      title: "Health",
      emoji: "⟁",
      color: "#6DBB57",
      tags: ["Health", "Deep-Work"],
      pinned: false,
      w: 1,
      h: 1,
      order: 6,
    },
  ];

  for (const tile of tiles) {
    await prisma.tile.upsert({
      where: { id: tile.id },
      update: {
        userId: user.id,
        title: tile.title,
        emoji: tile.emoji,
        color: tile.color,
        tags: tile.tags,
        pinned: tile.pinned,
        w: tile.w,
        h: tile.h,
        order: tile.order,
      },
      create: {
        id: tile.id,
        userId: user.id,
        title: tile.title,
        emoji: tile.emoji,
        color: tile.color,
        tags: tile.tags,
        pinned: tile.pinned,
        w: tile.w,
        h: tile.h,
        order: tile.order,
      },
    });
  }

  const widgets = [
    {
      id: "demo-widget-discrete-tasks",
      tileId: "demo-tile-discrete-math",
      title: "Problem Sets",
      type: "task",
      order: 0,
    },
    {
      id: "demo-widget-discrete-note",
      tileId: "demo-tile-discrete-math",
      title: "Proof Notes",
      type: "note",
      order: 1,
    },
    {
      id: "demo-widget-hairdressers-resources",
      tileId: "demo-tile-hairdressers",
      title: "Durham Salons",
      type: "resource",
      order: 0,
    },
    {
      id: "demo-widget-djing-tasks",
      tileId: "demo-tile-djing",
      title: "Upcoming Tasks",
      type: "task",
      order: 0,
    },
    {
      id: "demo-widget-bible-media",
      tileId: "demo-tile-bible-study",
      title: "Memory Verses",
      type: "mediagrid",
      order: 0,
    },
    {
      id: "demo-widget-french-note",
      tileId: "demo-tile-french-essay",
      title: "Draft",
      type: "note",
      order: 0,
    },
    {
      id: "demo-widget-week-calendar",
      tileId: "demo-tile-week-plan",
      title: "This Week",
      type: "calendar",
      order: 0,
    },
    {
      id: "demo-widget-health-tasks",
      tileId: "demo-tile-health",
      title: "Daily Habits",
      type: "task",
      order: 0,
    },
  ];

  for (const widget of widgets) {
    await prisma.widget.upsert({
      where: { id: widget.id },
      update: {
        tileId: widget.tileId,
        title: widget.title,
        type: widget.type,
        order: widget.order,
      },
      create: {
        id: widget.id,
        tileId: widget.tileId,
        title: widget.title,
        type: widget.type,
        order: widget.order,
      },
    });
  }

  const tasks = [
    {
      id: "demo-task-discrete-1",
      widgetId: "demo-widget-discrete-tasks",
      text: "Complete Problem Set 4",
      done: false,
      today: true,
      priority: "high",
      dueDate: dateAtOffset(1, 17),
      recurrence: null,
      note: "Prioritize graph coloring and induction.",
      order: 0,
    },
    {
      id: "demo-task-discrete-2",
      widgetId: "demo-widget-discrete-tasks",
      text: "Review Chapter 6: Graph Coloring",
      done: true,
      today: false,
      priority: "medium",
      dueDate: dateAtOffset(-1, 20),
      recurrence: null,
      note: null,
      order: 1,
    },
    {
      id: "demo-task-discrete-3",
      widgetId: "demo-widget-discrete-tasks",
      text: "Office hours with Prof. Reif",
      done: false,
      today: false,
      priority: "low",
      dueDate: dateAtOffset(2, 14, 30),
      recurrence: "weekly",
      note: "Bring questions about recurrence relations.",
      order: 2,
    },
    {
      id: "demo-task-djing-1",
      widgetId: "demo-widget-djing-tasks",
      text: "Finish April mix for SoundCloud",
      done: false,
      today: true,
      priority: "high",
      dueDate: dateAtOffset(0, 22),
      recurrence: null,
      note: "Target 45 minutes with clean transitions.",
      order: 0,
    },
    {
      id: "demo-task-djing-2",
      widgetId: "demo-widget-djing-tasks",
      text: "Test new Pioneer DDJ settings",
      done: false,
      today: false,
      priority: "medium",
      dueDate: dateAtOffset(1, 19),
      recurrence: null,
      note: null,
      order: 1,
    },
    {
      id: "demo-task-djing-3",
      widgetId: "demo-widget-djing-tasks",
      text: "Export stem files for collab",
      done: true,
      today: false,
      priority: "low",
      dueDate: dateAtOffset(-2, 16),
      recurrence: null,
      note: null,
      order: 2,
    },
    {
      id: "demo-task-health-1",
      widgetId: "demo-widget-health-tasks",
      text: "30-minute run",
      done: false,
      today: true,
      priority: "high",
      dueDate: dateAtOffset(0, 7, 30),
      recurrence: "daily",
      note: "Zone 2 pace.",
      order: 0,
    },
    {
      id: "demo-task-health-2",
      widgetId: "demo-widget-health-tasks",
      text: "Stretching routine",
      done: true,
      today: true,
      priority: "medium",
      dueDate: dateAtOffset(0, 21),
      recurrence: "daily",
      note: null,
      order: 1,
    },
  ];

  for (const task of tasks) {
    await prisma.task.upsert({
      where: { id: task.id },
      update: {
        widgetId: task.widgetId,
        text: task.text,
        done: task.done,
        today: task.today,
        priority: task.priority,
        dueDate: task.dueDate,
        recurrence: task.recurrence,
        note: task.note,
        order: task.order,
      },
      create: task,
    });
  }

  const subtasks = [
    {
      id: "demo-subtask-discrete-1",
      taskId: "demo-task-discrete-1",
      text: "Solve questions 1-4",
      done: false,
      dueDate: dateAtOffset(1, 12),
      note: null,
      order: 0,
    },
    {
      id: "demo-subtask-discrete-2",
      taskId: "demo-task-discrete-1",
      text: "Write clean final proofs",
      done: false,
      dueDate: dateAtOffset(1, 16),
      note: "Show assumptions explicitly.",
      order: 1,
    },
    {
      id: "demo-subtask-health-1",
      taskId: "demo-task-health-1",
      text: "Warm up 5 minutes",
      done: true,
      dueDate: null,
      note: null,
      order: 0,
    },
  ];

  for (const subtask of subtasks) {
    await prisma.subtask.upsert({
      where: { id: subtask.id },
      update: {
        taskId: subtask.taskId,
        text: subtask.text,
        done: subtask.done,
        dueDate: subtask.dueDate,
        note: subtask.note,
        order: subtask.order,
      },
      create: subtask,
    });
  }

  const resources = [
    {
      id: "demo-resource-1",
      widgetId: "demo-widget-hairdressers-resources",
      url: "https://maps.google.com/?q=Kutting+Edge+Durham",
      title: "Kutting Edge",
      description: "Durham · $$",
      notes: "Ask for low taper and texture on top.",
      rating: 4,
      tag: "Favourite",
      read: true,
      favorite: true,
      order: 0,
    },
    {
      id: "demo-resource-2",
      widgetId: "demo-widget-hairdressers-resources",
      url: "https://maps.google.com/?q=Lloyds+99+Durham",
      title: "Lloyd's 99",
      description: "9th St · $",
      notes: "Good budget backup option.",
      rating: 3,
      tag: "Budget",
      read: false,
      favorite: false,
      order: 1,
    },
    {
      id: "demo-resource-3",
      widgetId: "demo-widget-hairdressers-resources",
      url: "https://maps.google.com/?q=Arrow+Studio+Durham",
      title: "Arrow Studio",
      description: "Downtown · $$$",
      notes: "Book at least 1 week ahead.",
      rating: 5,
      tag: "Premium",
      read: false,
      favorite: false,
      order: 2,
    },
  ];

  for (const resource of resources) {
    await prisma.resourceItem.upsert({
      where: { id: resource.id },
      update: {
        widgetId: resource.widgetId,
        url: resource.url,
        title: resource.title,
        description: resource.description,
        notes: resource.notes,
        rating: resource.rating,
        tag: resource.tag,
        read: resource.read,
        favorite: resource.favorite,
        order: resource.order,
      },
      create: resource,
    });
  }

  const notes = [
    {
      widgetId: "demo-widget-discrete-note",
      title: "Exam Strategy",
      content:
        "## Focus areas\n- Proof by induction\n- Graph coloring\n- Recurrence relations\n\n`Practice > memorization`",
      color: "#9B6BFF",
    },
    {
      widgetId: "demo-widget-french-note",
      title: "Thesis Draft",
      content:
        "## Argument\nLa technologie transforme l'education, mais l'equite depend de l'acces.\n\n- Intro hook\n- Counterargument\n- Conclusion with policy angle",
      color: "#6DBB57",
    },
  ];

  for (const note of notes) {
    await prisma.note.upsert({
      where: { widgetId: note.widgetId },
      update: {
        title: note.title,
        content: note.content,
        color: note.color,
      },
      create: note,
    });
  }

  const events = [
    {
      id: "demo-event-1",
      widgetId: "demo-widget-week-calendar",
      title: "Design review",
      startAt: dateAtOffset(0, 10),
      endAt: dateAtOffset(0, 11),
      allDay: false,
      location: "Room A / Zoom",
      description: "Frontend polish and interaction review.",
      color: "#D95B78",
      recurrence: null,
      order: 0,
    },
    {
      id: "demo-event-2",
      widgetId: "demo-widget-week-calendar",
      title: "Gym session",
      startAt: dateAtOffset(0, 18),
      endAt: dateAtOffset(0, 19),
      allDay: false,
      location: "Campus gym",
      description: "Leg day and mobility.",
      color: "#6DBB57",
      recurrence: "weekly",
      order: 1,
    },
    {
      id: "demo-event-3",
      widgetId: "demo-widget-week-calendar",
      title: "Essay draft checkpoint",
      startAt: dateAtOffset(1, 14),
      endAt: dateAtOffset(1, 14, 45),
      allDay: false,
      location: "Library",
      description: "Outline and first body paragraph.",
      color: "#E5B143",
      recurrence: null,
      order: 2,
    },
  ];

  for (const event of events) {
    await prisma.calendarEvent.upsert({
      where: { id: event.id },
      update: {
        widgetId: event.widgetId,
        title: event.title,
        startAt: event.startAt,
        endAt: event.endAt,
        allDay: event.allDay,
        location: event.location,
        description: event.description,
        color: event.color,
        recurrence: event.recurrence,
        order: event.order,
      },
      create: event,
    });
  }

  const mediaItems = [
    {
      id: "demo-media-1",
      widgetId: "demo-widget-bible-media",
      title: "Micah 6:8",
      source:
        "https://images.unsplash.com/photo-1455885666463-6c3f1645d8b5?w=1200",
      caption: "Act justly, love mercy, walk humbly.",
      alt: "Open bible on a table",
      tags: ["verse", "reflection"],
      favorite: true,
      order: 0,
    },
    {
      id: "demo-media-2",
      widgetId: "demo-widget-bible-media",
      title: "Psalm 46:10",
      source:
        "https://images.unsplash.com/photo-1508025690966-2a9a1957da8e?w=1200",
      caption: "Be still, and know that I am God.",
      alt: "Sunlight through trees",
      tags: ["calm", "verse"],
      favorite: false,
      order: 1,
    },
    {
      id: "demo-media-3",
      widgetId: "demo-widget-bible-media",
      title: "Prayer prompt",
      source:
        "https://images.unsplash.com/photo-1490730141103-6cac27aaab94?w=1200",
      caption: "What am I grateful for this week?",
      alt: "Notebook and coffee on desk",
      tags: ["journal"],
      favorite: false,
      order: 2,
    },
  ];

  for (const media of mediaItems) {
    await prisma.mediaItem.upsert({
      where: { id: media.id },
      update: {
        widgetId: media.widgetId,
        title: media.title,
        source: media.source,
        caption: media.caption,
        alt: media.alt,
        tags: media.tags,
        favorite: media.favorite,
        order: media.order,
      },
      create: media,
    });
  }

  const now = new Date();
  const oneHourFromNow = new Date(Date.now() + 60 * 60 * 1000);

  const sandboxItems = [
    {
      id: "demo-sandbox-note",
      userId: user.id,
      type: "note",
      text: "Project Roadmap & Brainstorm",
      tags: ["Work", "Planning"],
      data: {
        content:
          "# Roadmap\n- [x] Initial design\n- [ ] Sprint review\n\n> Focus on core user flow first.",
        color: "#6366F1",
      },
    },
    {
      id: "demo-sandbox-task",
      userId: user.id,
      type: "task",
      text: "Finalize API documentation",
      tags: ["Work", "Today"],
      data: {
        priority: "high",
        dueDate: now.toISOString(),
        recurrence: "weekly",
        note: "Review with the team before publishing.",
      },
    },
    {
      id: "demo-sandbox-resource",
      userId: user.id,
      type: "resource",
      text: "TanStack Query Guides",
      tags: ["Docs"],
      data: {
        url: "https://tanstack.com/query/latest",
        title: "TanStack Query Docs",
        tag: "Docs",
      },
    },
    {
      id: "demo-sandbox-calendar",
      userId: user.id,
      type: "calendar",
      text: "Design Sync & Demo",
      tags: ["Work", "Meeting"],
      data: {
        title: "Design Sync & Demo",
        startAt: now.toISOString(),
        endAt: oneHourFromNow.toISOString(),
        allDay: false,
        location: "Room 302",
      },
    },
    {
      id: "demo-sandbox-mediagrid",
      userId: user.id,
      type: "mediagrid",
      text: "Architecture Diagrams",
      tags: ["Work", "Visual"],
      data: {
        source: "https://placehold.co/600x400",
        items: [
          {
            id: "m1",
            title: "System Overview",
            url: "https://placehold.co/600x400",
          },
        ],
      },
    },
  ];

  for (const item of sandboxItems) {
    await prisma.sandboxItem.upsert({
      where: { id: item.id },
      update: {
        userId: item.userId,
        type: item.type,
        text: item.text,
        tags: item.tags,
        data: item.data,
      },
      create: item,
    });
  }

  console.log(
    "Seeded demo user and comprehensive demo dataset for demo@tout.local / demo1234",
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
