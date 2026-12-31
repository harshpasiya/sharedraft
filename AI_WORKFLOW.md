# AI workflow note

## Tools

**Claude Code** (Claude Opus 5.6) in the terminal, with browser control for checking the running app. Claude Code wrote most of the code, tests and documentation in this repository. I set the scope and constraints, and I am responsible for the result.

## Where it saved time

- **Turning the brief into a plan** before any code: what to build deeply, what to cut, and which failures matter most.
- **Writing the rules and their tests together.** Access and saving rules were tested before any screen existed.
- **Checking the running app.** The AI used the app in a real browser, including awkward cases such as two people saving at once.

## What was changed after checking

| Generated first | Problem found | Now |
| --- | --- | --- |
| Loading another person's changes went into the undo history | Pressing Undo could bring back text someone else had replaced | Loaded changes are kept out of the undo history |
| Leaving the page waited for one running save | A second save could start in between | It waits until no save is running |
| Conflict message always named the last person to save | Editing in two tabs told Asha that "Asha Rao" had changed the document | It says you saved in another tab |
| Every test started its own database | The tests took 27 seconds, too slow to run often | One database, cleared before each test: 5 seconds |
| The editor page stayed blank until its code had loaded | Slow first view on a weak connection | The server sends the text ready to read |
| Page check for other people's changes ran at any time | It could replace a document name while someone was typing it | It waits until renaming is finished |

## What I sent back

**Only demo people.** The first complete version had three demo people. It met the brief, but nobody could share with a real person. I asked for real accounts, so that I could upload a document and give access to anyone. That became sign-up, sharing by email and share links.

**A Back button that did nothing.** All tests passed, but when I used the app as someone with view-only access, I could not go back to my documents. The cause: a click made the editor add an empty last line by itself, the app tried to save it, the server refused, and Back kept waiting for that save. I asked for every workflow to be tested, not only the rules. The result:

- The editor no longer changes a document by itself, so a click never counts as an edit.
- If something cannot be saved, the app asks whether to stay or leave. Nobody gets stuck.
- 20 browser tests now cover the full workflows. With the old code, the new tests fail, so they do catch this bug.

## What was rejected

- **Real-time editing.** Impressive in a demo, but it needs a socket server and merge logic. Safe saving with a clear choice was a better use of the time.
- **Pending shares by email.** Emails are not verified, so anyone could have signed up with an invited address. A random link is safer.
- **Storing HTML.** Simpler, but it makes unsafe content and broken formatting harder to rule out. Content is stored as JSON and checked on every save.
- **A required database for local setup.** Reviewers can run the app without an account.

## How the result was verified

- **Workflows:** 20 tests in a real browser, with separate people in separate sessions. They include going offline, losing access while typing, two people editing at once, bad uploads and a phone-size screen.
- **Correctness:** 30 automated tests against a real Postgres engine. They cover who can read, edit, share and delete, sign-up and password checks, share links, formatting that survives saving, two saves at the same moment, and each import type.
- **Security:** requests sent straight to the API, bypassing the screens. A stranger gets 404, a forged cookie gets 401, and an editor who tries to share or delete gets 403.
- **Experience:** the main flow in a browser as different people: create, format, rename, share, view only, conflict, and access removed while the page was open.
- **Live site:** the access rules, Word import, sharing and conflict message were checked again after deployment. Opening a document from India showed its text in about 0.7 seconds, with 326 KB downloaded in total.
- **Reliability:** data still there after a server restart, and a 116-question Word document imported with its headings.
