import { NextResponse } from "next/server";
import { z } from "zod";
import { readJson, route } from "@/lib/api";
import { getDb } from "@/lib/db";
import { createDocument } from "@/lib/documents";
import { requireUser } from "@/lib/session";

const Body = z.object({ title: z.string().optional(), content: z.unknown().optional() });

export const POST = route(async (request: Request) => {
  const user = await requireUser();
  const id = await createDocument(await getDb(), user.id, await readJson(request, Body));
  return NextResponse.json({ id }, { status: 201 });
});
