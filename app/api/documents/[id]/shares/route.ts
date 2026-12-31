import { NextResponse } from "next/server";
import { z } from "zod";
import { readJson, route } from "@/lib/api";
import { getDb } from "@/lib/db";
import { listShares, shareDocument } from "@/lib/documents";
import { requireUser } from "@/lib/session";

type Context = { params: Promise<{ id: string }> };

const Body = z.object({ email: z.string().min(1), role: z.enum(["viewer", "editor"]) });

export const GET = route(async (_request: Request, { params }: Context) => {
  const user = await requireUser();
  return NextResponse.json(await listShares(await getDb(), user.id, (await params).id));
});

export const POST = route(async (request: Request, { params }: Context) => {
  const user = await requireUser();
  const { email, role } = await readJson(request, Body);
  const db = await getDb();
  const { id } = await params;
  await shareDocument(db, user.id, id, email, role);
  return NextResponse.json(await listShares(db, user.id, id));
});
