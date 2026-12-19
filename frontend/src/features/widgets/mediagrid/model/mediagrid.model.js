function normalizeMediaItem(item) {
  return {
    favorite: false,
    tags: [],
    ...item,
  };
}

export { normalizeMediaItem };
