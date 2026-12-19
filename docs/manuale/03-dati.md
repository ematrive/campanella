# I dati di un anno scolastico

La scheda **Dati** mostra tutto ciò da cui nasce l'orario. In cima c'è il riepilogo: plessi, docenti, classi, ore settimanali, lezioni e regole.

![I dati della scuola di esempio](img/dati.png)

## Plessi

Ogni plesso ha il suo **ordine di scuola** e la sua **campanella**: i giorni di apertura e le ore di ogni giorno, con l'orario di inizio e di fine. Plessi diversi possono avere ore diverse (la primaria che entra alle 8:15, la secondaria alle 8:00): Campanella le confronta per orario, non per numero d'ora. Tra plessi in paesi diversi conta anche il **tempo di viaggio** di chi si sposta.

## Docenti

Per ogni docente: le ore settimanali, i plessi in cui lavora e cosa insegna (materia, classi, ore).

## Classi e materie

Per ogni classe: il plesso, le ore settimanali e le materie, ognuna con le sue ore e i suoi docenti. Una materia può essere divisa in lezioni da più ore di fila (per esempio un laboratorio da due ore). Le **compresenze** (sostegno, doppio docente all'infanzia) sono ore in cui il docente è con la classe insieme a un collega.

## Regole dei docenti

Le esigenze dei docenti diventano **regole**, scritte in parole, ognuna con il suo peso:

| Peso | Significato | Se non è rispettata |
|---|---|---|
| **Obbligatoria** | Va rispettata sempre (un giorno di servizio in un'altra scuola, un permesso). | avviso **bloccante** |
| **Importante** | Da rispettare, salvo non ci sia altro modo. | avviso **grave** |
| **Preferenza** | Se possibile. | avviso **lieve** |

I tipi di regola sono: indisponibilità in un giorno o in una fascia oraria; giorni liberi; massimo e minimo di ore al giorno; massimo di ore buche alla settimana; massimo di ore di fila; massimo di cambi di plesso in un giorno.

## Dati da controllare

Se qualcosa nei dati non torna (una classe con più ore di quelle che il plesso offre, un docente che non esiste), Campanella lo segnala in cima alla scheda. Gli errori gravi impediscono di generare le bozze finché non sono corretti.
