# I dati di un anno scolastico

La scheda **Dati** contiene tutto ciò da cui nasce l'orario. A sinistra ci sono le sezioni: **Riepilogo**, **Plessi**, **Docenti**, **Classi**, **Materie e ore**, **Regole**, **Spazi e spostamenti**. Ogni modifica si salva subito nel file dell'istituto.

![Il riepilogo dei dati](img/dati.png)

Il **Riepilogo** conta plessi, docenti, classi, ore e regole, e in cima segnala quello che non torna. In un anno ancora vuoto mostra **Da dove cominciare**: plessi, docenti, classi e materie, in quest'ordine.

## Plessi

**Nuovo plesso**: nome, paese, ordine di scuola (infanzia, primaria, secondaria) e la **campanella**, cioè le ore di lezione con l'orario di inizio e di fine e i giorni in cui ci sono.

![Un plesso con la sua campanella](img/dati-plesso.png)

- Per fare prima, scrivi l'ora di inizio, quante ore al giorno e quanti minuti dura un'ora, poi premi **Compila**: le ore si riempiono da sole, dal lunedì al venerdì (o anche il sabato).
- Le ore del pomeriggio (tempo pieno, tempo prolungato) si aggiungono sotto con **Aggiungi un'ora**, spuntando solo i giorni in cui ci sono.
- Plessi diversi possono avere ore diverse (la primaria che entra alle 8:15, la secondaria alle 8:00): Campanella le confronta per orario, non per numero d'ora.

Un plesso che ha ancora delle classi non si può eliminare.

## Docenti

L'elenco dei docenti con le **ore assegnate** (quelle che vengono dalle materie delle classi) confrontate con le **ore di servizio** (per esempio 18 per una cattedra intera). Se non tornano, il numero è in arancione e il Riepilogo lo segnala: è un avviso, non impedisce di generare l'orario.

- **Nuovo docente**: nome e cognome, ore di servizio (facoltative) e una nota (per esempio «completa all'IC di Borgonuovo»). Le note servono a chi legge; per cambiare l'orario servono le regole.
- **Incolla elenco**: un docente per riga, con le ore dopo un punto e virgola o una tabulazione. Si può copiare direttamente da un foglio di calcolo con due colonne (nome, ore).
- Il pulsante con le frecce serve per **sostituire** un docente durante l'anno: vedi [Durante l'anno](07-durante-l-anno.md).

Eliminando un docente le sue materie restano senza docente e le sue regole vengono eliminate.

## Classi

**Nuova classe**: nome (1A, 2B…), plesso e **ore di scuola**. Di solito la classe fa tutte le ore del plesso; per una classe che fa meno ore (per esempio senza i pomeriggi del tempo prolungato) scegli **Solo alcune ore** e togli le ore che non fa.

Per una classe nuova puoi **copiare le materie** di un'altra classe, con gli stessi docenti: poi cambi solo quello che serve. La colonna **Ore** confronta le ore di lezione con le ore di scuola: devono essere uguali.

## Materie e ore

Si sceglie la classe e si aggiungono le materie. Per ognuna:

- **Materia** e **docenti** (uno o più);
- **Lezioni**: come si dividono le ore settimanali. «2+1+1» vuol dire una lezione di due ore di fila e due lezioni di un'ora: 4 ore alla settimana;
- **Classi**: più classi dello stesso plesso fanno lezione insieme (classi aperte, religione e attività alternativa);
- **Tipo**: lezione della classe, oppure **in compresenza** (sostegno, potenziamento): il docente è in classe insieme al collega, e queste ore non contano tra quelle da riempire;
- **Spazio**: una palestra o un laboratorio che usa una classe alla volta;
- **Lezioni in giorni diversi**: se possibile, una sola lezione al giorno di quella materia.

![Una materia con le sue lezioni](img/dati-materia.png)

In cima c'è il conto della classe: ore di lezione su ore di scuola.

![Le materie di una classe](img/dati-materie.png)

## Spazi e spostamenti

- **Spazi condivisi**: palestre e laboratori. Due classi non li usano nella stessa ora.
- **Spostamenti tra plessi**: i minuti per andare da un plesso all'altro. Un docente non ha lezione in due plessi uno dopo l'altro se non c'è il tempo per spostarsi.

## Dati da controllare

Se qualcosa non torna (una classe con più o meno ore di lezione di quelle di scuola, una lezione più lunga della giornata), il Riepilogo lo scrive in rosso e le bozze non si possono generare finché non è corretto. Gli avvisi in arancione (ore di servizio) invece non bloccano.
