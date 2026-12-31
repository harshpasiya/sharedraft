import { randomBytes } from "node:crypto";
import type { JSONContent } from "@tiptap/core";
import type { Db } from "./db";
import { EMPTY_DOC, validateContent } from "./editor-schema";
import { AppError } from "./errors";
import { type PreviewLine, previewLines } from "./preview";

export type ShareRole = "viewer" | "editor";
export type Role = "owner" | ShareRole;

export interface User { id: string; name: string; email: string }
export interface DocumentSummary {
  id: string; title: string; role: Role; ownerName: string; updatedAt: string;
  sharedWith: string[]; preview: PreviewLine[];
}
export interface DocumentDetail {
  id: string; title: string; content: JSONContent; version: number; role: Role;
  ownerName: string; updatedBy: string; updatedByName: string; updatedAt: string;
}
export interface Share { userId: string; name: string; email: string; role: ShareRole }
export interface ShareLink { token: string; role: ShareRole }
export interface Sharing { people: Share[]; link: ShareLink | null }

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const NOT_FOUND = "This document does not exist, or you do not have access to it.";

export function cleanTitle(title: string): string {
  const clean = title.replace(/\s+/g, " ").trim();
  if (!clean) throw new AppError(400, "Give the document a name.");
  if (clean.length > 120) throw new AppError(400, "Document names can have up to 120 characters.");
  return clean;
}

export async function listDocuments(db: Db, userId: string): Promise<DocumentSummary[]> {
  const rows = await db.query<Omit<DocumentSummary, "preview"> & { blocks: JSONContent[] }>(
    `select d.id, d.title, o.name as "ownerName", d.updated_at as "updatedAt",
            case when d.owner_id = $1 then 'owner' else s.role end as role,
            array(select u.name from shares x join users u on u.id = x.user_id
                   where x.document_id = d.id order by x.created_at) as "sharedWith",
            jsonb_path_query_array(d.content, '$.content[0 to 7]') as blocks
       from documents d
       join users o on o.id = d.owner_id
       left join shares s on s.document_id = d.id and s.user_id = $1
      where d.owner_id = $1 or s.user_id = $1
      order by d.updated_at desc`,
    [userId],
  );
  return rows.map(({ blocks, ...row }) => ({ ...row, preview: previewLines(blocks) }));
}

/** Every read and write goes through here. No access looks the same as "does not exist". */
export async function getDocument(db: Db, userId: string, id: string): Promise<DocumentDetail> {
  if (!UUID.test(id)) throw new AppError(404, NOT_FOUND);
  const [doc] = await db.query<DocumentDetail>(
    `select d.id, d.title, d.content, d.version, o.name as "ownerName", d.updated_by as "updatedBy", e.name as "updatedByName",
            d.updated_at as "updatedAt",
            case when d.owner_id = $1 then 'owner' else s.role end as role
       from documents d
       join users o on o.id = d.owner_id
       join users e on e.id = d.updated_by
       left join shares s on s.document_id = d.id and s.user_id = $1
      where d.id = $2 and (d.owner_id = $1 or s.user_id = $1)`,
    [userId, id],
  );
  if (!doc) throw new AppError(404, NOT_FOUND);
  return doc;
}

export async function createDocument(
  db: Db, userId: string, input: { title?: string; content?: unknown } = {},
): Promise<string> {
  const title = cleanTitle(input.title ?? "Untitled document");
  const content = input.content === undefined ? EMPTY_DOC : validateContent(input.content);
  const [row] = await db.query<{ id: string }>(
    `insert into documents (owner_id, updated_by, title, content) values ($1, $1, $2, $3::jsonb) returning id`,
    [userId, title, JSON.stringify(content)],
  );
  return row.id;
}

/**
 * Saves only if nobody else saved since `baseVersion`. The check and the write are one
 * statement, so two people saving at the same moment cannot both win.
 */
export async function saveDocument(
  db: Db, userId: string, id: string, input: { baseVersion: number; title?: string; content?: unknown },
): Promise<{ version: number }> {
  const doc = await getDocument(db, userId, id);
  if (doc.role === "viewer") throw new AppError(403, "You can view this document but not edit it.");
  const title = input.title === undefined ? null : cleanTitle(input.title);
  const content = input.content === undefined ? null : JSON.stringify(validateContent(input.content));
  const [row] = await db.query<{ version: number }>(
    `update documents
        set title = coalesce($3, title), content = coalesce($4::jsonb, content),
            version = version + 1, updated_by = $1, updated_at = now()
      where id = $2 and version = $5
      returning version`,
    [userId, id, title, content, input.baseVersion],
  );
  if (!row) {
    const latest = await getDocument(db, userId, id);
    throw new AppError(409, latest.updatedBy === userId
      ? "You saved changes to this document in another tab."
      : `${latest.updatedByName} saved changes to this document while you were editing.`);
  }
  return row;
}

async function requireOwner(db: Db, userId: string, id: string, action: string) {
  const doc = await getDocument(db, userId, id);
  if (doc.role !== "owner") throw new AppError(403, `Only the owner can ${action}.`);
}

export async function deleteDocument(db: Db, userId: string, id: string): Promise<void> {
  await requireOwner(db, userId, id, "delete this document");
  await db.query(`delete from documents where id = $1`, [id]);
}

export async function listShares(db: Db, userId: string, id: string): Promise<Share[]> {
  await requireOwner(db, userId, id, "manage sharing");
  return db.query<Share>(
    `select u.id as "userId", u.name, u.email, s.role
       from shares s join users u on u.id = s.user_id
      where s.document_id = $1 order by s.created_at`,
    [id],
  );
}

/** Adds a person, or changes the role of someone who already has access. */
export async function shareDocument(
  db: Db, userId: string, id: string, email: string, role: ShareRole,
): Promise<void> {
  await requireOwner(db, userId, id, "manage sharing");
  const [target] = await db.query<User>(`select id, name, email from users where email = lower(trim($1))`, [email]);
  if (!target) throw new AppError(404, "No account uses this email yet. Turn on the link below and send it to them.");
  if (target.id === userId) throw new AppError(400, "You already own this document.");
  await db.query(
    `insert into shares (document_id, user_id, role) values ($1, $2, $3)
     on conflict (document_id, user_id) do update set role = excluded.role`,
    [id, target.id, role],
  );
}

export async function removeShare(db: Db, userId: string, id: string, targetId: string): Promise<void> {
  await requireOwner(db, userId, id, "manage sharing");
  await db.query(`delete from shares where document_id = $1 and user_id = $2`, [id, targetId]);
}

export async function getSharing(db: Db, userId: string, id: string): Promise<Sharing> {
  const people = await listShares(db, userId, id);
  const [row] = await db.query<{ token: string | null; role: ShareRole }>(
    `select link_token as token, link_role as role from documents where id = $1`, [id]);
  return { people, link: row?.token ? { token: row.token, role: row.role } : null };
}

/** Changing the role keeps the link. Turning it off and on again makes a new one, so old copies stop working. */
export async function setLink(db: Db, userId: string, id: string, role: ShareRole | null): Promise<void> {
  await requireOwner(db, userId, id, "manage sharing");
  await db.query(
    `update documents set link_role = $2::text,
            link_token = case when $2::text is null then null else coalesce(link_token, $3) end
      where id = $1`,
    [id, role, randomBytes(24).toString("base64url")],
  );
}

export interface Invitation { documentId: string; title: string; ownerName: string; role: ShareRole }

export async function getInvitation(db: Db, token: string): Promise<Invitation> {
  const [row] = await db.query<Invitation>(
    `select d.id as "documentId", d.title, u.name as "ownerName", d.link_role as role
       from documents d join users u on u.id = d.owner_id where d.link_token = $1`, [token]);
  if (!row) throw new AppError(404, "This link does not work any more. Ask the owner for a new one.");
  return row;
}

/** Someone who already has access keeps the role the owner gave them. */
export async function acceptInvitation(db: Db, userId: string, token: string): Promise<string> {
  const { documentId } = await getInvitation(db, token);
  await db.query(
    `insert into shares (document_id, user_id, role)
     select id, $2, link_role from documents where link_token = $1 and owner_id <> $2
     on conflict (document_id, user_id) do nothing`,
    [token, userId],
  );
  return documentId;
}
