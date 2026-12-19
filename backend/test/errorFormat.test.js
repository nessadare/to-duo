const request = require("supertest");
const app = require("../src/app");

describe("global error handler", () => {
  it("returns the standard error shape for unmatched routes", async () => {
    const res = await request(app).get("/api/v1/this-route-does-not-exist");

    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      error: {
        code: "NOT_FOUND",
        message: expect.any(String),
        details: [],
      },
    });
  });
});
