function normalizeTile(tile) {
  return {
    color: "#2A2A2A",
    tags: [],
    ...tile,
  };
}

export { normalizeTile };
