# diary-site

`<caro_diario/>`: Dan's diary site, and the system that feeds it.

Live site: https://therenard.github.io/diary-site/ (repo `theRenard/diary-site`).

The idea: every GitHub repository has an orphan `diary` branch with markdown chapters that tell the story of the project starting from its commits. This repo collects those diaries from all repositories and publishes them as a site.

```
repo A ── "diary" branch ─┐
repo B ── "diary" branch ─┼─▶  scripts/aggregate.mjs  ─▶  Astro  ─▶  GitHub Pages
repo C ── "diary" branch ─┘      (GitHub and/or local)
   ▲
   └── "diary-writer" skill (Claude Code) or AGENTS.md (Codex) write the chapters
```

## What's inside

- `skill/diary-writer/`: the skill for Claude Code. It reads a repo's commits and writes the chapters on the `diary` branch. It contains the scripts `init-diary.sh`, `collect-commits.mjs` and `check-diary.mjs`.
- `skill/AGENTS.md`: the same instructions for Codex.
- `skill/diary-writer/references/format.md`: the exact format of the diary files.
- `scripts/aggregate.mjs`: collects the diaries and generates the site content. It works without installing anything (just Node 20 or later).
- `src/`, `public/`: the Astro site, with the approved design (dark and light theme, hero with the point cloud).
- `.github/workflows/deploy.yml`: rebuilds and publishes the site every day and on every change.

## 1. Install the skill

For Claude Code, copy the skill folder into your personal skills:

```bash
mkdir -p ~/.claude/skills
cp -r skill/diary-writer ~/.claude/skills/diary-writer
```

Then open Claude Code inside a repository and write, for example: "Write the diary of this repo". For a repo with a long history you can say: "Start from 2014 and go one year at a time".

For Codex, copy the contents of `skill/AGENTS.md` into the repo's `AGENTS.md` file (or into `~/.codex/AGENTS.md`) and fix the path to the scripts.

## 2. What happens on a repo

1. `init-diary.sh` creates the orphan `diary` branch and a worktree next to the repo (`../<repo>-diary`). The main branch is not touched.
2. `collect-commits.mjs` reads the commits not yet covered and groups them into candidate chapters.
3. The agent writes `diary/entries/YYYY-MM-<slug>.md`, all with `status: draft`, and on the first run also `diary/index.md`. Everything is written in English.
4. `check-diary.mjs` checks required fields, images and possible secrets.
5. The agent updates `diary/.state.json` and makes a commit on the `diary` branch. It never pushes on its own.

You read the chapters, fix what is wrong, and change `status: "draft"` to `status: "published"` for the ones to publish. When you want the diary online:

```bash
git -C ../<repo>-diary push -u origin diary
```

Chapters you edit by hand are no longer rewritten by the agent: the `.state.json` file remembers the fingerprint of what it wrote, and if the file has changed it leaves it alone.

## 3. Build the site locally

You need Node 20 or later and npm.

```bash
npm install
```

Then edit `diary.config.json`:

- `github.user`: your GitHub user (already set to `theRenard`).
- `localRoots`: the folders where you keep your repo clones (for example `["~/code"]`). With `source: "both"` local diaries win over online ones, so you immediately see chapters that have not been pushed yet.
- `include` and `exclude`: to limit or exclude repos.
- `github.includePrivate`: `true` to also include private repos (needs a token, see below).

Collect the diaries and start the site:

```bash
npm run aggregate           # published chapters only
npm run aggregate:drafts    # drafts too, for preview
npm run dev
```

Before the first `aggregate` the site shows an example chapter (repo `example-repo`). It is replaced as soon as the script finds real diaries. If it finds none, it leaves everything as it is.

The GitHub token is read from `DIARY_TOKEN`, `GITHUB_TOKEN` or `gh auth token`. For public repos only it also works without a token, but with lower rate limits.

## 4. Customize the site

All the text that does not come from the diaries lives in `src/data/site.json`: name, hero title, bio, topics, study section, GitHub link and email. The `[TO FILL IN]` entries are placeholders to fill in.

The design lives in `src/styles/global.css`, with the colors in the CSS variables at the top. The hero effect (glowing grid and dotted C64) is in `public/hero.js`.

Site pages: `/projects/`, `/entries/` and `/archive/`.

## 5. Publish on GitHub Pages

1. Create the repository for the site and push this folder to the `main` branch.
2. In Settings → Pages, set the source to "GitHub Actions".
3. In Settings → Secrets and variables → Actions:
   - secret `DIARY_TOKEN`: optional, a personal token with read access to repositories, needed for private repos;
   - variable `SITE_URL`: the final address, here `https://therenard.github.io`;
   - variable `SITE_BASE`: empty if the repo is named `username.github.io`, otherwise `/repo-name` (here `/diary-site`).
4. Run the "Publish the site" workflow. After that it runs by itself every day.

The site is live at https://therenard.github.io/diary-site/.

## Notes and limits

- Chapters written by the AI are a reconstruction from the commits. Those where part is inferred have `reconstructed: true` and the site flags them with a label. Read them before publishing.
- The system does not push and does not publish anything on its own: you decide what goes out, with `status: published` and with the push of the branch.
- The secret check is simple (known keys and tokens, obvious credentials). It does not replace your own reading.
- The Astro site has now been built and works (`npm install && npm run build`). The scripts `aggregate.mjs`, `init-diary.sh`, `collect-commits.mjs` and `check-diary.mjs` were tried on a test repository.
