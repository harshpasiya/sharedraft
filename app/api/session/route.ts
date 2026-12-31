import { NextResponse } from "next/server";
import { z } from "zod";
import { readJson, route } from "@/lib/api";
import { DEMO_USERS } from "@/lib/schema";
import { endSession, startSession } from "@/lib/session";

const Body = z.object({ userId: z.enum(DEMO_USERS.map((u) => u.id)) });

export const POST = route(async (request: Request) => {
  await startSession((await readJson(request, Body)).userId);
  return NextResponse.json({ ok: true });
});

export const DELETE = route(async () => {
  await endSession();
  return NextResponse.json({ ok: true });
});
