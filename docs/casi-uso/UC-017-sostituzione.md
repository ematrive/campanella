# UC-017 — Sostituire un docente durante l'anno, con lo storico delle versioni

| Campo | Valore |
|---|---|
| **Area** | Durante l'anno |
| **Attore** | Referente orario |
| **Frequenza** | A ogni supplenza lunga, trasferimento, maternità |
| **Stato** | automatizzato |
| **Test** | [tests/casi-uso/uc-017-sostituzione.spec.ts](../../tests/casi-uso/uc-017-sostituzione.spec.ts) |

## Precondizioni
- La demo aperta, con orario definitivo.

## Postcondizioni
- Il supplente ha le lezioni del docente sostituito; l'orario di prima è nello storico.

## Trigger
Un docente lascia il posto a un supplente da una certa data.

## Scenario principale
1. In «Dati → Docenti», «Sostituisci» accanto a Sara Lombardi: chi arriva, da quando, e se tenere le sue regole.
2. Al suo posto c'è Giorgia Fabbri, con le stesse ore e la nota «Sostituisce Sara Lombardi dal 11/01/2027».
3. Nell'orario definitivo la supplente ha le lezioni di prima.
4. Lo storico ha la versione «Prima della sostituzione…», che si può vedere (con l'orario della docente di allora) e stampare.

## Scenari alternativi
- **A1 — «Salva versione»** con una nota: lo storico passa a due versioni.
- **A2 — Tornare a una versione**, con conferma: tornano anche i dati di allora (Sara Lombardi, senza la supplente).

## Regole
- Prima di una sostituzione, di un ripristino e quando una nuova bozza prende il posto del definitivo, l'app salva da sola una versione.

## Criteri di validazione
- [x] Nota, ore e lezioni della supplente; versione con la nota della sostituzione; ripristino dei dati.

## Riferimenti
- Interfaccia: `src/features/data/TeachersEditor.tsx` (`SubstituteDialog`), `src/features/final/FinalPane.tsx`
- Backend: `substitute`, `versions`, `version`, `version_save`, `version_restore`, `version_delete`; test `substitute_a_teacher_and_go_back`
- Manuale: [Durante l'anno](../manuale/07-durante-l-anno.md)
