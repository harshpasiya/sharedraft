import { NextResponse } from "next/server";
import { z } from "zod";
import { createAccount } from "@/lib/accounts";
import { readJson, route } from "@/lib/api";
import { getDb } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { startSession } from "@/lib/session";

const Body = z.object({ name: z.string(), email: z.string().max(200), password: z.string() });

export const POST = route(async (request: Request) => {
  const input = await readJson(request, Body);
  if (!z.email().safeParse(input.email.trim()).success) throw new AppError(400, "Enter a valid email address.");
  const user = await createAccount(await getDb(), input);
  await startSession(user.id);
  return NextResponse.json({ ok: true }, { status: 201 });
});
