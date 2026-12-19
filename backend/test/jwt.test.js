const jwt = require("jsonwebtoken");

const { signToken, verifyToken } = require("../src/lib/jwt");

describe("jwt utility", () => {
  it("verifies a token signed with signToken", () => {
    const token = signToken({ userId: "user-1", email: "a@test.com" });
    const payload = verifyToken(token);

    expect(payload.userId).toBe("user-1");
    expect(payload.email).toBe("a@test.com");
  });

  it("throws TokenExpiredError for an expired token", () => {
    const expired = jwt.sign({ userId: "user-1" }, process.env.JWT_SECRET, { expiresIn: -10 });

    expect(() => verifyToken(expired)).toThrow(jwt.TokenExpiredError);
  });

  it("throws JsonWebTokenError for a malformed token", () => {
    expect(() => verifyToken("not-a-real-token")).toThrow(jwt.JsonWebTokenError);
  });
});
