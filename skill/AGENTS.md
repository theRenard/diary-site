# Instructions for Codex: writing a repository's diary

This file is the Codex version of the `diary-writer` skill. Copy its contents into the repo's `AGENTS.md` file (or into `~/.codex/AGENTS.md`) and ask Codex: "Write or update the diary of this repo". The scripts mentioned are in `skill/diary-writer/scripts/` of this repo; give Codex the correct path on your computer.

The file format is in `skill/diary-writer/references/format.md`. Read it before writing.

## Goal

Turn the repo's git history into markdown chapters that tell the story of the project. The chapters live on an orphan `diary` branch, in the `diary/` folder. The main branch must never be modified.

## Rules

1. Work only in the worktree of the `diary` branch, never on the main branch.
2. Do not `git push` unless the user explicitly asks.
3. Every new chapter has `status: draft`. Only the user moves it to `published`.
4. Do not overwrite hand-edited chapters: compare the file's sha256 with the one in `diary/.state.json`; if it differs, or `locked: true` is set, do not touch it.
5. Do not invent. If the commits are vague, write `reconstructed: true` and use cautious wording. No motivations or results that cannot be derived from commits and files.
6. Do not include secrets, tokens, third parties' emails, client names or personal data.
7. Images: only those already in the repo, copied into `diary/assets/`. For diagrams use Mermaid.
8. Language: write everything in English: chapter bodies, titles, summaries and `diary/index.md`. First person singular, very informal and funny, self-deprecating: laugh at detours, rewrites and blunders, but only with jokes grounded in what the history really shows. Concrete and clear beats clever.

## Procedure

1. Run `bash <skill>/scripts/init-diary.sh`. It creates the orphan `diary` branch and a worktree in `../<repo-name>-diary`. Read `WORKTREE=` from the last line.
2. Read `<worktree>/diary/.state.json`. If `lastCommit` is null, start from the beginning.
3. Run `node <skill>/scripts/collect-commits.mjs --repo <repo> --since <lastCommit>`. You get commits grouped into candidate chapters and a summary of the authors. If there are several authors, ask the user which commits are theirs. For large repos go one period at a time.
4. For each chapter read the messages and, where needed, the diffs (`git show <hash> --stat`). If something is unclear, ask the user for one line of context.
5. Write `diary/entries/YYYY-MM-<slug>.md` in the worktree: title, date, summary, tags, `status: draft`, commit range, then 200-600 words (starting point, what was done, what went wrong, what was learned), no dates or relative time in the text (the date lives in the frontmatter), never mentioning commits or hashes explicitly (titles say what happened, evocatively, not as literal captions), plus one to three short real code blocks (copied from the repo at that point in history, never invented). If the repo has images or GIFs (README screenshots, previews), reuse them: copy into `diary/assets/` and place them in the chapter where they fit.
6. On the first run also create `diary/index.md` (title, summary, status, stack).
7. Run `node <skill>/scripts/check-diary.mjs <worktree>/diary` and fix errors and secret warnings.
8. Update `diary/.state.json` (`lastCommit`, `generatedAt`, sha256 of every chapter written) and make a commit in the worktree: `diary: <short summary>`.
9. Tell the user how many chapters you wrote, which ones are reconstructed, what to check, and how to publish. Do not push.
