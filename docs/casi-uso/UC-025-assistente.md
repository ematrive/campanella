# UC-025 — L'assistente, in ogni pagina

| Campo | Valore |
|---|---|
| **Area** | AI |
| **Attore** | Referente orario |
| **Frequenza** | Quando non si sa come fare una cosa |
| **Stato** | automatizzato |
| **Test** | [tests/casi-uso/uc-025-assistente.spec.ts](../../tests/casi-uso/uc-025-assistente.spec.ts) |

## Precondizioni
- La demo per i docenti aperta, senza chiave di OpenRouter (la si inserisce in A2). Nel test OpenRouter è un server finto (`fixtures.ts`): a una domanda con un codice di docente risponde con la regola «non prima delle 10 il lunedì» e il capitolo sulle regole; a una domanda sugli avvisi con «Risolvi gli avvisi».

## Postcondizioni
- Nessuna, finché l'utente non sceglie un'azione: le regole si aggiungono solo con «Aggiungi».

## Trigger
L'utente, su una pagina qualsiasi, vuole sapere come fare una cosa o perché succede qualcosa.

## Scenario principale
1. «Assistente» nell'intestazione apre la colonna a destra, che resta aperta cambiando pagina.
2. Nelle regole di Anna Bellandi, la domanda «come faccio a dire che Anna Bellandi il lunedì non può prima delle 10?»: la risposta, con il nome rimesso a posto; al motore arrivano la pagina («Pagina: Dati.», «Docente in vista» con le sue regole) e la domanda, con i docenti come codici.
3. Sotto la risposta la regola proposta, spuntabile: «Aggiungi 1 regola» la aggiunge ai dati.
4. «Leggi «Le regole dei docenti»» apre il capitolo della guida.
5. Sull'orario definitivo, una domanda sugli avvisi: l'azione «Risolvi gli avvisi» apre la finestra dei rimedi.

## Scenari alternativi
- **A1 — Dalla guida**: chiusa la colonna, «Chiedi alla guida» la riapre con la conversazione di prima; il cestino («Nuova conversazione») la azzera.
- **A2 — Senza AI**: la colonna dice che serve la chiave; inserita nelle Impostazioni, l'avviso sparisce senza riaprire la colonna.
- **A3 — Proposte non valide**: un docente sconosciuto, un capitolo che non c'è, una regola fuori catalogo vengono scartati e detti sotto la risposta (verificato dal test del backend).

## Regole
- Al motore arrivano il manuale nella lingua dell'interfaccia (senza immagini), il riassunto della pagina (`assistant::context`: anno in breve, codici dei docenti, docente in vista con le sue regole, avvisi dell'orario in vista) e gli ultimi dieci messaggi, con i nomi nascosti (`ai::Pseudonyms`).
- Le azioni sono di un elenco chiuso (`open_chapter`, `go`, `add_rules`, `open_remedies`, `open_compare`), controllate dal backend e fatte solo con un clic.
- La conversazione resta in memoria finché l'app è aperta, legata a istituto e anno: cambiandoli ne comincia una nuova (le regole proposte valgono per l'anno in cui sono nate).

## Criteri di validazione
- [x] La colonna resta aperta passando da Dati a Regole.
- [x] A2: l'avviso della chiave sparisce appena la chiave è salvata.
- [x] Risposta con il nome; nel corpo inviato «Pagina: Dati.» e «Docente in vista», nessun «Bellandi».
- [x] La regola compare nell'elenco solo dopo «Aggiungi 1 regola».
- [x] Il capitolo si apre; «Risolvi gli avvisi» apre la finestra.
- [x] «Chiedi alla guida» riapre la colonna con 4 messaggi; il cestino li toglie.

## Riferimenti
- Interfaccia: `src/features/assistant/Assistant.tsx`, `src/lib/pageContext.ts`, `src/App.tsx`
- Backend: `ai_chat` (`crates/campanella-app/src/api.rs`), `crates/campanella-app/src/assistant.rs`
- Manuale: [Introduzione](../manuale/01-introduzione.md)
