import { NextResponse } from "next/server";
import { z } from "zod";
import { readJson, route } from "@/lib/api";
import { getDb } from "@/lib/db";
import { deleteDocument, getDocument, saveDocument } from "@/lib/documents";
import { requireUser } from "@/lib/session";

type Context = { params: Promise<{ id: string }> };

const Body = z.object({
  baseVersion: z.number().int().positive(),
  title: z.string().optional(),
  content: z.unknown().optional(),
});

export const GET = route(async (_request: Request, { params }: Context) => {
  const user = await requireUser();
  return NextResponse.json(await getDocument(await getDb(), user.id, (await params).id));
});

export const PATCH = route(async (request: Request, { params }: Context) => {
  const user = await requireUser();
  const input = await readJson(request, Body);
  return NextResponse.json(await saveDocument(await getDb(), user.id, (await params).id, input));
});

export const DELETE = route(async (_request: Request, { params }: Context) => {
  const user = await requireUser();
  await deleteDocument(await getDb(), user.id, (await params).id);
  return NextResponse.json({ ok: true });
});
