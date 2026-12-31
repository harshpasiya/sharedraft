# Architecture note

## Priorities

The brief asks for depth over breadth, so the work went into one path: **write, share, and never lose text**. Three things came first:

1. **Access rules enforced on the server.** Hiding a button is not access control.
2. **Saving that is safe with two editors.** Sharing with edit access makes overwriting each other's work a normal event, not a rare one.
3. **An editor that feels finished:** clear save status, keyboard shortcuts, and honest messages when something fails.

## Structure

One Next.js and TypeScript project holds the pages and the API.

```
Browser (Tiptap editor, autosave)
   |  JSON over HTTP
app/api/*            reads the session, validates the request shape
   |
lib/documents.ts     every document and sharing rule
lib/accounts.ts      sign-up and password checks
lib/import-file.ts   .txt / .md / .docx to editor JSON
   |
lib/db.ts            Postgres (hosted) or PGlite (local, tests)
```

The rules in `lib/documents.ts` take a database and a user ID and know nothing about HTTP. That is why the tests can run them against a real Postgres engine without mocks.

**Tables:** `users`, `documents` (content as JSON, a version number and an optional share link), `shares` (document, person, `viewer` or `editor`), `login_failures`.

## Main decisions

**Version check instead of real-time editing.** Each save sends the version it started from, and one SQL statement updates the row only if that version is still current. The later person gets a clear choice: save their text as a copy, or load the latest. Real-time merging (CRDTs with a socket server) would be the right next step for a real product, but it needs extra infrastructure and would have used most of the time available. The trade-off is that two people typing at the same moment will see that choice instead of a merge.

**JSON instead of HTML for content.** The server checks each save against the same schema the editor uses. Content the editor could not open is rejected, and raw HTML is never stored or rendered.

**Missing and forbidden look the same.** Opening a document you have no access to returns 404, so a link does not reveal that the document exists.

**PGlite locally, Postgres when deployed.** Both run the same SQL. Reviewers can start the app with two commands and no account.

**Fast first view.** The server sends the document as ready-made HTML, so it can be read before the editor code has loaded. The document list sends only the first lines of each document. The app and its database run in the same region, and there is one small web font and no UI library.

**Real accounts, without an extra service.** People sign up with an email and password. Passwords are hashed with scrypt, sessions are signed HTTP-only cookies that expire, and repeated wrong passwords are blocked. The brief allows mocked accounts, but sharing only makes sense if you can share with a real person. Three demo people remain so reviewers can look around without signing up.

**Links for people without an account.** Without an email service the app cannot prove who owns an address. If it kept a "pending share" for an email, anyone could sign up with that address and open the document. A long random link avoids this: only someone who received it can use it. The owner can turn it off, and turning it on again makes a new link.

**Import creates a new document.** Merging into an open draft raises questions about position and undo. A new document is predictable and cannot damage existing work.

## Permissions

| | Owner | Editor | Viewer | Others |
| --- | --- | --- | --- | --- |
| Read | Yes | Yes | Yes | No |
| Edit and rename | Yes | Yes | No | No |
| Share, delete | Yes | No | No | No |

## Left out on purpose

Live cursors, comments, version history, folders, search, images and tables.

## With another 2 to 4 hours

1. **Version history.** Saves already carry version numbers, so keeping snapshots and restoring one is a small step. It would also soften conflicts.
2. **Email:** verify addresses, reset passwords and send invitations.
3. **Browser tests in CI** for the share and conflict flows, which were checked by hand here.
4. **Export** to Markdown and Word.
