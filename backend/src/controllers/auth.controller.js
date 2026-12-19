const bcrypt = require("bcrypt");

const prisma = require("../lib/prisma");
const { signToken } = require("../lib/jwt");

const SALT_ROUNDS = 10;

async function register(req, res, next) {
  try {
    const { email, password } = req.body;

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      const error = new Error("An account with this email already exists");
      error.status = 409;
      error.code = "EMAIL_ALREADY_EXISTS";
      throw error;
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    const user = await prisma.user.create({
      data: { email, password: passwordHash },
    });

    const token = signToken({ userId: user.id, email: user.email });

    res.status(201).json({ user: { id: user.id, email: user.email }, token });
  } catch (error) {
    next(error);
  }
}

async function login(req, res, next) {
  try {
    const { email, password } = req.body;

    const user = await prisma.user.findUnique({ where: { email } });

    // Same error for "no such user" and "wrong password" — don't let the
    // response shape reveal whether an email is registered.
    const invalidCredentials = () => {
      const error = new Error("Invalid email or password");
      error.status = 401;
      error.code = "INVALID_CREDENTIALS";
      return error;
    };

    if (!user) {
      throw invalidCredentials();
    }

    const passwordMatches = await bcrypt.compare(password, user.password);
    if (!passwordMatches) {
      throw invalidCredentials();
    }

    const token = signToken({ userId: user.id, email: user.email });

    res.status(200).json({ user: { id: user.id, email: user.email }, token });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  register,
  login,
};
