---
name: diary-writer
description: Scrive o aggiorna il "diario" di un repository git, cioè capitoli in markdown che raccontano il percorso del progetto a partire dai suoi commit. Usala quando l'utente chiede di creare, aggiornare o rivedere il diario di un repo, di ricostruire la storia di un progetto dai commit, o di preparare un capitolo per il sito diario. I capitoli vanno su un ramo orfano separato (`diary`), mai sul ramo principale.
---

# diary-writer

Trasforma la storia git di un repository in un diario leggibile. Il risultato vive su un ramo orfano `diary`, in una cartella `diary/`, così il codice del progetto non viene toccato. Un sito esterno (il repo `diary-site`) raccoglie poi i diari di tutti i repo.

Il formato esatto dei file è in `references/format.md`. Leggilo prima di scrivere il primo capitolo.

## Regole che valgono sempre

1. Non toccare mai il ramo principale. Tutto quello che scrivi va nel worktree del ramo `diary`.
2. Non fare `git push` a meno che l'utente lo chieda esplicitamente in questa conversazione.
3. Ogni capitolo nuovo nasce con `status: draft`. Solo l'utente lo porta a `published`.
4. Non sovrascrivere un capitolo modificato a mano. Prima di riscrivere un file controlla l'hash in `.state.json` (vedi sotto): se il file è diverso da quello che avevi scritto, o ha `locked: true`, lascialo com'è.
5. Non inventare. Se i messaggi dei commit sono vaghi ("fix", "wip") e il diff non chiarisce il perché di una scelta, scrivi che è una ricostruzione (`reconstructed: true`) e usa formule caute ("sembra che", "probabilmente"). Nessuna motivazione, data o risultato che non si ricavi dai commit o dai file.
6. Non copiare nel diario segreti, chiavi, token, indirizzi email di terze persone, nomi di clienti o dati personali. Se un diff ne contiene, descrivi il fatto senza riportare il valore.
7. Immagini: usa solo quelle che esistono già nel repo (screenshot, diagrammi) copiandole in `diary/assets/`. Non generare screenshot finti. Se serve schematizzare, usa un diagramma Mermaid nel markdown.
8. Lingua: italiano, salvo che l'utente dica altro. Tono: diario personale, prima persona singolare, concreto, senza enfasi pubblicitaria.

## Procedura

### 1. Preparazione

- Verifica di essere dentro un repo git (`git rev-parse --show-toplevel`).
- Esegui `bash <cartella-della-skill>/scripts/init-diary.sh`. Crea (o riusa) il ramo orfano `diary` e un worktree accanto al repo, in `../<nome-repo>-diary`. L'ultima riga stampata è `WORKTREE=<percorso>`. Lavora solo lì dentro.
- Leggi `<worktree>/diary/.state.json` se esiste. Se non esiste siamo in modalità iniziale (nessun commit ancora coperto).

### 2. Raccolta dei commit

Esegui:

```
node <cartella-della-skill>/scripts/collect-commits.mjs --repo <percorso-del-repo> --since <lastCommit oppure niente>
```

Lo script stampa un JSON con i commit non ancora coperti, già raggruppati in capitoli candidati (per pause nel tempo e per dimensione), le etichette dei tag, e un riepilogo degli autori.

- Se ci sono più autori, chiedi all'utente quali commit sono suoi, salvo che sia ovvio. Il diario racconta il suo lavoro; gli altri contributi si citano in modo neutro.
- Per repo molto grandi non scrivere tutto in una volta. Proponi all'utente di procedere per periodi (per esempio un anno alla volta) e fermati dopo ogni blocco.
- Puoi unire o dividere i capitoli candidati se il racconto lo richiede, ma ogni commit deve finire in un solo capitolo.

### 3. Capire cosa è successo

Per ogni capitolo leggi i messaggi dei commit e, dove serve, i diff (`git show <hash> --stat`, poi i file più significativi). Cerca:

- cosa si voleva ottenere e cosa è cambiato davvero;
- i cambi di direzione (riscritture, abbandoni, migrazioni di libreria o linguaggio);
- i problemi incontrati e come sono stati risolti, solo se emergono dai commit;
- cosa ha funzionato e cosa no.

Se un punto resta oscuro e l'utente è presente, chiedigli una riga di contesto invece di indovinare. Una frase sua vale più di un paragrafo ricostruito.

### 4. Scrivere i capitoli

Per ogni capitolo crea `diary/entries/AAAA-MM-<slug>.md` nel worktree, secondo `references/format.md`:

- il blocco iniziale con titolo, data, riassunto, tag, `status: draft`, intervallo di commit;
- un testo di 200-600 parole: situazione di partenza, cosa si è fatto, cosa si è imparato, come si chiude il capitolo;
- gli hash dei commit citati in forma breve (7 caratteri), così si può risalire al codice;
- `reconstructed: true` quando una parte consistente è dedotta.

Alla prima esecuzione crea anche `diary/index.md` con titolo, riassunto del progetto in due righe, stato (`attivo`, `in pausa` o `finito`) e stack, ricavati da README, file di configurazione e storia. Se esiste già, non cambiarlo se non richiesto.

### 5. Controllo e salvataggio

- Esegui `node <cartella-della-skill>/scripts/check-diary.mjs <worktree>/diary`. Risolvi errori e segnalazioni su segreti prima di salvare.
- Aggiorna `diary/.state.json`: `lastCommit` con l'ultimo commit coperto, `generatedAt`, e per ogni capitolo scritto `entries["<file>"] = { "sha": "<sha256 del contenuto>", "locked": false }`. Calcola lo sha con `shasum -a 256` sul file finito.
- Fai un commit nel worktree: `git -C <worktree> add -A && git -C <worktree> commit -m "diary: <riassunto breve>"`.

### 6. Chiusura

Dì all'utente, in poche righe: quanti capitoli hai scritto, quali periodi coprono, quali sono ricostruiti e cosa va controllato con più attenzione, e come pubblicare (portare i file a `status: published`, poi `git push origin diary` quando vuole). Non fare il push tu.

## Aggiornamenti successivi

Se `.state.json` ha già un `lastCommit`, parti da lì. Non riscrivere i capitoli esistenti: aggiungine di nuovi. Se i nuovi commit continuano chiaramente l'ultimo capitolo ancora `draft` e non modificato a mano, puoi estenderlo; in ogni altro caso crea un capitolo nuovo.

## Se l'utente chiede una revisione

Quando l'utente chiede di rivedere un capitolo (tono, errori, tagli), modifica solo quello. Dopo l'intervento mettilo `locked: true` in `.state.json` se l'utente dice che ora è definitivo.
