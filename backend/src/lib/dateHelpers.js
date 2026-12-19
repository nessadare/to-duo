function toIsoUtc(date) {
  return new Date(date).toISOString();
}

module.exports = {
  toIsoUtc,
};
