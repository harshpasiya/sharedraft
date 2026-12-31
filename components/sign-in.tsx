"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { api, messageOf } from "@/lib/client";
import { DEMO_USERS } from "@/lib/schema";
import { Avatar } from "./avatar";

/** With `joinToken` the person goes straight to the document they were invited to. */
export function SignIn({ joinToken }: { joinToken?: string }) {
  const router = useRouter();
  const [mode, setMode] = useState<"create" | "enter">("create");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const creating = mode === "create";

  async function start(request: Promise<unknown>) {
    setBusy(true);
    setError("");
    try {
      await request;
      const joined = joinToken && (await api<{ id: string }>(`/api/join/${joinToken}`, "POST"));
      router.push(joined ? `/documents/${joined.id}` : "/documents");
      router.refresh();
    } catch (e) {
      setError(messageOf(e));
      setBusy(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void start(api(creating ? "/api/account" : "/api/session", "POST", Object.fromEntries(new FormData(event.currentTarget))));
  }

  return (
    <div className="signin">
      <div className="switch" role="group" aria-label="Account">
        <button type="button" aria-pressed={creating} onClick={() => { setMode("create"); setError(""); }}>Create account</button>
        <button type="button" aria-pressed={!creating} onClick={() => { setMode("enter"); setError(""); }}>Sign in</button>
      </div>
      <form onSubmit={submit}>
        <div className="pair">
          {creating && <label>Name<input name="name" required maxLength={60} autoComplete="name" /></label>}
          <label>Email<input name="email" type="email" required maxLength={200} autoComplete="email" /></label>
        </div>
        <label>
          Password
          <input name="password" type="password" required minLength={creating ? 8 : undefined} maxLength={200}
            autoComplete={creating ? "new-password" : "current-password"} placeholder={creating ? "At least 8 characters" : undefined} />
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="primary" disabled={busy}>{busy ? "One moment…" : creating ? "Create account" : "Sign in"}</button>
      </form>
      <div className="demo">
        <p className="hint">Only looking? Use a demo person. Anyone can open these, so keep private text out.</p>
        <div className="demo-people">
          {DEMO_USERS.map((user) => (
            <button key={user.id} type="button" disabled={busy} onClick={() => void start(api("/api/session", "POST", { demo: user.id }))}>
              <Avatar name={user.name} /> {user.name.split(" ")[0]}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
