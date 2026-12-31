"use client";

import { EditorContent, useEditor } from "@tiptap/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ReactNode, useCallback, useEffect, useState } from "react";
import { api, messageOf, RequestError } from "@/lib/client";
import type { DocumentDetail, User } from "@/lib/documents";
import { extensions } from "@/lib/editor-schema";
import { Account } from "./account";
import { DeleteDialog } from "./delete-dialog";
import { Icon } from "./icon";
import { LeaveDialog } from "./leave-dialog";
import { ShareDialog } from "./share-dialog";
import { Toolbar } from "./toolbar";
import { type SaveState, useAutosave } from "./use-autosave";

const CHECK_EVERY = 10_000;

interface Props {
  user: User;
  initial: DocumentDetail;
  /** The document as plain HTML from the server, readable before the editor's code has loaded. */
  children: ReactNode;
}

export function DocumentEditor({ user, initial, children }: Props) {
  const router = useRouter();
  const [title, setTitle] = useState(initial.title);
  const [savedTitle, setSavedTitle] = useState(initial.title);
  const [role, setRole] = useState(initial.role);
  const [dialog, setDialog] = useState<"share" | "delete" | null>(null);
  const [message, setMessage] = useState("");
  const [noAccess, setNoAccess] = useState(false);
  const [copying, setCopying] = useState(false);
  const [leaving, setLeaving] = useState<{ go: () => void } | null>(null);
  const { state, change, flush, reset, isClean, version } = useAutosave(initial.id, initial.version);
  const canEdit = role !== "viewer" && !noAccess;

  const editor = useEditor({
    extensions,
    content: initial.content,
    editable: canEdit,
    immediatelyRender: false, // the first render happens on the server
    editorProps: { attributes: { "aria-label": "Document text", role: "textbox", "aria-multiline": "true" } },
    onUpdate: ({ editor }) => { if (editor.isEditable) change({ content: editor.getJSON() }); },
  });

  useEffect(() => { editor?.setEditable(canEdit, false); }, [editor, canEdit]);
  useEffect(() => { if (editor?.isEmpty && editor.isEditable) editor.commands.focus(); }, [editor]);
  useEffect(() => {
    const key = `notice:${initial.id}`; // left by the upload, for example "Not imported: images."
    const notice = sessionStorage.getItem(key);
    if (!notice) return;
    sessionStorage.removeItem(key);
    setMessage(notice);
  }, [initial.id]);
  useEffect(() => {
    const save = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "s") return;
      event.preventDefault();
      void flush();
    };
    window.addEventListener("keydown", save);
    return () => window.removeEventListener("keydown", save);
  }, [flush]);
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

  /** Saves first. If that is not possible the person decides, so nobody gets stuck on this page. */
  async function leave(go: () => void) {
    if (await flush()) go();
    else setLeaving({ go });
  }

  async function loadLatest() {
    try {
      show(await api<DocumentDetail>(`/api/documents/${initial.id}`));
    } catch (error) {
      if (error instanceof RequestError && error.status === 404) {
        reset(version.current);
        setNoAccess(true);
      } else setMessage(messageOf(error));
    }
  }

  async function keepCopy() {
    setCopying(true);
    try {
      const copy = { title: `${title} (my copy)`.slice(0, 120), content: editor?.getJSON() };
      const { id } = await api<{ id: string }>("/api/documents", "POST", copy);
      reset(version.current);
      router.push(`/documents/${id}`);
    } catch (error) {
      setMessage(messageOf(error));
      setCopying(false);
    }
  }

  return (
    <div className="editor-page">
      <header className="bar">
        <Link
          className="button quiet back" href="/documents" aria-label="Back to documents"
          onClick={(e) => {
            if (e.ctrlKey || e.metaKey || e.shiftKey) return; // opens another tab, this page stays
            e.preventDefault();
            void leave(() => router.push("/documents"));
          }}
        >
          <Icon name="back" /> <span>Documents</span>
        </Link>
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
        <Account user={user} leave={(go) => void leave(go)} />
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
            <button onClick={keepCopy} disabled={copying}>Save mine as a copy</button>
            <button onClick={loadLatest} disabled={copying}>Discard mine and load the latest</button>
          </div>
        )}
        {(state.kind === "retrying" || state.kind === "stopped") && (
          <div className="notice warn">
            <p>{state.message} {state.kind === "retrying" ? "Keep this page open. Trying again…" : "Your latest changes are not saved."}</p>
            {state.message.includes("Sign in") && <a className="button" href="/" target="_blank">Sign in</a>}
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

      {leaving && (
        <LeaveDialog title={title} onStay={() => setLeaving(null)} onLeave={() => { reset(version.current); leaving.go(); }} />
      )}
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
