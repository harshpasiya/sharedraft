import { expect, it } from "vitest";
import { importFile } from "@/lib/import-file";
import { previewLines } from "@/lib/preview";

it("shows the first lines of a document, without empty ones", async () => {
  const file = new TextEncoder().encode("# Plan\n\nShip **to**day\n\n- one\n\n1. two");
  const { content } = await importFile("plan.md", file);
  expect(previewLines([{ type: "paragraph" }, ...content.content!])).toEqual([
    { kind: "heading", text: "Plan" },
    { kind: "text", text: "Ship today" },
    { kind: "item", text: "one" },
    { kind: "text", text: "1. two" },
  ]);
});

it("keeps long documents short", () => {
  const long = { type: "paragraph", content: [{ type: "text", text: "word ".repeat(5000) }] };
  const lines = previewLines(Array(50).fill(long));
  expect(lines).toHaveLength(9);
  expect(lines[0].text.length).toBeLessThanOrEqual(160);
});
