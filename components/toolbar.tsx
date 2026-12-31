"use client";

import { type Editor, useEditorState } from "@tiptap/react";
import type { ReactNode } from "react";
import { Icon } from "./icon";

export function Toolbar({ editor }: { editor: Editor }) {
  const active = useEditorState({
    editor,
    selector: ({ editor }) => ({
      bold: editor.isActive("bold"),
      italic: editor.isActive("italic"),
      underline: editor.isActive("underline"),
      bullets: editor.isActive("bulletList"),
      numbers: editor.isActive("orderedList"),
      level: ([1, 2, 3] as const).find((level) => editor.isActive("heading", { level })) ?? 0,
      canUndo: editor.can().undo(),
      canRedo: editor.can().redo(),
    }),
  });
  const run = () => editor.chain().focus();

  return (
    <div className="toolbar" role="toolbar" aria-label="Formatting">
      <select
        aria-label="Text style" value={active.level}
        onChange={(e) => {
          const level = Number(e.target.value);
          if (level === 0) run().setParagraph().run();
          else run().setHeading({ level: level as 1 | 2 | 3 }).run();
        }}
      >
        <option value={0}>Normal text</option>
        <option value={1}>Heading 1</option>
        <option value={2}>Heading 2</option>
        <option value={3}>Heading 3</option>
      </select>
      <span className="divider" />
      <Tool label="Bold" hint="Ctrl+B" on={active.bold} act={() => run().toggleBold().run()}><b>B</b></Tool>
      <Tool label="Italic" hint="Ctrl+I" on={active.italic} act={() => run().toggleItalic().run()}><i>I</i></Tool>
      <Tool label="Underline" hint="Ctrl+U" on={active.underline} act={() => run().toggleUnderline().run()}><u>U</u></Tool>
      <span className="divider" />
      <Tool label="Bulleted list" on={active.bullets} act={() => run().toggleBulletList().run()}><Icon name="bullets" /></Tool>
      <Tool label="Numbered list" on={active.numbers} act={() => run().toggleOrderedList().run()}><Icon name="numbers" /></Tool>
      <span className="divider" />
      <Tool label="Undo" hint="Ctrl+Z" disabled={!active.canUndo} act={() => run().undo().run()}><Icon name="undo" /></Tool>
      <Tool label="Redo" hint="Ctrl+Y" disabled={!active.canRedo} act={() => run().redo().run()}><Icon name="redo" /></Tool>
    </div>
  );
}

function Tool({ label, hint, on, disabled, act, children }: {
  label: string; hint?: string; on?: boolean; disabled?: boolean; act: () => void; children: ReactNode;
}) {
  return (
    <button
      className="tool" aria-label={label} title={hint ? `${label} (${hint})` : label} aria-pressed={on} disabled={disabled}
      onMouseDown={(e) => e.preventDefault()} onClick={act} // keeps the text selected
    >
      {children}
    </button>
  );
}
