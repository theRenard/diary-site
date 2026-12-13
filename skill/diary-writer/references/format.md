# Diary format

Every repository has an orphan `diary` branch with this structure:

```
diary/
  index.md              project description (optional but recommended)
  entries/
    2019-03-first-version.md
    2019-07-parser-rewrite.md
  assets/               images used by the chapters
  .state.json           generator state (not published)
```

The site reads only `index.md`, `entries/*.md` and `assets/`. Everything else, including files that start with a dot, is ignored.

All text (titles, summaries, chapter bodies, `index.md`) is written in English.

## `diary/index.md`

```markdown
---
title: "Readable name of the project"
summary: "One or two lines about what the project does."
status: "active"          # active | paused | finished
started: 2014-05-12       # date of the first commit, if known
stack: ["Python", "SQLite"]
---

Optional free text: the story of the project in a few lines.
```

## `diary/entries/YYYY-MM-<slug>.md`

The file name starts with the chapter's year and month, then a short lowercase title with hyphens.

```markdown
---
title: "First version of the parser"
date: 2019-03-21                 # date of the chapter's last commit
summary: "One sentence that sums up the chapter, for previews."
tags: ["project"]                # project | study | note, plus any free tags
status: "draft"                  # draft | published
period:
  from: 2019-02-02
  to: 2019-03-21
commits:
  from: "a1b2c3d"
  to: "e4f5a6b"
  count: 23
reconstructed: false             # true if part of it is inferred from the diffs
generated: true                  # true as long as the text is the one written by the AI
cover: "assets/parser.png"       # optional
---

Chapter text in markdown.
```

Required fields: `title`, `date`, `status`. The others are optional but recommended.

## Chapter body

- 200-600 words. First person, English, concrete, informal and funny: laugh at the detours, the rewrites and the blunders, but only with jokes grounded in what really happened.
- Free structure, but usually: where it starts, what was done, what went wrong, what was learned.
- No temporal references in the text (no dates, months, years, times, "a month later"): the date lives only in the frontmatter. Use "then" and "after that".
- Never mention commits, hashes or git explicitly in titles, summaries or text. Say what was done ("I rewrote it"), not "the commit". Titles are evocative, not literal captions.
- Include one to three short code blocks (5-25 lines) copied from the real code of that period, with the language tag. Never invent code.
- Images: `![caption](assets/name.png)`. Paths relative to `assets/` are rewritten by the site. You can also write `../assets/name.png`.
- Diagrams: Mermaid code blocks. The site shows them as code if rendering is not enabled.

## `.state.json`

```json
{
  "version": 1,
  "lastCommit": "e4f5a6b7c8d9e0f1a2b3c4d5e6f7a8b9c0d1e2f3",
  "generatedAt": "2026-12-13T21:00:00Z",
  "entries": {
    "entries/2019-03-first-version.md": { "sha": "…sha256 of the generated file…", "locked": false }
  }
}
```

- `lastCommit` is the last commit already covered by a chapter.
- `sha` is the hash of the file as just generated. If it changes, the file was edited by hand and the generator does not touch it.
- `locked: true` locks the file even if the hash matches.

## Publishing rules

The site publishes only chapters with `status: "published"`. To see drafts too in a local preview, use `node scripts/aggregate.mjs --include-drafts`.
