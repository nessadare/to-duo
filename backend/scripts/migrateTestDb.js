const path = require("path");
const { execSync } = require("child_process");
const dotenv = require("dotenv");

dotenv.config({ path: path.join(__dirname, "..", ".env.test") });

if (!process.env.DATABASE_URL_TEST) {
  throw new Error("Missing DATABASE_URL_TEST — copy backend/.env.example's test section into backend/.env.test");
}

execSync("npx prisma migrate deploy", {
  stdio: "inherit",
  cwd: path.join(__dirname, ".."),
  env: { ...process.env, DATABASE_URL: process.env.DATABASE_URL_TEST },
});
