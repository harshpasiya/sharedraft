"use client";

import { EditorContent, useEditor } from "@tiptap/react";
import { useRouter } from "next/navigation";
import { type ReactNode, useCallback, useEffect, useState } from "react";
import { api, messageOf, RequestError } from "@/lib/client";
import type { DocumentDetail, User } from "@/lib/documents";
import { extensions } from "@/lib/editor-schema";
import { Account } from "./account";
import { DeleteDialog } from "./delete-dialog";
import { Icon } from "./icon";
import { ShareDialog } from "./share-dialog";
import { Toolbar } from "./toolbar";
import { type SaveState, useAutosave } from "./use-autosave";

const CHECK_EVERY = 10_000;

interface Props {
  user: User;
  initial: DocumentDetail;
  notice?: string;
  /** The document as plain HTML from the server, readable before the editor's code has loaded. */
  children: ReactNode;
}

export function DocumentEditor({ user, initial, notice, children }: Props) {
  const router = useRouter();
  const [title, setTitle] = useState(initial.title);
  const [savedTitle, setSavedTitle] = useState(initial.title);
  const [role, setRole] = useState(initial.role);
  const [dialog, setDialog] = useState<"share" | "delete" | null>(null);
  const [message, setMessage] = useState(notice ?? "");
  const [noAccess, setNoAccess] = useState(false);
  const { state, change, flush, reset, isClean, version } = useAutosave(initial.id, initial.version);
  const canEdit = role !== "viewer" && !noAccess;

  const editor = useEditor({
    extensions,
    content: initial.content,
    editable: canEdit,
    immediatelyRender: false, // the first render happens on the server
    editorProps: { attributes: { "aria-label": "Document text", role: "textbox", "aria-multiline": "true" } },
    onUpdate: ({ editor }) => change({ content: editor.getJSON() }),
  });

  useEffect(() => { editor?.setEditable(canEdit, false); }, [editor, canEdit]);
  useEffect(() => { if (editor?.isEmpty && editor.isEditable) editor.commands.focus(); }, [editor]);
  useEffect(() => { document.title = `${savedTitle} · Sharedraft`; }, [savedTitle]);

  const show = useCallback((doc: DocumentDetail) => {
    // Kept out of the undo history, so Undo cannot bring back text someone else replaced.
    editor?.chain().setMeta("addToHistory", false).setContent(doc.content, { emitUpdate: false }).run();
    setTitle(doc.title);
    setSavedTitle(doc.title);
    setRole(doc.role);
    reset(doc.version);
  }, [editor, reset]);

  // Not live typing: picks up saved changes from other people while this page is open.
  useEffect(() => {
    if (!editor || noAccess) return;
    let stopped = false;
    const check = async () => {
      const renaming = document.activeElement?.id === "document-title";
      if (document.hidden || renaming || !isClean()) return;
      try {
        const latest = await api<DocumentDetail>(`/api/documents/${initial.id}`);
        if (stopped || !isClean()) return;
        setRole(latest.role);
        if (latest.version > version.current) {
          show(latest);
          setMessage(`Updated with changes from ${latest.updatedBy === user.id ? "your other tab" : latest.updatedByName}.`);
        }
      } catch (error) {
        if (!stopped && error instanceof RequestError && error.status === 404) setNoAccess(true);
      }
    };
    const interval = setInterval(check, CHECK_EVERY);
    window.addEventListener("focus", check);
    return () => { stopped = true; clearInterval(interval); window.removeEventListener("focus", check); };
  }, [editor, initial.id, isClean, noAccess, show, user.id, version]);

  function renamed() {
    const clean = title.replace(/\s+/g, " ").trim();
    setTitle(clean || savedTitle);
    if (!clean || clean === savedTitle) return;
    setSavedTitle(clean);
    change({ title: clean });
  }

  async function goBack() {
    if (!(await flush())) return; // the notice explains what is not saved
    router.push("/documents");
    router.refresh();
  }

  async function loadLatest() {
    try {
      show(await api<DocumentDetail>(`/api/documents/${initial.id}`));
    } catch (error) {
      setMessage(messageOf(error));
    }
  }

  async function keepCopy() {
    try {
      const copy = { title: `${title} (my copy)`.slice(0, 120), content: editor?.getJSON() };
      const { id } = await api<{ id: string }>("/api/documents", "POST", copy);
      reset(version.current);
      router.push(`/documents/${id}`);
    } catch (error) {
      setMessage(messageOf(error));
    }
  }

  return (
    <div className="editor-page">
      <header className="bar">
        <button className="quiet back" aria-label="Back to documents" onClick={goBack}><Icon name="back" /> <span>Documents</span></button>
        <input
          id="document-title" className="title" aria-label="Document name" value={title} maxLength={120} readOnly={!canEdit}
          onChange={(e) => setTitle(e.target.value)} onBlur={renamed}
          onKeyDown={(e) => {
            if (e.key === "Enter") { e.currentTarget.blur(); editor?.commands.focus(); }
            if (e.key === "Escape") setTitle(savedTitle);
          }}
        />
        <Status state={state} canEdit={canEdit} />
        <span className="spacer" />
        {role === "owner" && (
          <>
            <button className="quiet" onClick={() => setDialog("delete")}>Delete</button>
            <button className="primary" onClick={() => setDialog("share")}>Share</button>
          </>
        )}
        <Account user={user} beforeLeave={flush} />
      </header>

      {canEdit && (editor ? <Toolbar editor={editor} /> : <div className="toolbar" />)}

      <div className="notices" aria-live="polite">
        {role !== "owner" && !noAccess && (
          <p className="notice">{initial.ownerName} shared this with you. {canEdit ? "You can edit it." : "You can view it, but not edit it."}</p>
        )}
        {noAccess && <p className="notice warn">You no longer have access to this document. New changes won&apos;t be saved.</p>}
        {state.kind === "conflict" && (
          <div className="notice warn">
            <p>{state.message} Your latest changes are not saved.</p>
            <button onClick={keepCopy}>Save mine as a copy</button>
            <button onClick={loadLatest}>Discard mine and load the latest</button>
          </div>
        )}
        {(state.kind === "retrying" || state.kind === "stopped") && (
          <div className="notice warn">
            <p>{state.message} {state.kind === "retrying" ? "Keep this page open. Trying again…" : "Your latest changes are not saved."}</p>
            <button onClick={() => void flush()}>Try now</button>
          </div>
        )}
        {message && (
          <div className="notice">
            <p>{message}</p>
            <button className="link" onClick={() => setMessage("")}>Dismiss</button>
          </div>
        )}
      </div>

      <main className="paper">{editor ? <EditorContent editor={editor} /> : children}</main>

      {dialog === "share" && <ShareDialog documentId={initial.id} title={title} owner={user} onClose={() => setDialog(null)} />}
      {dialog === "delete" && (
        <DeleteDialog documentId={initial.id} title={title} onClose={() => setDialog(null)} beforeDelete={() => reset(version.current)} />
      )}
    </div>
  );
}

function Status({ state, canEdit }: { state: SaveState; canEdit: boolean }) {
  if (!canEdit) return <span className="status">View only</span>;
  const label = { saved: "Saved", unsaved: "Unsaved changes", saving: "Saving…", retrying: "Not saved", conflict: "Not saved", stopped: "Not saved" }[state.kind];
  return <span className={`status ${label === "Not saved" ? "bad" : ""}`} role="status">{label}</span>;
}
