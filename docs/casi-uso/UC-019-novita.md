# UC-019 — Le novità dopo un aggiornamento

| Campo | Valore |
|---|---|
| **Area** | Aiuto |
| **Attore** | Tutti |
| **Frequenza** | A ogni aggiornamento |
| **Stato** | automatizzato |
| **Test** | [tests/casi-uso/uc-019-novita.spec.ts](../../tests/casi-uso/uc-019-novita.spec.ts) |

## Precondizioni
- L'app è stata aggiornata: la versione usata l'ultima volta (salvata sul computer) è più vecchia di quella attuale. Nel test si scrive «0.0.9» come versione vista l'ultima volta.

## Postcondizioni
- La versione attuale è segnata come vista: le novità non ricompaiono al prossimo avvio.

## Trigger
Il primo avvio dopo un aggiornamento; oppure l'utente vuole rileggere le novità.

## Scenario principale
1. All'avvio compare «Novità di questo aggiornamento», con le versioni uscite dopo quella usata l'ultima volta (la 0.1.0 e cosa contiene).
2. Chiusa, al riavvio non ricompare.
3. In Impostazioni, «Novità» mostra le novità di tutte le versioni.

## Scenari alternativi
- **A1 — Primo avvio in assoluto**: nessuna versione vista prima, nessuna finestra (non c'è un «prima» da confrontare).

## Regole
- Le novità sono quelle di `CHANGELOG.md` / `CHANGELOG.en.md` (sezioni `## X.Y.Z — data`), nella lingua dell'interfaccia; le sezioni non ancora rilasciate non si mostrano.
- L'avviso di aggiornamento all'avvio (plugin updater di Tauri, `src/lib/update.ts`) mostra le note del rilascio su GitHub, scritte da `scripts/release-notes.mjs` dagli stessi CHANGELOG; non si prova qui perché esiste solo nell'app installata.

## Criteri di validazione
- [x] Con «0.0.9» vista l'ultima volta, la finestra mostra la versione 0.1.0.
- [x] Al riavvio la finestra non c'è.
- [x] Senza versione vista (primo avvio), nessuna finestra.
- [x] Da Impostazioni → Novità, la finestra con tutte le versioni.

## Riferimenti
- Interfaccia: `src/features/news/NewsDialog.tsx`, `src/lib/changelog.ts`, `src/lib/update.ts`, `src/features/settings/SettingsDialog.tsx`
- Rilascio: `.github/workflows/release.yml`, `scripts/release-notes.mjs`, `docs/rilascio.md`
- Manuale: [Primi passi](../manuale/02-primi-passi.md)
