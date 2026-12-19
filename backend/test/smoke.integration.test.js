describe("vitest integration runner", () => {
  it("loads .env.test and points DATABASE_URL_APP at the test database's app role", () => {
    expect(process.env.DATABASE_URL_APP).toBe(process.env.DATABASE_URL_TEST_APP);
  });
});
