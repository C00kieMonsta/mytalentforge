import { fileURLToPath } from "node:url";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { openDatabase } from "./index.js";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("Set DATABASE_URL before applying migrations.");

const { pool } = openDatabase(connectionString);
try {
  const connection = await pool.connect();
  try {
    await connection.query("select pg_advisory_lock(53023819)");
    await migrate(drizzle(connection), {
      migrationsFolder: fileURLToPath(new URL("../migrations", import.meta.url)),
    });
    console.log("TalentForge database is up to date.");
  } finally {
    connection.release(true);
  }
} finally {
  await pool.end();
}
