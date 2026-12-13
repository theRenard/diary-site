---
name: diary-writer
description: Writes or updates the "diary" of a git repository, meaning markdown chapters that tell the story of the project starting from its commits. Use it when the user asks to create, update or review a repo's diary, to reconstruct a project's history from its commits, or to prepare a chapter for the diary site. Chapters go on a separate orphan branch (`diary`), never on the main branch. Everything is written in English.
---

# diary-writer

Turns a repository's git history into a readable diary. The result lives on an orphan `diary` branch, in a `diary/` folder, so the project's code is not touched. An external site (the `diary-site` repo) then collects the diaries of all repos.

The exact file format is in `references/format.md`. Read it before writing the first chapter.

## Rules that always apply

1. Never touch the main branch. Everything you write goes in the worktree of the `diary` branch.
2. Do not `git push` unless the user explicitly asks in this conversation.
3. Every new chapter is born with `status: draft`. Only the user moves it to `published`.
4. Do not overwrite a hand-edited chapter. Before rewriting a file, check the hash in `.state.json` (see below): if the file differs from what you wrote, or has `locked: true`, leave it as it is.
5. Do not invent. If the commit messages are vague ("fix", "wip") and the diff does not explain why a choice was made, say it is a reconstruction (`reconstructed: true`) and use cautious wording ("it seems that", "probably"). No motivation, date or result that cannot be derived from the commits or files.
6. Do not copy secrets, keys, tokens, third parties' email addresses, client names or personal data into the diary. If a diff contains any, describe the fact without reproducing the value.
7. Images and GIFs: if the repo has any (README screenshots, previews, GIFs, diagrams, docs/ images), reuse them. Look at each one (read it) and place it in the chapter where it fits, with a descriptive caption as alt text, copying it into `diary/assets/` under a meaningful file name. Set the best one as `cover`. Prefer images that already exist at that point in the history. Do not generate fake screenshots. If you need to sketch something, use a Mermaid diagram in the markdown.
8. Language: write everything in English: chapter bodies, titles, summaries and `diary/index.md`, even if the commits or the repo are in Italian. Tone: very informal and funny. A personal diary in first person singular, written the way you would tell the story to a friend over a beer: self-deprecating, playful, a bit sarcastic. When the author backtracks, rewrites something three times or does something silly, say so and laugh about it. Jokes must come from what the history and files actually show (a vague label, a flip-flopping setting, a month of silence), never from invented events. Never use temporal references in the chapter text: no dates, months, years, weekdays, times of day, and no relative time ("two weeks later", "the next day", "a month of silence"). The date lives only in the frontmatter. Use plain sequence ("then", "after that", "later") instead. Never talk about commits, hashes or git explicitly in the text, titles or summaries: say "I saved", "I changed", "I added", not "the commit". Chapter titles say what was done or what happened, but evocatively and with personality, never as a literal caption ("Teaching a map to think", not "Added pathfinding grid"). Concrete and useful beats clever: the technical story still has to be clear. No marketing hype.

## Procedure

### 1. Preparation

- Check that you are inside a git repo (`git rev-parse --show-toplevel`).
- Run `bash <skill-folder>/scripts/init-diary.sh`. It creates (or reuses) the orphan `diary` branch and a worktree next to the repo, in `../<repo-name>-diary`. The last line printed is `WORKTREE=<path>`. Work only in there.
- Read `<worktree>/diary/.state.json` if it exists. If it does not, we are in initial mode (no commits covered yet).

### 2. Collecting the commits

Run:

```
node <skill-folder>/scripts/collect-commits.mjs --repo <repo-path> --since <lastCommit or nothing>
```

The script prints JSON with the commits not yet covered, already grouped into candidate chapters (by pauses in time and by size), the tag labels, and a summary of the authors.

- If there are several authors, ask the user which commits are theirs, unless it is obvious. The diary tells their work; other contributions are mentioned neutrally.
- For very large repos do not write everything at once. Propose to the user to go period by period (for example one year at a time) and stop after each block.
- You may merge or split the candidate chapters if the story requires it, but every commit must end up in exactly one chapter.

### 3. Understanding what happened

For each chapter read the commit messages and, where needed, the diffs (`git show <hash> --stat`, then the most significant files). Look for:

- what was meant to be achieved and what actually changed;
- changes of direction (rewrites, abandonments, library or language migrations);
- the problems met and how they were solved, only if they emerge from the commits;
- what worked and what did not.

If something stays unclear and the user is present, ask them for one line of context instead of guessing. One sentence from them is worth more than a reconstructed paragraph.

### 4. Writing the chapters

For each chapter create `diary/entries/YYYY-MM-<slug>.md` in the worktree, following `references/format.md`:

- the opening block with title, date, summary, tags, `status: draft`, commit range;
- a text of 200-600 words in English, plus the code blocks: starting point, what was done, what was learned, how the chapter ends;
- no commit hashes in the text: the diary tells the story, not the git log;
- short code blocks (5-25 lines, fenced with the language) taken from the real files, showing the key idea of the chapter. Copy them from the repo as they were at that point in history (`git show <hash>:<path>`), never invent code;
- `reconstructed: true` when a substantial part is inferred.

On the first run also create `diary/index.md` in English, with title, a two-line project summary, status (`active`, `paused` or `finished`) and stack, derived from the README, configuration files and history. If it already exists, do not change it unless asked.

### 5. Checking and saving

- Run `node <skill-folder>/scripts/check-diary.mjs <worktree>/diary`. Fix errors and secret warnings before saving.
- Update `diary/.state.json`: `lastCommit` with the last commit covered, `generatedAt`, and for each chapter written `entries["<file>"] = { "sha": "<sha256 of the content>", "locked": false }`. Compute the sha with `shasum -a 256` on the finished file.
- Make a commit in the worktree: `git -C <worktree> add -A && git -C <worktree> commit -m "diary: <short summary>"`.

### 6. Wrapping up

Tell the user, in a few lines: how many chapters you wrote, which periods they cover, which ones are reconstructed and what needs the most careful checking, and how to publish (set the files to `status: published`, then `git push origin diary` when they want). Do not push yourself.

## Later updates

If `.state.json` already has a `lastCommit`, start from there. Do not rewrite existing chapters: add new ones. If the new commits clearly continue the last chapter that is still `draft` and not hand-edited, you may extend it; in every other case create a new chapter.

## If the user asks for a revision

When the user asks to revise a chapter (tone, mistakes, cuts), edit only that one. After the change, set it to `locked: true` in `.state.json` if the user says it is now final.
