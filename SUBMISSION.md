# Submission: Sharedraft

**Harsh Pasiyawala** · Ajaia AI-Native Full Stack Developer assignment

- **Live app:** https://sharedraft-orpin.vercel.app
- **Code:** https://github.com/harshpasiya/sharedraft
- **Video:** see `VIDEO_URL.txt`

## What is in this folder

| Item | What it is |
| --- | --- |
| `source-code/` | The full project, the same as the GitHub repository |
| `README.md` | How to run it, accounts, supported file types, known limits |
| `ARCHITECTURE.md` | What I prioritised and why |
| `AI_WORKFLOW.md` | How I used AI, what was changed, how the result was checked |
| `SUBMISSION.md` | This file |
| `LIVE_URL.txt` | Link to the live app |
| `VIDEO_URL.txt` | Link to the walkthrough video |
| `product-demo.mp4` | An 80-second silent screen recording of the app |
| `screenshots/` | Six pictures of the main screens |

## Check it in two minutes

Create your own account, or choose a demo person on the first page (no password).

1. Continue as **Asha Rao**. "Launch plan" is owned by Asha. "Customer questions" is shared with Asha by Ben.
2. In a private window, continue as **Ben Carter**. Ben can edit "Launch plan".
3. Continue as **Chen Li**. Chen can only view it.
4. As anyone, select **Upload document** and choose a file from `source-code/samples`.
5. Select **Share**, turn on **Share with a link**, and open the link in another private window with a new account.

| Person | Email for the Share box |
| --- | --- |
| Asha Rao | asha@sharedraft.test |
| Ben Carter | ben@sharedraft.test |
| Chen Li | chen@sharedraft.test |

**To run it locally:** Node.js 20.9 or newer, then `npm install` and `npm run dev` in `source-code`. No database or account is needed.

## Status

**Works end to end:** create, rename, format, autosave, reopen and delete; upload of .txt, .md and .docx; accounts with email and password; sharing by email or link with view or edit access, changing and removing access; protection when two people edit at once; 30 rule tests and 20 browser tests.

**Simplified on purpose:** email addresses are not verified and there is no password reset, because both need an email service. Changes from others appear after they are saved, within about 10 seconds, not letter by letter. Upload leaves out images and table layout, and says so.

**Next, with another 2 to 4 hours:** version history, email verification with password reset, running the tests in CI, and export to Markdown and Word.
