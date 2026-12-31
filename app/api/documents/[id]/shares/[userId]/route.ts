import { NextResponse } from "next/server";
import { route } from "@/lib/api";
import { getDb } from "@/lib/db";
import { listShares, removeShare } from "@/lib/documents";
import { requireUser } from "@/lib/session";

type Context = { params: Promise<{ id: string; userId: string }> };

export const DELETE = route(async (_request: Request, { params }: Context) => {
  const user = await requireUser();
  const db = await getDb();
  const { id, userId } = await params;
  await removeShare(db, user.id, id, userId);
  return NextResponse.json(await listShares(db, user.id, id));
});
