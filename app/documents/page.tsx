import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Account } from "@/components/account";
import { Brand } from "@/components/brand";
import { DocumentList } from "@/components/document-list";
import { getDb } from "@/lib/db";
import { listDocuments } from "@/lib/documents";
import { currentUser } from "@/lib/session";

export const metadata: Metadata = { title: "Documents" };

export default async function Documents() {
  const user = await currentUser();
  if (!user) redirect("/");
  const documents = await listDocuments(await getDb(), user.id);
  return (
    <>
      <header className="bar">
        <Brand />
        <span className="spacer" />
        <Account user={user} />
      </header>
      {/* Dates become strings here, the same shape the API returns. */}
      <DocumentList renderedAt={Date.now()} documents={JSON.parse(JSON.stringify(documents))} />
    </>
  );
}
