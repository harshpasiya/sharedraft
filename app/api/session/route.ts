import { NextResponse } from "next/server";
import { z } from "zod";
import { checkPassword } from "@/lib/accounts";
import { readJson, route } from "@/lib/api";
import { getDb } from "@/lib/db";
import { DEMO_USERS } from "@/lib/schema";
import { endSession, startSession } from "@/lib/session";

const Body = z.union([
  z.object({ demo: z.enum(DEMO_USERS.map((u) => u.id)) }),
  z.object({ email: z.string().max(200), password: z.string().max(200) }),
]);

export const POST = route(async (request: Request) => {
  const input = await readJson(request, Body);
  if ("demo" in input) {
    await startSession(input.demo);
  } else {
    const source = request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
    const user = await checkPassword(await getDb(), input.email, input.password, source);
    await startSession(user.id);
  }
  return NextResponse.json({ ok: true });
});

export const DELETE = route(async () => {
  await endSession();
  return NextResponse.json({ ok: true });
});
