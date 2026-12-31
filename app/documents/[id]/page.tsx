import { renderToReactElement } from "@tiptap/static-renderer/pm/react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { cache } from "react";
import { DocumentEditor } from "@/components/document-editor";
import { getDb } from "@/lib/db";
import { getDocument } from "@/lib/documents";
import { extensions } from "@/lib/editor-schema";
import { AppError } from "@/lib/errors";
import { currentUser } from "@/lib/session";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ notice?: string }> };

/** Returns null when the document is missing or not shared with this person. */
const load = cache(async (userId: string, id: string) =>
  getDocument(await getDb(), userId, id).catch((error) => {
    if (error instanceof AppError) return null;
    throw error;
  }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const user = await currentUser();
  const document = user && (await load(user.id, (await params).id));
  return { title: document?.title ?? "Document" };
}

export default async function DocumentPage({ params, searchParams }: Props) {
  const user = await currentUser();
  if (!user) redirect("/");
  const { id } = await params;
  const { notice } = await searchParams;
  const document = await load(user.id, id);
  if (!document) {
    return (
      <main className="message">
        <h1>You can&apos;t open this document</h1>
        <p>It may have been deleted, or it isn&apos;t shared with {user.name}. Ask the owner for access.</p>
        <Link className="button" href="/documents">Back to documents</Link>
      </main>
    );
  }
  return (
    <DocumentEditor key={id} user={user} initial={JSON.parse(JSON.stringify(document))} notice={notice?.slice(0, 200)}>
      <div className="tiptap">{renderToReactElement({ content: document.content, extensions })}</div>
    </DocumentEditor>
  );
}
