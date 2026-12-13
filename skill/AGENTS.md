# Istruzioni per Codex: scrivere il diario di un repository

Questo file è la versione per Codex della skill `diary-writer`. Copia il contenuto nel file `AGENTS.md` del repo (o in `~/.codex/AGENTS.md`) e chiedi a Codex: "Scrivi o aggiorna il diario di questo repo". Gli script citati sono in `skill/diary-writer/scripts/` di questo repo; indica a Codex il percorso corretto sul tuo computer.

Il formato dei file è in `skill/diary-writer/references/format.md`. Leggilo prima di scrivere.

## Obiettivo

Trasformare la storia git del repo in capitoli markdown che raccontano il percorso del progetto. I capitoli stanno su un ramo orfano `diary`, nella cartella `diary/`. Il ramo principale non va mai modificato.

## Regole

1. Lavora solo nel worktree del ramo `diary`, mai sul ramo principale.
2. Non fare `git push` se l'utente non lo chiede esplicitamente.
3. Ogni capitolo nuovo ha `status: draft`. Solo l'utente lo porta a `published`.
4. Non sovrascrivere capitoli modificati a mano: confronta lo sha256 del file con quello in `diary/.state.json`; se è diverso, o c'è `locked: true`, non toccarlo.
5. Non inventare. Se i commit sono vaghi, scrivi `reconstructed: true` e usa formule caute. Niente motivazioni o risultati che non si ricavino da commit e file.
6. Non riportare segreti, token, email di terzi, nomi di clienti o dati personali.
7. Immagini: solo quelle già presenti nel repo, copiate in `diary/assets/`. Per gli schemi usa diagrammi Mermaid.
8. Lingua: italiano, prima persona singolare, tono da diario, concreto.

## Procedura

1. Esegui `bash <skill>/scripts/init-diary.sh`. Crea il ramo orfano `diary` e un worktree in `../<nome-repo>-diary`. Leggi `WORKTREE=` dall'ultima riga.
2. Leggi `<worktree>/diary/.state.json`. Se `lastCommit` è nullo, parti dall'inizio.
3. Esegui `node <skill>/scripts/collect-commits.mjs --repo <repo> --since <lastCommit>`. Ottieni commit raggruppati in capitoli candidati e il riepilogo degli autori. Se ci sono più autori, chiedi all'utente quali commit sono suoi. Per repo grandi procedi un periodo alla volta.
4. Per ogni capitolo leggi i messaggi e, dove serve, i diff (`git show <hash> --stat`). Se un punto è oscuro, chiedi all'utente una riga di contesto.
5. Scrivi `diary/entries/AAAA-MM-<slug>.md` nel worktree: titolo, data, riassunto, tag, `status: draft`, intervallo di commit, poi 200-600 parole (situazione di partenza, cosa si è fatto, cosa è andato storto, cosa si è imparato), citando gli hash a 7 caratteri.
6. Alla prima esecuzione crea anche `diary/index.md` (titolo, riassunto, stato, stack).
7. Esegui `node <skill>/scripts/check-diary.mjs <worktree>/diary` e risolvi errori e segnalazioni su segreti.
8. Aggiorna `diary/.state.json` (`lastCommit`, `generatedAt`, sha256 di ogni capitolo scritto) e fai un commit nel worktree: `diary: <riassunto breve>`.
9. Riferisci all'utente quanti capitoli hai scritto, quali sono ricostruiti, cosa controllare, e come pubblicare. Non fare il push.
