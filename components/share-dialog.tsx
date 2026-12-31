"use client";

import { type FormEvent, useEffect, useState } from "react";
import { api, messageOf } from "@/lib/client";
import type { Share, ShareRole, User } from "@/lib/documents";
import { DEMO_USERS } from "@/lib/schema";
import { Avatar } from "./avatar";
import { Dialog } from "./dialog";

export function ShareDialog({ documentId, title, owner, onClose }: {
  documentId: string; title: string; owner: User; onClose: () => void;
}) {
  const url = `/api/documents/${documentId}/shares`;
  const [shares, setShares] = useState<Share[] | null>(null);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<ShareRole>("editor");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => { api<Share[]>(url).then(setShares, (e) => setError(messageOf(e))); }, [url]);

  async function update(request: Promise<Share[]>) {
    setBusy(true);
    setError("");
    try {
      setShares(await request);
      return true;
    } catch (e) {
      setError(messageOf(e));
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function add(event: FormEvent) {
    event.preventDefault();
    if (await update(api(url, "POST", { email, role }))) setEmail("");
  }

  const suggestions = DEMO_USERS.filter((u) => u.id !== owner.id && !shares?.some((s) => s.userId === u.id));

  return (
    <Dialog title={`Share “${title}”`} onClose={onClose}>
      <form className="share-form" onSubmit={add}>
        <input type="email" required autoFocus list="people" placeholder="Email address" aria-label="Email address"
          value={email} onChange={(e) => setEmail(e.target.value)} />
        <datalist id="people">{suggestions.map((u) => <option key={u.id} value={u.email}>{u.name}</option>)}</datalist>
        <RoleSelect label="Access" value={role} onChange={setRole} />
        <button className="primary" disabled={busy}>Share</button>
      </form>
      {suggestions.length > 0 && (
        <p className="hint">Demo accounts: {suggestions.map((u) => (
          <button key={u.id} type="button" className="link" onClick={() => setEmail(u.email)}>{u.email}</button>
        ))}</p>
      )}
      {error && <p className="error" role="alert">{error}</p>}

      <h3>People with access</h3>
      <ul className="access">
        <li><Avatar name={owner.name} /><span className="who">{owner.name} (you)<small>{owner.email}</small></span><span className="muted">Owner</span></li>
        {shares?.map((s) => (
          <li key={s.userId}>
            <Avatar name={s.name} />
            <span className="who">{s.name}<small>{s.email}</small></span>
            <RoleSelect label={`Access for ${s.name}`} value={s.role} disabled={busy}
              onChange={(next) => void update(api(url, "POST", { email: s.email, role: next }))} />
            <button type="button" aria-label={`Remove ${s.name}`} disabled={busy}
              onClick={() => void update(api(`${url}/${s.userId}`, "DELETE"))}>Remove</button>
          </li>
        ))}
        {!shares && !error && <li className="muted">Loading…</li>}
      </ul>
      <form method="dialog" className="dialog-actions"><button>Done</button></form>
    </Dialog>
  );
}

function RoleSelect({ label, value, disabled, onChange }: {
  label: string; value: ShareRole; disabled?: boolean; onChange: (role: ShareRole) => void;
}) {
  return (
    <select aria-label={label} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value as ShareRole)}>
      <option value="editor">Can edit</option>
      <option value="viewer">Can view</option>
    </select>
  );
}
