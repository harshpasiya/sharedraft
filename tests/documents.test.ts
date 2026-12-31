import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { type Db, openEmbedded } from "@/lib/db";
import {
  createDocument, deleteDocument, getDocument, listDocuments, listShares, removeShare, saveDocument, shareDocument,
} from "@/lib/documents";

const text = (value: string, marks: string[] = []) => ({
  type: "doc",
  content: [{ type: "paragraph", content: [{ type: "text", text: value, ...(marks.length && { marks: marks.map((type) => ({ type })) }) }] }],
});

let db: Db;
let id: string;

beforeAll(async () => {
  db = await openEmbedded(); // a real Postgres, kept in memory
});

beforeEach(async () => {
  await db.query("delete from documents");
  id = await createDocument(db, "asha", { title: "Plan" });
});

describe("sharing", () => {
  it("hides a document from people without access", async () => {
    await expect(getDocument(db, "ben", id)).rejects.toMatchObject({ status: 404 });
    await expect(saveDocument(db, "ben", id, { baseVersion: 1, title: "Mine" })).rejects.toMatchObject({ status: 404 });
    expect(await listDocuments(db, "ben")).toEqual([]);
  });

  it("lets a viewer read but not change the document", async () => {
    await shareDocument(db, "asha", id, "ben@sharedraft.test", "viewer");
    expect(await getDocument(db, "ben", id)).toMatchObject({ title: "Plan", role: "viewer", ownerName: "Asha Rao" });
    await expect(saveDocument(db, "ben", id, { baseVersion: 1, title: "Mine" })).rejects.toMatchObject({ status: 403 });
  });

  it("lets an editor change the text, but not share or delete", async () => {
    await shareDocument(db, "asha", id, " BEN@sharedraft.test ", "editor");
    await saveDocument(db, "ben", id, { baseVersion: 1, content: text("From Ben") });
    expect(await getDocument(db, "asha", id)).toMatchObject({ content: text("From Ben"), updatedByName: "Ben Carter" });
    await expect(shareDocument(db, "ben", id, "chen@sharedraft.test", "viewer")).rejects.toMatchObject({ status: 403 });
    await expect(listShares(db, "ben", id)).rejects.toMatchObject({ status: 403 });
    await expect(deleteDocument(db, "ben", id)).rejects.toMatchObject({ status: 403 });
  });

  it("changes a role without adding the person twice, and removes access", async () => {
    await shareDocument(db, "asha", id, "ben@sharedraft.test", "viewer");
    await shareDocument(db, "asha", id, "ben@sharedraft.test", "editor");
    expect(await listShares(db, "asha", id)).toMatchObject([{ userId: "ben", role: "editor" }]);
    await removeShare(db, "asha", id, "ben");
    await expect(getDocument(db, "ben", id)).rejects.toMatchObject({ status: 404 });
  });

  it("separates owned and shared documents", async () => {
    await createDocument(db, "ben", { title: "Notes" });
    await shareDocument(db, "asha", id, "ben@sharedraft.test", "viewer");
    const roles = Object.fromEntries((await listDocuments(db, "ben")).map((d) => [d.title, d.role]));
    expect(roles).toEqual({ Notes: "owner", Plan: "viewer" });
  });

  it("rejects unknown people and sharing with yourself", async () => {
    await expect(shareDocument(db, "asha", id, "nobody@sharedraft.test", "viewer")).rejects.toMatchObject({ status: 404 });
    await expect(shareDocument(db, "asha", id, "asha@sharedraft.test", "viewer")).rejects.toMatchObject({ status: 400 });
  });
});

describe("saving", () => {
  it("keeps formatting", async () => {
    const content = text("Important", ["bold", "underline"]);
    await saveDocument(db, "asha", id, { baseVersion: 1, content });
    expect((await getDocument(db, "asha", id)).content).toEqual(content);
  });

  it("does not let an old copy overwrite a newer save", async () => {
    await shareDocument(db, "asha", id, "ben@sharedraft.test", "editor");
    await saveDocument(db, "ben", id, { baseVersion: 1, content: text("Ben was first") });
    await expect(saveDocument(db, "asha", id, { baseVersion: 1, content: text("Asha is late") }))
      .rejects.toMatchObject({ status: 409, message: expect.stringContaining("Ben Carter") });
    expect((await getDocument(db, "asha", id)).content).toEqual(text("Ben was first"));
  });

  it("accepts only one of two saves made at the same time", async () => {
    const results = await Promise.allSettled(
      ["one", "two"].map((t) => saveDocument(db, "asha", id, { baseVersion: 1, content: text(t) })),
    );
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect((await getDocument(db, "asha", id)).version).toBe(2);
  });

  it("rejects blank names and content the editor cannot open", async () => {
    await expect(saveDocument(db, "asha", id, { baseVersion: 1, title: "   " })).rejects.toMatchObject({ status: 400 });
    await expect(saveDocument(db, "asha", id, { baseVersion: 1, content: { type: "script" } })).rejects.toMatchObject({ status: 400 });
    await expect(saveDocument(db, "asha", id, { baseVersion: 1, content: null })).rejects.toMatchObject({ status: 400 });
  });
});
