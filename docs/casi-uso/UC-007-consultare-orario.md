# UC-007 — Consultare l'orario per classe e per docente

| Campo | Valore |
|---|---|
| **Area** | Orario |
| **Attore** | Referente orario, chi consulta |
| **Frequenza** | Spesso |
| **Stato** | automatizzato |
| **Test** | [tests/casi-uso/uc-007-consultare-orario.spec.ts](../../tests/casi-uso/uc-007-consultare-orario.spec.ts) |

## Precondizioni
- L'anno ha un orario definitivo (qui: una bozza da 10 secondi scelta come definitivo).

## Postcondizioni
- Nessuna modifica ai dati; l'ultima vista scelta (classi o docenti, e chi) resta per la volta dopo.

## Trigger
Qualcuno vuole sapere dove deve essere una classe o un docente.

## Scenario principale
1. Vista «Classi»: l'utente sceglie la classe; la griglia ha i giorni di apertura del plesso come colonne e le ore come righe (2B, secondaria: da lunedì a venerdì, 6 ore dalle 8:00). A destra gli avvisi della classe.
2. Le classi con lo stesso nome in plessi diversi si distinguono dal nome del plesso («1A · Primaria Collodi», «1A · Secondaria Fermi»).
3. «Successivo» e «Precedente» scorrono le classi.
4. Vista «Docenti»: per un docente su più plessi, ogni lezione mostra il plesso.
5. Riaperta l'app, la vista è quella lasciata.

## Scenari alternativi
- **A1 — Ore che il plesso non ha**: nelle classi, le caselle in cui il plesso non fa lezione sono a righe.
- **A2 — Lezioni senza posto**: sotto la griglia sono elencate le lezioni della classe o del docente rimaste senza posto.
- **A3 — Sovrapposizioni**: una casella con due lezioni è evidenziata in rosso.

## Regole
- Un docente con tutte le lezioni ancora da mettere in orario vede comunque la settimana dei suoi plessi (vuota), con le lezioni da collocare a parte (`week` in `src/lib/grid.ts`).
- Le righe sono gli orari reali delle ore: plessi con campanelle diverse danno righe diverse nella vista del docente.

## Criteri di validazione
- [x] Colonne da lunedì a venerdì, niente sabato; 6 righe, la prima 8:00–9:00.
- [x] Titolo «Avvisi per 2B».
- [x] Elenco classi con le due 1A distinte dal plesso.
- [x] Un docente in orario in due plessi (il docente di religione, se la bozza ha messo in orario le sue lezioni) vede il nome di tutti e due i plessi e le sue materie.
- [x] Dopo il ricaricamento il docente scelto è ancora quello.

## Riferimenti
- Interfaccia: `src/features/timetable/TimetablePane.tsx`, `WeekTable.tsx`, `src/lib/grid.ts`
- Manuale: [L'orario definitivo](../manuale/06-orario-definitivo.md)
