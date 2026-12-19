function normalizeNote(note) {
  return {
    content: "",
    ...note,
  };
}

export { normalizeNote };
