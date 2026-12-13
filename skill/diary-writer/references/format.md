# Formato del diario

Ogni repository ha un ramo orfano `diary` con questa struttura:

```
diary/
  index.md              descrizione del progetto (facoltativo ma consigliato)
  entries/
    2019-03-prima-versione.md
    2019-07-riscrittura-del-parser.md
  assets/               immagini usate dai capitoli
  .state.json           stato del generatore (non viene pubblicato)
```

Il sito legge solo `index.md`, `entries/*.md` e `assets/`. Tutto il resto, compresi i file che iniziano con un punto, viene ignorato.

## `diary/index.md`

```markdown
---
title: "Nome leggibile del progetto"
summary: "Una o due righe su cosa fa il progetto."
status: "attivo"          # attivo | in pausa | finito
started: 2014-05-12       # data del primo commit, se nota
stack: ["Python", "SQLite"]
---

Testo libero opzionale: la storia del progetto in poche righe.
```

## `diary/entries/AAAA-MM-<slug>.md`

Il nome file inizia con anno e mese del capitolo, poi un titolo breve in minuscolo con trattini.

```markdown
---
title: "Prima versione del parser"
date: 2019-03-21                 # data dell'ultimo commit del capitolo
summary: "Una frase che riassume il capitolo, per le anteprime."
tags: ["progetto"]               # progetto | studio | nota, più eventuali tag liberi
status: "draft"                  # draft | published
period:
  from: 2019-02-02
  to: 2019-03-21
commits:
  from: "a1b2c3d"
  to: "e4f5a6b"
  count: 23
reconstructed: false             # true se una parte è dedotta dai diff
generated: true                  # true finché il testo è quello scritto dall'IA
cover: "assets/parser.png"       # facoltativo
---

Testo del capitolo in markdown.
```

Campi obbligatori: `title`, `date`, `status`. Gli altri sono facoltativi ma consigliati.

## Corpo del capitolo

- 200-600 parole. Prima persona, italiano, concreto.
- Struttura libera, ma di solito: da dove si parte, cosa si è fatto, cosa è andato storto, cosa si è imparato.
- Citare i commit con l'hash breve, per esempio `a1b2c3d`.
- Immagini: `![didascalia](assets/nome.png)`. I percorsi relativi a `assets/` vengono riscritti dal sito. Si può scrivere anche `../assets/nome.png`.
- Diagrammi: blocchi di codice Mermaid. Il sito li mostra come codice se non è attivo il rendering.

## `.state.json`

```json
{
  "version": 1,
  "lastCommit": "e4f5a6b7c8d9e0f1a2b3c4d5e6f7a8b9c0d1e2f3",
  "generatedAt": "2026-12-13T21:00:00Z",
  "entries": {
    "entries/2019-03-prima-versione.md": { "sha": "…sha256 del file generato…", "locked": false }
  }
}
```

- `lastCommit` è l'ultimo commit già coperto da un capitolo.
- `sha` è l'hash del file appena generato. Se cambia, il file è stato modificato a mano e il generatore non lo tocca.
- `locked: true` blocca il file anche se l'hash combacia.

## Regole di pubblicazione

Il sito pubblica solo i capitoli con `status: "published"`. Per vedere anche le bozze in anteprima locale si usa `node scripts/aggregate.mjs --include-drafts`.
