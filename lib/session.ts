import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { cache } from "react";
import { getDb } from "./db";
import type { User } from "./documents";
import { AppError } from "./errors";

const COOKIE = "sharedraft_session";

function secret(): string {
  const value = process.env.SESSION_SECRET;
  if (value) return value;
  if (process.env.VERCEL) throw new Error("SESSION_SECRET is required in production.");
  return "local-development-only";
}

const sign = (userId: string) => createHmac("sha256", secret()).update(userId).digest("base64url");

export async function startSession(userId: string): Promise<void> {
  (await cookies()).set(COOKIE, `${userId}.${sign(userId)}`, {
    httpOnly: true, sameSite: "lax", secure: Boolean(process.env.VERCEL), path: "/", maxAge: 60 * 60 * 24 * 7,
  });
}

export async function endSession(): Promise<void> {
  (await cookies()).delete(COOKIE);
}

/** Cached per request, because a page and its title both ask who is signed in. */
export const currentUser = cache(async (): Promise<User | null> => {
  const [userId, signature] = ((await cookies()).get(COOKIE)?.value ?? "").split(".");
  if (!userId || !signature) return null;
  const given = Buffer.from(signature);
  const expected = Buffer.from(sign(userId));
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  const [user] = await (await getDb()).query<User>(`select id, name, email from users where id = $1`, [userId]);
  return user ?? null;
});

export async function requireUser(): Promise<User> {
  const user = await currentUser();
  if (!user) throw new AppError(401, "Your session has ended. Sign in again.");
  return user;
}
