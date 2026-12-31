import type { JSONContent } from "@tiptap/core";
import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { importFile, MAX_FILE_BYTES } from "@/lib/import-file";

const bytes = (s: string) => new TextEncoder().encode(s);
const types = (doc: JSONContent) => doc.content?.map((n) => n.type);

async function docx(body: string) {
  const zip = new JSZip();
  zip.file("[Content_Types].xml", `<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`);
  zip.file("_rels/.rels", `<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`);
  zip.file("word/document.xml", `<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}</w:body></w:document>`);
  return zip.generateAsync({ type: "uint8array" });
}

describe("importFile", () => {
  it("turns Markdown into formatted content", async () => {
    const { title, content } = await importFile("Launch plan.md", bytes("# Goal\n\nShip **today**\n\n- one\n- two\n\n1. first"));
    expect(title).toBe("Launch plan");
    expect(types(content)).toEqual(["heading", "paragraph", "bulletList", "orderedList"]);
    expect(content.content?.[1].content?.[1]).toMatchObject({ text: "today", marks: [{ type: "bold" }] });
  });

  it("keeps bold and underline from Word", async () => {
    const file = await docx(`<w:p><w:r><w:rPr><w:b/><w:u w:val="single"/></w:rPr><w:t>Signed</w:t></w:r></w:p>`);
    const { content } = await importFile("contract.docx", file);
    const marks = content.content?.[0].content?.[0].marks?.map((m) => m.type).sort();
    expect(marks).toEqual(["bold", "underline"]);
  });

  it("keeps blank lines in plain text", async () => {
    const { content } = await importFile("notes.txt", bytes("one\r\n\r\ntwo\n"));
    expect(content.content?.map((n) => n.content?.[0].text)).toEqual(["one", undefined, "two"]);
  });

  it("never turns HTML inside Markdown into markup, and drops unsafe links", async () => {
    const { content } = await importFile("x.md", bytes("<script>alert(1)</script>\n\n[click](javascript:alert(1))"));
    expect(JSON.stringify(content)).not.toContain("javascript:");
    expect(types(content)?.every((t) => t === "paragraph")).toBe(true);
  });

  it("says when images are lost", async () => {
    expect((await importFile("x.md", bytes("Hi ![logo](https://example.com/a.png)"))).notice).toContain("images");
  });

  it("explains files it cannot use", async () => {
    await expect(importFile("a.pdf", bytes("x"))).rejects.toMatchObject({ status: 415 });
    await expect(importFile("a.txt", new Uint8Array())).rejects.toMatchObject({ status: 400 });
    await expect(importFile("a.docx", bytes("not a zip"))).rejects.toMatchObject({ status: 400 });
    await expect(importFile("a.txt", new Uint8Array([0xff, 0xfe, 0x41]))).rejects.toMatchObject({ status: 400 });
    await expect(importFile("a.txt", new Uint8Array(MAX_FILE_BYTES + 1))).rejects.toMatchObject({ status: 413 });
  });
});
