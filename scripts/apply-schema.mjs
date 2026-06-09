import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import pg from "pg";

const { Client } = pg;
const __dirname = path.dirname(fileURLToPath(import.meta.url));

const databaseUrl = process.env.SUPABASE_DB_URL ?? process.env.DATABASE_URL;

if (!databaseUrl) {
  console.error(
    "Missing SUPABASE_DB_URL or DATABASE_URL.\n" +
      "Get it from Supabase Dashboard → Project Settings → Database → Connection string.",
  );
  process.exit(1);
}

const schemaPath = path.join(__dirname, "..", "supabase", "schema.sql");
const sql = await fs.readFile(schemaPath, "utf-8");

const client = new Client({
  connectionString: databaseUrl,
  ssl: { rejectUnauthorized: false },
});

try {
  await client.connect();
  await client.query(sql);
  console.log("Schema applied successfully.");
} catch (error) {
  console.error("Schema apply failed:", error.message);
  process.exit(1);
} finally {
  await client.end();
}
