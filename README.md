# Sharedraft

A small collaborative document editor. Write and format documents in the browser, import existing files, and share them with people who can view or edit.

**Live app:** https://sharedraft-orpin.vercel.app

Built for the Ajaia AI-Native Full Stack Developer assignment.

## Demo

https://github.com/user-attachments/assets/10d4622c-9f49-4d97-aae4-8d2d221a2d33

An 80-second screen recording of the app, without sound. If it does not play here, [open the video file](media/Sharedraft-Demo.mp4).

## Run it locally

You need Node.js 20.9 or newer. You do not need a database, an account or any environment variables.

```bash
npm install
npm run dev
```

Open http://localhost:3000. Data is saved in `./.data` using PGlite, a Postgres that runs inside the Node process. Delete that folder to start again.

| Command | What it does |
| --- | --- |
| `npm test` | Runs 30 tests of the access, saving, account and import rules |
| `npm run test:browser` | Runs 20 tests of the full workflows in a real browser. Needs Google Chrome installed |
| `npm run typecheck` | Checks types |
| `npm run build && npm start` | Runs the production build |

## Accounts

Create an account with your name, email and password. To look around quickly, use a demo person from the first page. They have no password, so anyone can open them.

| Demo person | Email |
| --- | --- |
| Asha Rao | asha@sharedraft.test |
| Ben Carter | ben@sharedraft.test |
| Chen Li | chen@sharedraft.test |

**To check sharing with a real person:**

1. Create an account and upload `samples/Meeting notes.docx`.
2. Select **Share**. If the other person has an account, add their email. If not, set **Share with a link** and copy the link.
3. Open the link in a private window and create a second account. The document opens with the access you chose.
4. In the first window, change that person to **Can view**. Their open page follows within about 10 seconds.

## What it does

- Create, rename, edit, reopen and delete documents
- Bold, italic, underline, three heading levels, bulleted and numbered lists, undo and redo
- Saves by itself shortly after you stop typing, and shows whether the text is saved
- Sign up, sign in and sign out with an email and password
- Shares by email with anyone who has an account, or by link with anyone else
- View or edit access; the owner can change it, remove it, or turn the link off
- Lists documents you own separately from documents shared with you
- If two people edit at once, the later save is stopped and that person chooses what to keep, so nobody's text is overwritten silently

## File upload

**Supported: `.txt`, `.md` and `.docx`, up to 2 MB.** The file becomes a new document you can edit. Text files must be UTF-8.

Headings, bold, italic, underline (Word), lists and links are kept. Images and table layout are not, and the app tells you when it leaves them out. The `samples` folder has a Markdown and a Word file you can try.

## Deploy

The app runs on Vercel with any Postgres database, such as Neon's free plan. Set two environment variables:

| Name | Value |
| --- | --- |
| `DATABASE_URL` | Postgres connection string |
| `SESSION_SECRET` | A long random string that signs the session cookie |

Tables and demo people are created on the first request.

## Known limits

- Email addresses are not verified and there is no password reset yet, because both need an email service.
- Demo people are open to everyone. Do not keep private text in them.
- While a link is on, someone you removed can use it to come back. Turn the link off to prevent that.
- Changes from other people appear when saved, within about 10 seconds. There is no live typing or cursors.
- No comments or version history.

See [ARCHITECTURE.md](ARCHITECTURE.md) for the design and [AI_WORKFLOW.md](AI_WORKFLOW.md) for how AI was used.
