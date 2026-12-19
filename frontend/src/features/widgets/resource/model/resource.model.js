function normalizeResource(resource) {
  return {
    favorite: false,
    read: false,
    ...resource,
  };
}

export { normalizeResource };
