const path = require("path");
const dotenv = require("dotenv");

// Unit tests need env vars app.js reads at require-time (JWT_SECRET, CLIENT_URL)
// but must not touch the database, so this stops short of the DATABASE_URL
// remap that test/setup.js does for integration tests.
dotenv.config({ path: path.join(__dirname, "..", ".env.test") });
