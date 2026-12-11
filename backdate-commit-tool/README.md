# Back-Dated Commit Helper

A tiny local web UI for making back-dated Git commits and pushing them without typing environment variables every time.

## Files
- `index.html` — Form UI with inline CSS and client-side JS
- `server.js` — Zero-dependency Node.js local server that safely runs `git` commands with `GIT_AUTHOR_DATE` and `GIT_COMMITTER_DATE`
- `start.bat` — Double-click launcher for Windows

## How to Use
1. Save your changes in the repo.
2. Double-click `start.bat` (or run `node server.js --open` inside this folder).
3. Your browser opens `http://127.0.0.1:3456`.
4. Fill in:
   - **Repository Path** (defaults to the parent repo automatically)
   - **Commit Date**, **Time**, and **UTC Offset**
   - **Branch** (must match the checked-out branch)
   - **Commit Message**
5. Click **Commit & Push**.

## Notes
- Browsers cannot run Git commands directly from a `file://` HTML page, so `server.js` must be running locally while you use the page.
- Check the **Repository Status** box before clicking **Commit & Push** so you don't accidentally commit `.env` files or this helper folder if you don't want them tracked.
- To prevent Git from showing `backdate-commit-tool/` as untracked in the parent repo, you can add `backdate-commit-tool/` to the parent `.gitignore` (left untouched here so your existing folder stays clean).
