import type { JSONContent } from "@tiptap/core";

export interface PreviewLine { kind: "heading" | "text" | "item"; text: string }

const MAX_LINES = 9;
const MAX_CHARS = 160;

/** The first lines of a document, small enough to send for every card in the list. */
export function previewLines(blocks: JSONContent[]): PreviewLine[] {
  const lines: PreviewLine[] = [];
  const add = (kind: PreviewLine["kind"], node: JSONContent, prefix = "") => {
    const text = plainText(node).trim().slice(0, MAX_CHARS);
    if (text && lines.length < MAX_LINES) lines.push({ kind, text: prefix + text });
  };
  for (const block of blocks) {
    if (block.type === "bulletList") block.content?.forEach((item) => add("item", item));
    else if (block.type === "orderedList") block.content?.forEach((item, i) => add("text", item, `${i + 1}. `));
    else add(block.type === "heading" ? "heading" : "text", block);
  }
  return lines;
}

function plainText(node: JSONContent): string {
  if (node.text) return node.text;
  const separator = node.content?.some((child) => child.type !== "text") ? " " : "";
  return (node.content ?? []).map(plainText).join(separator);
}
