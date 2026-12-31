import type { JSONContent } from "@tiptap/core";
import { generateJSON } from "@tiptap/html/server";
import mammoth from "mammoth";
import { Marked } from "marked";
import { cleanTitle } from "./documents";
import { extensions, validateContent } from "./editor-schema";
import { AppError } from "./errors";

export const MAX_FILE_BYTES = 2 * 1024 * 1024;

const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
// Raw HTML inside Markdown is shown as text. It is never parsed as markup.
const markdown = new Marked({ gfm: true, renderer: { html: ({ text }) => escapeHtml(text) } });

export interface ImportedFile { title: string; content: JSONContent; notice?: string }

export async function importFile(name: string, bytes: Uint8Array): Promise<ImportedFile> {
  if (bytes.byteLength === 0) throw new AppError(400, "This file is empty.");
  if (bytes.byteLength > MAX_FILE_BYTES) throw new AppError(413, "Files can be up to 2 MB.");
  const extension = name.toLowerCase().match(/\.([a-z0-9]+)$/)?.[1];
  const title = cleanTitle(name.replace(/\.[^.]+$/, "").slice(0, 120) || "Imported document");

  switch (extension) {
    case "txt":
      return { title, content: validateContent(textToDoc(decode(bytes))) };
    case "md": {
      const html = await markdown.parse(decode(bytes));
      return { title, content: htmlToDoc(html), notice: lossNotice(html) };
    }
    case "docx": {
      const html = await docxToHtml(bytes);
      return { title, content: htmlToDoc(html), notice: lossNotice(html) };
    }
    default:
      throw new AppError(415, "Choose a .txt, .md or .docx file.");
  }
}

function decode(bytes: Uint8Array): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new AppError(400, "This file is not UTF-8 text. Save it as UTF-8 and try again.");
  }
}

function textToDoc(text: string): JSONContent {
  const lines = text.replace(/\r\n?/g, "\n").replace(/\n+$/, "").split("\n");
  return {
    type: "doc",
    content: lines.map((line) =>
      line ? { type: "paragraph", content: [{ type: "text", text: line }] } : { type: "paragraph" }),
  };
}

async function docxToHtml(bytes: Uint8Array): Promise<string> {
  try {
    const result = await mammoth.convertToHtml({ buffer: Buffer.from(bytes) }, { styleMap: ["u => u"] });
    return result.value;
  } catch {
    throw new AppError(400, "This .docx file could not be read. It may be damaged or password protected.");
  }
}

function htmlToDoc(html: string): JSONContent {
  return validateContent(generateJSON(html || "<p></p>", extensions));
}

/** The editor has no images or tables, so say what was lost instead of dropping it silently. */
function lossNotice(html: string): string | undefined {
  const lost = [/<img\b/i.test(html) && "images", /<table\b/i.test(html) && "table layout"].filter(Boolean);
  return lost.length ? `Not imported: ${lost.join(" and ")}.` : undefined;
}
