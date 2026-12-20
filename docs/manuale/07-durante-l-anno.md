# Durante l'anno

L'orario definitivo si può ritoccare a mano, conservare in più versioni e aggiornare quando un docente viene sostituito o cambia una sua disponibilità.

## Modificare a mano

Nella scheda **Orario definitivo**, **Modifica a mano** attiva le modifiche.

1. Clicca una lezione: le caselle in cui può andare si colorano. **Verde**: l'orario migliora (verde chiaro: resta uguale); **giallo**: peggiora; **rosso**: crea un problema bloccante (per esempio il docente è già in un'altra classe).
2. Clicca la casella: la lezione si sposta. Se nella casella c'è una lezione di un'altra materia, le due si scambiano.
3. **Esc** (o un altro clic sulla lezione) la lascia dov'è.

![La modifica a mano](img/modifica-a-mano.png)

Le lezioni spostate a mano restano **fisse** (il pallino ●): se rigeneri l'orario, restano dove le hai messe. **Fissa** e **Sblocca** fissano o liberano una lezione senza spostarla. **Annulla modifica** torna indietro di un passo. **Fine modifiche** torna alla consultazione.

## Le versioni

**Salva versione** conserva una copia dell'orario di adesso, con i dati di adesso e una nota (per esempio «orario di settembre»). Campanella salva una versione anche da solo, prima di una sostituzione e prima di sostituire l'orario definitivo con un'altra bozza.

**Storico** elenca le versioni: **Vedi** la mostra (e la si può stampare), **Ripristina** ci torna, il cestino la elimina. Tornando a una versione tornano anche i dati di allora (docenti, materie, regole); l'orario di adesso resta nello storico.

![Lo storico delle versioni](img/storico.png)

## Sostituire un docente

Per una supplenza lunga, un trasferimento, una maternità: in **Dati → Docenti**, il pulsante con le frecce accanto al docente.

1. Scrivi chi arriva e da quale giorno.
2. Scegli se le regole del docente valgono anche per chi lo sostituisce.
3. **Sostituisci**: chi arriva prende le lezioni e il posto nell'orario, con una nota «Sostituisce … dal …». L'orario di prima resta nello storico.

![La sostituzione di un docente](img/sostituzione.png)

## Un cambio che tocca l'orario

Se cambia qualcosa (un docente che non può più il lunedì, una materia con più ore), non serve rifare tutto l'orario: prima aggiorna i dati (la regola nuova, la lezione nuova), poi in **Bozze** spunta **Parti dall'orario definitivo e cambia il meno possibile** e genera. Campanella parte dall'orario definitivo e sposta solo le lezioni che servono per rispettare il cambio: di solito poche, anche in una scuola grande. Le lezioni fissate a mano restano dove sono.

![Cambiare il meno possibile](img/rigenera-alcuni.png)

Se non ci riesce (con il motore di riserva, o se il cambio è impossibile insieme alle altre regole), la bozza resta uguale all'orario definitivo, con gli avvisi che dicono cosa non torna: niente peggiora.

Poi si sceglie la nuova bozza come definitivo, come sempre: quello di prima resta nello storico.
