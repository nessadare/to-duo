function getProgress(tasks) {
  if (!tasks.length) return { done: 0, total: 0, percent: 0 };
  const done = tasks.filter((t) => t.done).length;
  return {
    done,
    total: tasks.length,
    percent: Math.round((done / tasks.length) * 100),
  };
}

function sortByOrder(tasks) {
  return [...tasks].sort((a, b) => a.order - b.order);
}

const PRIORITY_CYCLE = [null, "high", "medium", "low"];

function nextPriority(current) {
  const idx = PRIORITY_CYCLE.indexOf(current);
  return PRIORITY_CYCLE[(idx + 1) % PRIORITY_CYCLE.length];
}

const RECURRENCE_CYCLE = [null, "daily", "weekly"];

function nextRecurrence(current) {
  const idx = RECURRENCE_CYCLE.indexOf(current);
  return RECURRENCE_CYCLE[(idx + 1) % RECURRENCE_CYCLE.length];
}

export { getProgress, sortByOrder, nextPriority, nextRecurrence };
