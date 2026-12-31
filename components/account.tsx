"use client";

import { useRouter } from "next/navigation";
import { api } from "@/lib/client";
import type { User } from "@/lib/documents";
import { Avatar } from "./avatar";

/** `beforeLeave` lets the editor finish saving first. */
export function Account({ user, beforeLeave }: { user: User; beforeLeave?: () => Promise<boolean> }) {
  const router = useRouter();

  async function signOut() {
    if (beforeLeave && !(await beforeLeave())) return;
    await api("/api/session", "DELETE").catch(() => {});
    router.push("/");
    router.refresh();
  }

  return (
    <div className="account">
      <Avatar name={user.name} />
      <span className="account-name">{user.name}</span>
      <button className="quiet" onClick={signOut}>Switch user</button>
    </div>
  );
}
