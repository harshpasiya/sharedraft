"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { api, messageOf } from "@/lib/client";
import type { DocumentSummary } from "@/lib/documents";
import { TimeAgo } from "./time-ago";

export function DocumentList({ documents }: { documents: DocumentSummary[] }) {
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<"create" | "import" | null>(null);
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);

  async function run(kind: "create" | "import", action: () => Promise<{ id: string; notice?: string }>) {
    setBusy(kind);
    setError("");
    try {
      const { id, notice } = await action();
      router.push(`/documents/${id}${notice ? `?notice=${encodeURIComponent(notice)}` : ""}`);
    } catch (e) {
      setError(messageOf(e));
      setBusy(null);
    }
  }

  const importFile = (file: File | undefined) => {
    if (!file || busy) return;
    if (file.size > 2 * 1024 * 1024) return setError("Files can be up to 2 MB.");
    const form = new FormData();
    form.set("file", file);
    void run("import", () => api("/api/import", "POST", form));
  };

  const owned = documents.filter((d) => d.role === "owner");
  const shared = documents.filter((d) => d.role !== "owner");

  return (
    <main
      className={`list ${dragging ? "dragging" : ""}`}
      onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragging(false); }}
      onDrop={(e) => { e.preventDefault(); setDragging(false); importFile(e.dataTransfer.files[0]); }}
    >
      <div className="list-head">
        <h1>Documents</h1>
        <div className="actions">
          <button onClick={() => fileInput.current?.click()} disabled={busy !== null}>
            {busy === "import" ? "Importing…" : "Import file"}
          </button>
          <button className="primary" onClick={() => run("create", () => api("/api/documents", "POST", {}))} disabled={busy !== null}>
            {busy === "create" ? "Creating…" : "New document"}
          </button>
          <input
            ref={fileInput} type="file" accept=".txt,.md,.docx" hidden aria-label="Import file"
            onChange={(e) => { importFile(e.target.files?.[0]); e.target.value = ""; }}
          />
        </div>
      </div>
      <p className="hint">Import a .txt, .md or .docx file up to 2 MB. You can also drop it on this page. It becomes a new document.</p>
      {error && <p className="error" role="alert">{error}</p>}

      <Section title="Owned by you" documents={owned} empty="You haven't created a document yet. Start a new one or import a file." />
      <Section title="Shared with you" documents={shared} empty="Nothing here yet. Documents other people share with you will appear here." />
    </main>
  );
}

function Section({ title, documents, empty }: { title: string; documents: DocumentSummary[]; empty: string }) {
  return (
    <section>
      <h2>{title}</h2>
      {documents.length === 0 ? <p className="empty">{empty}</p> : (
        <ul className="rows">
          {documents.map((d) => (
            <li key={d.id}>
              <Link href={`/documents/${d.id}`} prefetch={false}>
                <span className="row-title">{d.title}</span>
                <span className="row-meta">{describe(d)}</span>
                <TimeAgo date={d.updatedAt} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function describe(d: DocumentSummary): string {
  if (d.role !== "owner") return `${d.ownerName} · ${d.role === "editor" ? "You can edit" : "View only"}`;
  if (d.sharedWith === 0) return "Only you";
  return `Shared with ${d.sharedWith} ${d.sharedWith === 1 ? "person" : "people"}`;
}
