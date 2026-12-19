# UC-010 — Leggere la guida e cambiare lingua

| Campo | Valore |
|---|---|
| **Area** | Aiuto |
| **Attore** | Tutti |
| **Frequenza** | Ogni tanto |
| **Stato** | automatizzato |
| **Test** | [tests/casi-uso/uc-010-lingua-e-guida.spec.ts](../../tests/casi-uso/uc-010-lingua-e-guida.spec.ts) |

## Precondizioni
- Nessuna (la guida si apre anche senza istituti).

## Postcondizioni
- La lingua scelta resta per le volte successive.

## Trigger
L'utente cerca aiuto, o preferisce l'interfaccia in un'altra lingua.

## Scenario principale
1. Dal benvenuto, «Leggi la guida» apre la guida: capitoli a sinistra, testo a destra.
2. La ricerca filtra i capitoli («Niente trovato.» se nessun capitolo contiene il testo); il pulsante con la freccia passa al capitolo dopo; Esc chiude la guida.
3. In Impostazioni l'utente cambia lingua: l'interfaccia cambia subito; poi torna alla lingua di prima.

## Scenari alternativi
- **A1 — Guida dall'istituto aperto**: il pulsante con il libro in alto apre la stessa guida.

## Regole
- La guida è il manuale di `docs/manuale` (italiano) o `docs/manual` (inglese), con le stesse immagini: quello che si legge nell'app è quello che si legge su GitHub.
- «Come il sistema» segue la lingua del computer (italiano per l'italiano, inglese per le altre).

## Criteri di validazione
- [x] La guida ha almeno un capitolo e mostra un titolo.
- [x] Ricerca con risultati e senza; «Avanti» cambia capitolo; Esc chiude.
- [x] Dopo il cambio di lingua il benvenuto è nell'altra lingua; tornando indietro, di nuovo nella lingua di partenza.

## Riferimenti
- Interfaccia: `src/features/help/Guide.tsx`, `src/features/settings/SettingsDialog.tsx`, `src/i18n/index.ts`
- Manuale: [Introduzione](../manuale/01-introduzione.md)
