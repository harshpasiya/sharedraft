import { NextResponse } from "next/server";
import { route } from "@/lib/api";
import { getDb } from "@/lib/db";
import { createDocument } from "@/lib/documents";
import { AppError } from "@/lib/errors";
import { importFile, MAX_FILE_BYTES } from "@/lib/import-file";
import { requireUser } from "@/lib/session";

export const POST = route(async (request: Request) => {
  const user = await requireUser();
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) throw new AppError(400, "Choose a file to import.");
  if (file.size > MAX_FILE_BYTES) throw new AppError(413, "Files can be up to 2 MB.");
  const { title, content, notice } = await importFile(file.name, new Uint8Array(await file.arrayBuffer()));
  const id = await createDocument(await getDb(), user.id, { title, content });
  return NextResponse.json({ id, notice }, { status: 201 });
});
