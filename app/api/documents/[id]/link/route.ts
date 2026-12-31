import { NextResponse } from "next/server";
import { z } from "zod";
import { readJson, route } from "@/lib/api";
import { getDb } from "@/lib/db";
import { getSharing, setLink } from "@/lib/documents";
import { requireUser } from "@/lib/session";

type Context = { params: Promise<{ id: string }> };

const Body = z.object({ role: z.enum(["viewer", "editor"]).nullable() });

export const PUT = route(async (request: Request, { params }: Context) => {
  const user = await requireUser();
  const { role } = await readJson(request, Body);
  const db = await getDb();
  const { id } = await params;
  await setLink(db, user.id, id, role);
  return NextResponse.json(await getSharing(db, user.id, id));
});
