"use client";

import { type FormEvent, useEffect, useState } from "react";
import { api, messageOf } from "@/lib/client";
import type { ShareRole, Sharing, User } from "@/lib/documents";
import { DEMO_USERS, isDemo } from "@/lib/schema";
import { Avatar } from "./avatar";
import { Dialog } from "./dialog";

export function ShareDialog({ documentId, title, owner, onClose }: {
  documentId: string; title: string; owner: User; onClose: () => void;
}) {
  const url = `/api/documents/${documentId}/shares`;
  const [sharing, setSharing] = useState<Sharing | null>(null);
  const [copied, setCopied] = useState(false);
  const [showLink, setShowLink] = useState(false); // only if the browser refuses to copy
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<ShareRole>("editor");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => { api<Sharing>(url).then(setSharing, (e) => setError(messageOf(e))); }, [url]);

  async function update(request: Promise<Sharing>) {
    setBusy(true);
    setError("");
    try {
      setSharing(await request);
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

  const link = sharing?.link;
  const linkUrl = link ? `${window.location.origin}/join/${link.token}` : "";

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(linkUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setShowLink(true);
    }
  }

  // Demo people see each other as suggestions. Real accounts do not see anyone else's email.
  const suggestions = isDemo(owner.id)
    ? DEMO_USERS.filter((u) => u.id !== owner.id && !sharing?.people.some((s) => s.userId === u.id)) : [];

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
        <p className="hint">Demo people: {suggestions.map((u) => (
          <button key={u.id} type="button" className="link" onClick={() => setEmail(u.email)}>{u.email}</button>
        ))}</p>
      )}
      {error && <p className="error" role="alert">{error}</p>}

      <h3>People with access</h3>
      <ul className="access">
        <li><Avatar name={owner.name} /><span className="who">{owner.name} (you)<small>{owner.email}</small></span><span className="muted">Owner</span></li>
        {sharing?.people.map((s) => (
          <li key={s.userId}>
            <Avatar name={s.name} />
            <span className="who">{s.name}<small>{s.email}{isDemo(s.userId) && !isDemo(owner.id) && " · Demo account, anyone can open it"}</small></span>
            <RoleSelect label={`Access for ${s.name}`} value={s.role} disabled={busy}
              onChange={(next) => void update(api(url, "POST", { email: s.email, role: next }))} />
            <button type="button" aria-label={`Remove ${s.name}`} disabled={busy}
              onClick={() => void update(api(`${url}/${s.userId}`, "DELETE"))}>Remove</button>
          </li>
        ))}
        {!sharing && !error && <li className="muted">Loading…</li>}
      </ul>

      <h3>Share with a link</h3>
      <div className="link-row">
        <select aria-label="Link access" value={link?.role ?? "off"} disabled={busy || !sharing}
          onChange={(e) => void update(api(`/api/documents/${documentId}/link`, "PUT", { role: e.target.value === "off" ? null : e.target.value }))}>
          <option value="off">Link is off</option>
          <option value="viewer">Anyone with the link can view</option>
          <option value="editor">Anyone with the link can edit</option>
        </select>
        {link && <button type="button" onClick={copyLink}>{copied ? "Copied" : "Copy link"}</button>}
      </div>
      {link && showLink && <input className="link-url" readOnly aria-label="Link to copy" value={linkUrl} onFocus={(e) => e.target.select()} />}
      <p className="hint">
        {link ? "They create an account or sign in, then appear in the list above. While the link is on, someone you remove can use it to come back."
          : "Use a link for people who don't have an account yet."}
      </p>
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
