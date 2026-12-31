import { mkdirSync } from "node:fs";
import { SETUP_SQL } from "./schema";

export interface Db {
  query<T>(text: string, params?: unknown[]): Promise<T[]>;
}

/** Hosted Postgres when DATABASE_URL is set, otherwise an embedded Postgres saved in ./.data */
async function connect(): Promise<Db> {
  const url = process.env.DATABASE_URL;
  if (url) {
    const { Pool } = await import("pg");
    const pool = new Pool({ connectionString: url, max: 3 });
    // Hosted databases close idle connections. Without a listener that would stop the process.
    pool.on("error", (error) => console.error("Idle database connection closed:", error.message));
    await pool.query(SETUP_SQL);
    return { query: async (text, params) => (await pool.query(text, params)).rows };
  }
  if (process.env.VERCEL) throw new Error("DATABASE_URL is required in production.");
  const folder = process.env.DATA_DIR ?? "./.data";
  mkdirSync(folder, { recursive: true });
  return openEmbedded(`${folder}/pg`);
}

export async function openEmbedded(path?: string): Promise<Db> {
  const { PGlite } = await import("@electric-sql/pglite");
  const lite = new PGlite(path);
  await lite.exec(SETUP_SQL);
  return { query: async <T>(text: string, params?: unknown[]) => (await lite.query<T>(text, params)).rows };
}

// Kept on globalThis so hot reload does not open the same data folder twice.
const store = globalThis as unknown as { sharedraftDb?: Promise<Db> };

export function getDb(): Promise<Db> {
  store.sharedraftDb ??= connect().catch((error) => {
    store.sharedraftDb = undefined; // let the next request try again
    throw error;
  });
  return store.sharedraftDb;
}
