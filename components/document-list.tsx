"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { api, messageOf } from "@/lib/client";
import type { DocumentSummary } from "@/lib/documents";
import { Avatar, personClass } from "./avatar";
import { TimeAgo } from "./time-ago";

let lastShown = 0;

export function DocumentList({ documents, renderedAt }: { documents: DocumentSummary[]; renderedAt: number }) {
  const router = useRouter();

  useEffect(() => {
    // The browser's Back button brings back the old list, so ask for a new one.
    if (lastShown === renderedAt) router.refresh();
    lastShown = renderedAt;
    // Newly shared documents appear when the person returns to this window.
    const refresh = () => router.refresh();
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, [renderedAt, router]);

  const fileInput = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<"create" | "import" | null>(null);
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);

  async function run(kind: "create" | "import", action: () => Promise<{ id: string; notice?: string }>) {
    setBusy(kind);
    setError("");
    try {
      const { id, notice } = await action();
      if (notice) sessionStorage.setItem(`notice:${id}`, notice);
      router.push(`/documents/${id}`);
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
            {busy === "import" ? "Uploading…" : "Upload document"}
          </button>
          <button className="primary" onClick={() => run("create", () => api("/api/documents", "POST", {}))} disabled={busy !== null}>
            {busy === "create" ? "Creating…" : "New document"}
          </button>
          <input
            ref={fileInput} type="file" accept=".txt,.md,.docx" hidden aria-label="Upload document"
            onChange={(e) => { importFile(e.target.files?.[0]); e.target.value = ""; }}
          />
        </div>
      </div>
      <p className="hint">Upload a <b>Word</b> (.docx), <b>Markdown</b> (.md) or <b>text</b> (.txt) file up to 2 MB, or drop it anywhere on this page. You can then edit and share it.</p>
      {error && <p className="error" role="alert">{error}</p>}

      <Section title="Owned by you" documents={owned} empty="You haven't created a document yet. Start a new one or upload a file." />
      <Section title="Shared with you" documents={shared} empty="Nothing here yet. Documents other people share with you will appear here." />
    </main>
  );
}

function Section({ title, documents, empty }: { title: string; documents: DocumentSummary[]; empty: string }) {
  return (
    <section>
      <h2>{title} {documents.length > 0 && <span className="count">{documents.length}</span>}</h2>
      {documents.length === 0 ? <p className="empty">{empty}</p> : (
        <ul className="cards">{documents.map((d) => <li key={d.id}><Card document={d} /></li>)}</ul>
      )}
    </section>
  );
}

function Card({ document: d }: { document: DocumentSummary }) {
  return (
    <Link href={`/documents/${d.id}`} className={`card ${personClass(d.ownerName)}`}>
      <span className="sheet" aria-hidden="true">
        {d.preview.length === 0 && <span className="line-text">Empty page</span>}
        {d.preview.map((line, i) => <span key={i} className={`line-${line.kind}`}>{line.text}</span>)}
      </span>
      <span className="card-title">{d.title}</span>
      <span className="card-meta">
        {d.role === "owner"
          ? d.sharedWith.length === 0 ? "Only you" : <>Shared with {d.sharedWith.map((name) => <Avatar key={name} name={name} />)}<span className="visually-hidden">{d.sharedWith.join(", ")}</span></>
          : <><Avatar name={d.ownerName} /> {d.ownerName}<span className="tag">{d.role === "editor" ? "Can edit" : "View only"}</span></>}
      </span>
      <TimeAgo date={d.updatedAt} />
    </Link>
  );
}
