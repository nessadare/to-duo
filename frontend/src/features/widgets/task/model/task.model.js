function normalizeTask(task) {
  return {
    done: false,
    today: false,
    ...task,
  };
}

export { normalizeTask };
