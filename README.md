# diary-site

Il sito diario di Dan e il sistema che lo alimenta.

L'idea: ogni repository GitHub ha un ramo orfano `diary` con capitoli in markdown che raccontano il progetto a partire dai suoi commit. Questo repo raccoglie quei diari da tutti i repository e li pubblica come sito.

```
repo A ── ramo "diary" ─┐
repo B ── ramo "diary" ─┼─▶  scripts/aggregate.mjs  ─▶  Astro  ─▶  GitHub Pages
repo C ── ramo "diary" ─┘      (GitHub e/o locale)
   ▲
   └── skill "diary-writer" (Claude Code) o AGENTS.md (Codex) scrivono i capitoli
```

## Cosa c'è dentro

- `skill/diary-writer/`: la skill per Claude Code. Legge i commit di un repo e scrive i capitoli sul ramo `diary`. Contiene gli script `init-diary.sh`, `collect-commits.mjs` e `check-diary.mjs`.
- `skill/AGENTS.md`: le stesse istruzioni per Codex.
- `skill/diary-writer/references/format.md`: il formato esatto dei file del diario.
- `scripts/aggregate.mjs`: raccoglie i diari e genera i contenuti del sito. Funziona senza installare nulla (solo Node 20 o superiore).
- `src/`, `public/`: il sito Astro, con il design approvato (tema scuro e chiaro, hero con la nuvola di punti).
- `.github/workflows/deploy.yml`: ricostruisce e pubblica il sito ogni giorno e a ogni modifica.

## 1. Installare la skill

Per Claude Code, copia la cartella della skill tra le tue skill personali:

```bash
mkdir -p ~/.claude/skills
cp -r skill/diary-writer ~/.claude/skills/diary-writer
```

Poi apri Claude Code dentro un repository e scrivi, per esempio: "Scrivi il diario di questo repo". Per un repo con molta storia puoi dire: "Parti dal 2014 e procedi un anno alla volta".

Per Codex, copia il contenuto di `skill/AGENTS.md` nel file `AGENTS.md` del repo (o in `~/.codex/AGENTS.md`) e correggi il percorso degli script.

## 2. Cosa succede su un repo

1. `init-diary.sh` crea il ramo orfano `diary` e un worktree accanto al repo (`../<repo>-diary`). Il ramo principale non viene toccato.
2. `collect-commits.mjs` legge i commit non ancora coperti e li raggruppa in capitoli candidati.
3. L'agente scrive `diary/entries/AAAA-MM-<slug>.md`, tutti con `status: draft`, e al primo giro anche `diary/index.md`.
4. `check-diary.mjs` controlla campi obbligatori, immagini e possibili segreti.
5. L'agente aggiorna `diary/.state.json` e fa un commit nel ramo `diary`. Non fa mai il push da solo.

Tu leggi i capitoli, correggi quello che non va, e cambi `status: "draft"` in `status: "published"` per quelli da pubblicare. Quando vuoi che il diario sia online:

```bash
git -C ../<repo>-diary push -u origin diary
```

I capitoli che modifichi a mano non vengono più riscritti dall'agente: il file `.state.json` ricorda l'impronta di quello che ha scritto, e se il file è cambiato lo lascia stare.

## 3. Costruire il sito in locale

Servono Node 20 o superiore e npm.

```bash
npm install
```

Poi modifica `diary.config.json`:

- `github.user`: il tuo utente GitHub.
- `localRoots`: le cartelle dove tieni i cloni dei repo (per esempio `["~/code"]`). Con `source: "both"` i diari locali vincono su quelli online, così vedi subito anche i capitoli non ancora pubblicati con push.
- `include` e `exclude`: per limitare o escludere repo.
- `github.includePrivate`: `true` per includere anche i repo privati (serve un token, vedi sotto).

Raccogli i diari e avvia il sito:

```bash
npm run aggregate           # solo capitoli published
npm run aggregate:drafts    # anche le bozze, per l'anteprima
npm run dev
```

Prima del primo `aggregate` il sito mostra un capitolo di esempio. Viene sostituito appena lo script trova diari veri. Se non ne trova, lascia tutto com'è.

Il token per GitHub viene letto da `DIARY_TOKEN`, `GITHUB_TOKEN` o `gh auth token`. Per soli repo pubblici basta anche senza token, ma con limiti di richieste più bassi.

## 4. Personalizzare il sito

Tutto il testo che non viene dai diari sta in `src/data/site.json`: nome, titolo dell'hero, bio, argomenti, sezione studio, link GitHub ed email. Le voci `[DA COMPILARE]` sono i segnaposto da riempire.

Il design sta in `src/styles/global.css`, con i colori nelle variabili CSS in cima. L'effetto dell'hero (griglia luminosa e C64 a punti) è in `public/hero.js`.

## 5. Pubblicare su GitHub Pages

1. Crea il repository per il sito e fai push di questa cartella sul ramo `main`.
2. In Settings → Pages, imposta la sorgente su "GitHub Actions".
3. In Settings → Secrets and variables → Actions:
   - secret `DIARY_TOKEN`: facoltativo, un token personale con lettura sui repository, serve per i repo privati;
   - variabile `SITE_URL`: l'indirizzo finale, per esempio `https://tuonome.github.io`;
   - variabile `SITE_BASE`: vuota se il repo si chiama `tuonome.github.io`, altrimenti `/nome-del-repo`.
4. Lancia il workflow "Pubblica il sito". Poi gira da solo ogni giorno.

## Note e limiti

- I capitoli scritti dall'IA sono una ricostruzione dai commit. Quelli in cui una parte è dedotta hanno `reconstructed: true` e il sito li segnala con un'etichetta. Leggili prima di pubblicarli.
- Il sistema non fa il push e non pubblica nulla da solo: decidi tu cosa esce, con `status: published` e con il push del ramo.
- Il controllo dei segreti è semplice (chiavi e token noti, credenziali evidenti). Non sostituisce una tua lettura.
- Il sito Astro non è stato costruito nell'ambiente in cui è stato scritto (nessun accesso al registro npm): al primo `npm install && npm run build` potresti dover correggere qualche dettaglio. Gli script `aggregate.mjs`, `init-diary.sh`, `collect-commits.mjs` e `check-diary.mjs` sono stati provati su un repository di prova.
