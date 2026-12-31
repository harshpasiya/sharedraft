# Sharedraft

A small collaborative document editor. Write and format documents in the browser, import existing files, and share them with people who can view or edit.

**Live app:** https://sharedraft-orpin.vercel.app

Built for the Ajaia AI-Native Full Stack Developer assignment.

## Demo

[![Watch the 75-second demo](media/demo-poster.jpg)](media/Sharedraft-Demo.mp4)

A 75-second screen recording of the app, without sound.

## Run it locally

You need Node.js 20.9 or newer. You do not need a database, an account or any environment variables.

```bash
npm install
npm run dev
```

Open http://localhost:3000. Data is saved in `./.data` using PGlite, a Postgres that runs inside the Node process. Delete that folder to start again.

| Command | What it does |
| --- | --- |
| `npm test` | Runs the automated tests |
| `npm run typecheck` | Checks types |
| `npm run build && npm start` | Runs the production build |

## Demo accounts

Sign-in is mocked. Choose a person on the first page; there is no password.

| Name | Email |
| --- | --- |
| Asha Rao | asha@sharedraft.test |
| Ben Carter | ben@sharedraft.test |
| Chen Li | chen@sharedraft.test |

**To check sharing:** sign in as Asha, create a document, select **Share** and add `ben@sharedraft.test`. Open a private window and sign in as Ben. The document is under **Shared with you**. Change Ben to **Can view**, or remove Ben, and Ben's open page follows within about 10 seconds.

## What it does

- Create, rename, edit, reopen and delete documents
- Bold, italic, underline, three heading levels, bulleted and numbered lists, undo and redo
- Saves by itself shortly after you stop typing, and shows whether the text is saved
- Shares with view or edit access; the owner can change or remove access
- Lists documents you own separately from documents shared with you
- If two people edit at once, the later save is stopped and that person chooses what to keep, so nobody's text is overwritten silently

## File import

**Supported: `.txt`, `.md` and `.docx`, up to 2 MB.** The file becomes a new document you can edit. Text files must be UTF-8.

Headings, bold, italic, underline (Word), lists and links are kept. Images and table layout are not, and the app tells you when it leaves them out. The `samples` folder has a Markdown and a Word file you can try.

## Deploy

The app runs on Vercel with any Postgres database, such as Neon's free plan. Set two environment variables:

| Name | Value |
| --- | --- |
| `DATABASE_URL` | Postgres connection string |
| `SESSION_SECRET` | A long random string that signs the session cookie |

Tables and demo accounts are created on the first request.

## Known limits

- Demo accounts have no password, so anyone with the link can use them. Do not store private text.
- Changes from other people appear when saved, within about 10 seconds. There is no live typing or cursors.
- No comments or version history.

See [ARCHITECTURE.md](ARCHITECTURE.md) for the design and [AI_WORKFLOW.md](AI_WORKFLOW.md) for how AI was used.
