"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, messageOf } from "@/lib/client";

export function JoinButton({ token, name }: { token: string; name: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function open() {
    setBusy(true);
    try {
      const { id } = await api<{ id: string }>(`/api/join/${token}`, "POST");
      router.push(`/documents/${id}`);
    } catch (e) {
      setError(messageOf(e));
      setBusy(false);
    }
  }

  return (
    <>
      <button className="primary" onClick={open} disabled={busy}>{busy ? "Opening…" : "Open document"}</button>
      <p className="hint">You are signed in as {name}.</p>
      {error && <p className="error" role="alert">{error}</p>}
    </>
  );
}
