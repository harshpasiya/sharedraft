import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { checkPassword, createAccount } from "@/lib/accounts";
import { type Db, openEmbedded } from "@/lib/db";
import { createDocument, getDocument, shareDocument } from "@/lib/documents";

const maya = { name: "Maya Shah", email: "Maya@Example.com ", password: "correct horse" };
let db: Db;

beforeAll(async () => {
  db = await openEmbedded();
});

beforeEach(async () => {
  await db.query("delete from documents");
  await db.query("delete from login_failures");
  await db.query("delete from users where password_hash is not null");
});

describe("accounts", () => {
  it("lets a new person sign up, sign in and receive a shared document", async () => {
    const created = await createAccount(db, maya);
    const user = await checkPassword(db, "maya@example.com", maya.password, "ip");
    expect(user).toEqual({ id: created.id, name: "Maya Shah", email: "maya@example.com" });

    const id = await createDocument(db, "asha", { title: "Plan" });
    await shareDocument(db, "asha", id, "maya@example.com", "editor");
    expect((await getDocument(db, user.id, id)).role).toBe("editor");
  });

  it("never stores the password itself", async () => {
    await createAccount(db, maya);
    const [row] = await db.query<{ hash: string }>("select password_hash as hash from users where email = 'maya@example.com'");
    expect(row.hash).not.toContain(maya.password);
  });

  it("allows one account per email", async () => {
    await createAccount(db, maya);
    await expect(createAccount(db, { ...maya, email: "maya@example.com" })).rejects.toMatchObject({ status: 409 });
    await expect(createAccount(db, { ...maya, email: "asha@sharedraft.test" })).rejects.toMatchObject({ status: 409 });
  });

  it("gives the same answer for a wrong password and an unknown email", async () => {
    await createAccount(db, maya);
    const wrong = await checkPassword(db, maya.email, "nope nope", "ip").catch((e) => e);
    const unknown = await checkPassword(db, "who@example.com", "nope nope", "ip").catch((e) => e);
    expect(wrong).toMatchObject({ status: 401 });
    expect(unknown.message).toBe(wrong.message);
  });

  it("does not open demo people with a password", async () => {
    await expect(checkPassword(db, "asha@sharedraft.test", "", "ip")).rejects.toMatchObject({ status: 401 });
  });

  it("stops guessing after ten failures, without locking out other places", async () => {
    await createAccount(db, maya);
    for (let i = 0; i < 10; i++) await checkPassword(db, maya.email, "wrong guess", "bad").catch(() => {});
    await expect(checkPassword(db, maya.email, maya.password, "bad")).rejects.toMatchObject({ status: 429 });
    await expect(checkPassword(db, maya.email, maya.password, "home")).resolves.toMatchObject({ name: "Maya Shah" });
  });

  it("asks for a name and a long enough password", async () => {
    await expect(createAccount(db, { ...maya, name: "  " })).rejects.toMatchObject({ status: 400 });
    await expect(createAccount(db, { ...maya, password: "short" })).rejects.toMatchObject({ status: 400 });
  });
});
