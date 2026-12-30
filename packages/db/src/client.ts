import { drizzle } from "drizzle-orm/node-postgres";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import pg from "pg";

/** Any Drizzle Postgres database, including a transaction or the in-memory one used in tests. */
export type Database = PgDatabase<PgQueryResultHKT, Record<string, never>>;

export function createDb(connectionString: string): { db: Database; pool: pg.Pool } {
  const pool = new pg.Pool({
    connectionString,
    // Neon has to wake up after a quiet spell, and a distant region adds seconds to a new connection.
    connectionTimeoutMillis: 15_000,
  });
  // Without a listener, a dropped idle connection would crash the process.
  pool.on("error", (error) => console.error("Postgres pool error:", error.message));
  return { db: drizzle(pool), pool };
}
