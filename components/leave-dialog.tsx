"use client";

import { Dialog } from "./dialog";

export function LeaveDialog({ title, onStay, onLeave }: { title: string; onStay: () => void; onLeave: () => void }) {
  return (
    <Dialog title="Leave without saving?" onClose={onStay}>
      <p>Your latest changes to “{title}” could not be saved. If you leave now, you will lose them.</p>
      <form method="dialog" className="dialog-actions">
        <button autoFocus>Stay here</button>
        <button type="button" className="danger" onClick={onLeave}>Leave without saving</button>
      </form>
    </Dialog>
  );
}
