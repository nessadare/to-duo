const prisma = require("../src/lib/prisma");

describe("database schema", () => {
  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("connects and can query real data through the User model", async () => {
    // Scoped to its own row rather than asserting the whole table is empty —
    // other integration test files share this same database and may run
    // concurrently, so "the table has nothing in it" isn't a safe assumption.
    const created = await prisma.user.create({ data: { email: "schema-probe@example.com", password: "x" } });

    const users = await prisma.user.findMany({ where: { id: created.id } });

    expect(users).toEqual([expect.objectContaining({ id: created.id, email: "schema-probe@example.com" })]);

    await prisma.user.delete({ where: { id: created.id } });
  });
});
