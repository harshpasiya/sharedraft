import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { type Db, openEmbedded } from "@/lib/db";
import {
  acceptInvitation, createDocument, deleteDocument, getDocument, getInvitation, getSharing, listDocuments, listShares,
  removeShare, saveDocument, setLink, shareDocument,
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

describe("sharing with a link", () => {
  const tokenOf = async () => (await getSharing(db, "asha", id)).link!.token;

  it("gives access to whoever opens the link, with the chosen role", async () => {
    await setLink(db, "asha", id, "viewer");
    await expect(getDocument(db, "chen", id)).rejects.toMatchObject({ status: 404 });
    expect(await acceptInvitation(db, "chen", await tokenOf())).toBe(id);
    expect((await getDocument(db, "chen", id)).role).toBe("viewer");
  });

  it("stops working when it is turned off, and a new link is different", async () => {
    await setLink(db, "asha", id, "editor");
    const old = await tokenOf();
    await setLink(db, "asha", id, null);
    await expect(getInvitation(db, old)).rejects.toMatchObject({ status: 404 });
    await setLink(db, "asha", id, "editor");
    expect(await tokenOf()).not.toBe(old);
    await expect(acceptInvitation(db, "chen", old)).rejects.toMatchObject({ status: 404 });
  });

  it("does not change a role the owner gave, or the owner's own access", async () => {
    await shareDocument(db, "asha", id, "ben@sharedraft.test", "viewer");
    await setLink(db, "asha", id, "editor");
    await acceptInvitation(db, "ben", await tokenOf());
    await acceptInvitation(db, "asha", await tokenOf());
    expect((await getDocument(db, "ben", id)).role).toBe("viewer");
    expect((await getDocument(db, "asha", id)).role).toBe("owner");
    expect(await listShares(db, "asha", id)).toHaveLength(1);
  });

  it("can only be managed by the owner", async () => {
    await shareDocument(db, "asha", id, "ben@sharedraft.test", "editor");
    await expect(setLink(db, "ben", id, "editor")).rejects.toMatchObject({ status: 403 });
    await expect(getSharing(db, "ben", id)).rejects.toMatchObject({ status: 403 });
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

  it("rejects links that could run code", async () => {
    const link = (href: string) => ({
      type: "doc",
      content: [{ type: "paragraph", content: [{ type: "text", text: "x", marks: [{ type: "link", attrs: { href } }] }] }],
    });
    for (const href of ["javascript:alert(1)", " JavaScript:alert(1)", "data:text/html,x"]) {
      await expect(saveDocument(db, "asha", id, { baseVersion: 1, content: link(href) })).rejects.toMatchObject({ status: 400 });
    }
    await expect(saveDocument(db, "asha", id, { baseVersion: 1, content: link("https://example.com") })).resolves.toEqual({ version: 2 });
  });

  it("rejects blank names and content the editor cannot open", async () => {
    await expect(saveDocument(db, "asha", id, { baseVersion: 1, title: "   " })).rejects.toMatchObject({ status: 400 });
    await expect(saveDocument(db, "asha", id, { baseVersion: 1, content: { type: "script" } })).rejects.toMatchObject({ status: 400 });
    await expect(saveDocument(db, "asha", id, { baseVersion: 1, content: null })).rejects.toMatchObject({ status: 400 });
  });
});
