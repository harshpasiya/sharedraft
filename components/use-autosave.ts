"use client";

import type { JSONContent } from "@tiptap/core";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, messageOf, RequestError } from "@/lib/client";

export interface Draft { title?: string; content?: JSONContent }
export type SaveState =
  | { kind: "saved" } | { kind: "unsaved" } | { kind: "saving" }
  | { kind: "retrying"; message: string }  // will try again by itself
  | { kind: "conflict"; message: string }  // someone else saved first, or edit access was removed
  | { kind: "stopped"; message: string };  // needs a change from the user

const DELAY = 800;
const RETRY_DELAY = 4000;

/**
 * Saves shortly after typing stops, one request at a time. Edits made during a save go into
 * the next one. After a conflict nothing is saved until the user decides what to keep.
 */
export function useAutosave(id: string, initialVersion: number) {
  const [state, setState] = useState<SaveState>({ kind: "saved" });
  const version = useRef(initialVersion);
  const pending = useRef<Draft | null>(null);
  const running = useRef<Promise<void> | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const blocked = useRef(false);

  const flush = useCallback(async (): Promise<boolean> => {
    clearTimeout(timer.current);
    while (running.current) await running.current; // another call may start a save first
    const draft = pending.current;
    if (!draft) return true;
    if (blocked.current) return false;

    pending.current = null;
    setState({ kind: "saving" });
    let ok = false;
    running.current = (async () => {
      try {
        const saved = await api<{ version: number }>(`/api/documents/${id}`, "PATCH", { ...draft, baseVersion: version.current });
        version.current = saved.version;
        ok = true;
        setState({ kind: pending.current ? "unsaved" : "saved" });
      } catch (error) {
        pending.current = { ...draft, ...(pending.current ?? {}) }; // newer edits win
        const status = error instanceof RequestError ? error.status : 0;
        const message = messageOf(error);
        if (status === 409 || status === 403 || status === 404) {
          blocked.current = true;
          setState({ kind: "conflict", message });
        } else if (status === 0 || status >= 500) {
          setState({ kind: "retrying", message });
          timer.current = setTimeout(() => void flush(), RETRY_DELAY);
        } else {
          setState({ kind: "stopped", message });
        }
      } finally {
        running.current = null;
      }
    })();
    await running.current;
    return ok && !pending.current;
  }, [id]);

  const change = useCallback((draft: Draft) => {
    pending.current = { ...pending.current, ...draft };
    if (blocked.current) return;
    setState((s) => (s.kind === "saving" ? s : { kind: "unsaved" }));
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), DELAY);
  }, [flush]);

  /** Drops unsaved edits and continues from a version loaded from the server. */
  const reset = useCallback((newVersion: number) => {
    clearTimeout(timer.current);
    pending.current = null;
    blocked.current = false;
    version.current = newVersion;
    setState({ kind: "saved" });
  }, []);

  const isClean = useCallback(() => !pending.current && !running.current, []);

  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (isClean()) return;
      void flush();
      event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("beforeunload", warn);
      if (!isClean()) void flush(); // leaving with the browser's Back button
    };
  }, [flush, isClean]);

  return { state, change, flush, reset, isClean, version };
}
