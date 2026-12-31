import { getSchema, type JSONContent } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { AppError } from "./errors";

/** One list of extensions for the browser editor, file import and server validation. */
export const extensions = [
  StarterKit.configure({
    heading: { levels: [1, 2, 3] },
    link: { openOnClick: false },
    // It adds an empty last line by itself, so a click alone would count as an edit and be saved.
    trailingNode: false,
  }),
];

export const EMPTY_DOC: JSONContent = { type: "doc", content: [{ type: "paragraph" }] };

const SAFE_LINK = /^(https?:|mailto:|tel:|\/|#|[^:]*$)/i;
const MAX_CONTENT_CHARS = 1_000_000;
const schema = getSchema(extensions);

/** Rejects content the editor could not open again. */
export function validateContent(value: unknown): JSONContent {
  if (JSON.stringify(value ?? null).length > MAX_CONTENT_CHARS) {
    throw new AppError(413, "This document is too large to save.");
  }
  try {
    const node = schema.nodeFromJSON(value);
    node.check();
    if (node.type.name !== "doc") throw new Error("Not a document");
    node.descendants(({ marks }) => {
      if (marks.some((mark) => mark.type.name === "link" && !SAFE_LINK.test(mark.attrs.href ?? ""))) {
        throw new Error("Unsafe link");
      }
    });
    return node.toJSON();
  } catch {
    throw new AppError(400, "The document content is not valid.");
  }
}
