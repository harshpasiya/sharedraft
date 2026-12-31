"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, messageOf } from "@/lib/client";
import { Dialog } from "./dialog";

export function DeleteDialog({ documentId, title, onClose, beforeDelete }: {
  documentId: string; title: string; onClose: () => void; beforeDelete: () => void;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function remove() {
    setBusy(true);
    try {
      await api(`/api/documents/${documentId}`, "DELETE");
      beforeDelete();
      router.push("/documents");
      router.refresh();
    } catch (e) {
      setError(messageOf(e));
      setBusy(false);
    }
  }

  return (
    <Dialog title="Delete this document?" onClose={onClose}>
      <p>“{title}” will be deleted for you and everyone it is shared with. This can&apos;t be undone.</p>
      {error && <p className="error" role="alert">{error}</p>}
      <form method="dialog" className="dialog-actions">
        <button autoFocus>Keep it</button>
        <button type="button" className="danger" onClick={remove} disabled={busy}>{busy ? "Deleting…" : "Delete"}</button>
      </form>
    </Dialog>
  );
}
