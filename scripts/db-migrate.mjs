// Applies the QR Studio schema to the database in TURSO_DATABASE_URL.
//
//   npm run db:migrate
//
// Reads TURSO_DATABASE_URL and TURSO_AUTH_TOKEN from the environment, or from
// .env.local / .env when present. Every statement is idempotent: existing
// tables and rows are never dropped or changed, so it is safe to run again.
// The app also applies the same schema on its first query, so running this
// is optional; it is useful to set up or check a database before deploying.
import { createClient } from "@libsql/client";
import { MIGRATIONS, migrationStatements, SCHEMA_VERSION } from "../src/lib/server/schema.mjs";

for (const file of [".env.local", ".env"]) {
  try {
    process.loadEnvFile(file);
  } catch {
    /* optional */
  }
}

const url = process.env.TURSO_DATABASE_URL?.trim();
const authToken = process.env.TURSO_AUTH_TOKEN?.trim() || undefined;
if (!url) {
  console.error("TURSO_DATABASE_URL is not set. Add it to .env.local or the environment.");
  process.exit(1);
}

const client = createClient({ url, authToken });
try {
  await client.batch(migrationStatements(), "write");
  const applied = await client.execute("SELECT version, name, applied_at FROM schema_migrations ORDER BY version");
  const tables = await client.execute(
    "SELECT name FROM sqlite_schema WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
  );
  console.log(`Schema is at version ${SCHEMA_VERSION} (${MIGRATIONS.length} migration(s) known).`);
  for (const row of applied.rows) console.log(`  ✓ ${row.version} ${row.name}  applied ${row.applied_at}`);
  console.log(`Tables: ${tables.rows.map((r) => r.name).join(", ")}`);
} catch (err) {
  // Never print the URL's credentials or the token.
  console.error("Migration failed:", err?.code ?? "", String(err?.message ?? err).slice(0, 200));
  process.exitCode = 1;
} finally {
  client.close();
}
