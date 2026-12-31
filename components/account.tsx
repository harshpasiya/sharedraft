"use client";

import { api } from "@/lib/client";
import type { User } from "@/lib/documents";
import { Avatar } from "./avatar";

/** `leave` lets the editor finish saving first. */
export function Account({ user, leave }: { user: User; leave?: (go: () => void) => void }) {
  async function signOut() {
    await api("/api/session", "DELETE").catch(() => {});
    window.location.assign("/"); // a full load, so nothing of this person stays in memory
  }

  return (
    <div className="account">
      <Avatar name={user.name} />
      <span className="account-name">{user.name}</span>
      <button className="quiet" onClick={() => (leave ? leave(signOut) : void signOut())}>Sign out</button>
    </div>
  );
}
