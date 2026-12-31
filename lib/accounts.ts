import { randomBytes, randomUUID, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import type { Db } from "./db";
import type { User } from "./documents";
import { AppError } from "./errors";

const scrypt = promisify(scryptCallback) as (password: string, salt: string, length: number) => Promise<Buffer>;

const MAX_FAILURES = 10;
const WRONG = "The email or password is not correct.";

async function hashPassword(password: string, salt = randomBytes(16).toString("hex")): Promise<string> {
  return `${salt}:${(await scrypt(password, salt, 64)).toString("hex")}`;
}

async function matches(password: string, stored: string): Promise<boolean> {
  const hash = await hashPassword(password, stored.split(":")[0]);
  return hash.length === stored.length && timingSafeEqual(Buffer.from(hash), Buffer.from(stored));
}

export const cleanEmail = (email: string) => email.trim().toLowerCase();

export async function createAccount(
  db: Db, input: { name: string; email: string; password: string },
): Promise<User> {
  const name = input.name.replace(/\s+/g, " ").trim();
  if (!name || name.length > 60) throw new AppError(400, "Enter your name, up to 60 characters.");
  if (input.password.length < 8 || input.password.length > 200) {
    throw new AppError(400, "Use a password with at least 8 characters.");
  }
  const [user] = await db.query<User>(
    `insert into users (id, name, email, password_hash) values ($1, $2, $3, $4)
     on conflict (email) do nothing returning id, name, email`,
    [randomUUID(), name, cleanEmail(input.email), await hashPassword(input.password)],
  );
  if (!user) throw new AppError(409, "An account already uses this email. Sign in instead.");
  return user;
}

/** `source` is the caller's address. Failures are counted per email and address, so nobody can lock out someone else. */
export async function checkPassword(db: Db, emailInput: string, password: string, source: string): Promise<User> {
  const email = cleanEmail(emailInput);
  const key = `${email}|${source}`;
  await db.query(`delete from login_failures where at < now() - interval '15 minutes'`);
  const [{ count }] = await db.query<{ count: number }>(
    `select count(*)::int as count from login_failures where key = $1`, [key]);
  if (count >= MAX_FAILURES) throw new AppError(429, "Too many attempts. Try again in 15 minutes.");

  const [row] = await db.query<User & { hash: string | null }>(
    `select id, name, email, password_hash as hash from users where email = $1`, [email]);
  // Hash even when there is no such account, so the response time does not reveal it.
  const correct = await matches(password, row?.hash ?? `none:${"0".repeat(128)}`);
  if (!row?.hash || !correct) {
    await db.query(`insert into login_failures (key) values ($1)`, [key]);
    throw new AppError(401, WRONG);
  }
  return { id: row.id, name: row.name, email: row.email };
}
