# UC-014 — Fare un backup e ripristinarlo

| Campo | Valore |
|---|---|
| **Area** | Istituto |
| **Attore** | Referente orario |
| **Frequenza** | Spesso; il ripristino solo quando serve |
| **Stato** | automatizzato |
| **Test** | [tests/casi-uso/uc-014-backup.spec.ts](../../tests/casi-uso/uc-014-backup.spec.ts) |

## Precondizioni
- Un istituto aperto (la demo, con bozze e orario definitivo).

## Postcondizioni
- Un file `.campanella-backup` con tutto l'istituto; dal file si ricrea l'istituto identico.

## Trigger
L'utente vuole una copia di sicurezza, o passare il lavoro su un altro computer.

## Scenario principale
1. Il pulsante «Backup» chiede dove salvare e scrive il file: contiene anni, bozze e orario definitivo.
2. Dalla schermata iniziale, «Ripristina da un backup…» legge il file e mostra cosa contiene (istituto, anni, numero di bozze, orario definitivo).
3. «Ripristina» chiede dove salvare l'istituto e lo apre, con le bozze e l'orario definitivo.

## Scenari alternativi
- **A1 — Ripristinare sopra un file esistente** (anche quello aperto): il file viene sostituito con il contenuto del backup.
- **E1 — Un file che non è un backup**: l'app lo dice e non mostra il riepilogo.

## Regole
- Il backup è JSON (`kind: "campanella-backup"`, `format: 1`); un backup di una versione più nuova viene rifiutato.
- Il ripristino scrive prima un file temporaneo e poi lo rinomina: un errore a metà non rovina il file di prima.

## Criteri di validazione
- [x] Il file contiene 3 bozze e l'orario definitivo.
- [x] Dopo A1 il docente eliminato è di nuovo presente.

## Riferimenti
- Interfaccia: `src/App.tsx` (pulsante Backup), `src/features/welcome/Welcome.tsx`
- Backend: `backup_export`, `backup_read`, `backup_restore` (`crates/campanella-app/src/api.rs`, `backup.rs`)
- Manuale: [Backup e demo](../manuale/09-backup-e-demo.md)
