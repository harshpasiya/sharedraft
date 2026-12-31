"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, messageOf } from "@/lib/client";
import type { User } from "@/lib/documents";
import { Avatar } from "./avatar";

export function SignIn({ users }: { users: User[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function signIn(userId: string) {
    setBusy(userId);
    setError("");
    try {
      await api("/api/session", "POST", { userId });
      router.push("/documents");
      router.refresh();
    } catch (e) {
      setError(messageOf(e));
      setBusy(null);
    }
  }

  return (
    <>
      <ul className="people">
        {users.map((user) => (
          <li key={user.id}>
            <button onClick={() => signIn(user.id)} disabled={busy !== null}>
              <Avatar name={user.name} />
              <span>
                <strong>{busy === user.id ? "Signing in…" : `Continue as ${user.name}`}</strong>
                <small>{user.email}</small>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {error && <p className="error" role="alert">{error}</p>}
    </>
  );
}
