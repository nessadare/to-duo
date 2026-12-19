const path = require("path");
const dotenv = require("dotenv");

dotenv.config({ path: path.join(__dirname, "..", ".env.test") });

if (!process.env.DATABASE_URL_TEST) {
  throw new Error("Missing DATABASE_URL_TEST — copy backend/.env.example's test section into backend/.env.test");
}

// Prisma reads DATABASE_URL from schema.prisma; point it at the isolated test DB
// so integration tests never touch dev data.
process.env.DATABASE_URL = process.env.DATABASE_URL_TEST;
