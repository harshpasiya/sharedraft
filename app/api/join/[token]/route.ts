import { NextResponse } from "next/server";
import { route } from "@/lib/api";
import { getDb } from "@/lib/db";
import { acceptInvitation } from "@/lib/documents";
import { requireUser } from "@/lib/session";

type Context = { params: Promise<{ token: string }> };

export const POST = route(async (_request: Request, { params }: Context) => {
  const user = await requireUser();
  return NextResponse.json({ id: await acceptInvitation(await getDb(), user.id, (await params).token) });
});
