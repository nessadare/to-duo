const express = require("express");
const { z } = require("zod");

const { login, register } = require("../controllers/auth.controller");
const { validate } = require("../middleware/validation.middleware");

const router = express.Router();

const registerSchema = z
  .object({
    email: z.string().email().toLowerCase(),
    password: z.string().min(8),
  })
  .strict();

const loginSchema = z
  .object({
    email: z.string().email().toLowerCase(),
    password: z.string().min(1),
  })
  .strict();

router.post("/register", validate(registerSchema), register);
router.post("/login", validate(loginSchema), login);

module.exports = router;
