# L'orario definitivo

## Scegliere la bozza

Quando una bozza ti convince, premi **Scegli come definitivo**. Nell'elenco la bozza prende l'etichetta **Definitivo** e la scheda **Orario definitivo** la mostra. Se c'era già un orario definitivo, Campanella chiede conferma prima di sostituirlo.

![L'orario definitivo](img/definitivo.png)

Gli avvisi dell'orario definitivo sono sempre aggiornati: se cambiano i dati (per esempio una nuova regola), gli avvisi lo dicono subito.

**Togli definitivo** toglie la scelta; la bozza da cui veniva resta tra le bozze. Se scegli un'altra bozza al posto del definitivo, quello di prima resta nello **Storico**.

Per ritoccare l'orario a mano, conservarne le versioni o sostituire un docente, vedi [Durante l'anno](07-durante-l-anno.md).

## Risolvere gli avvisi

Se l'orario ha avvisi bloccanti o gravi, **Risolvi gli avvisi** (nell'orario definitivo e in ogni bozza) aiuta a capire cosa fare.

**Cerca rimedi** prova da solo, senza AI: prima ricalcola l'orario con le stesse regole partendo da quello attuale, poi alleggerisce una alla volta le regole coinvolte (da obbligatoria a importante, da importante a preferenza) e ricalcola ogni volta. Ci vogliono una decina di secondi a prova. Restano solo i cambi che migliorano davvero (un cambio di regola solo se fa meglio del semplice ricalcolo), ognuno con gli avvisi prima e dopo, quante lezioni si spostano, cosa si risolve e cosa si perde in cambio.

![I rimedi verificati](img/rimedi.png)

**Applica** cambia la regola e salva l'orario trovato come nuova bozza: lo trovi in **Bozze**, da guardare e scegliere come definitivo se ti convince. L'orario definitivo non cambia da solo. Prima di applicare un rimedio che alleggerisce la regola di un docente, è meglio parlarne con lui.

**Spiega gli avvisi** chiede all'AI di spiegare a parole perché ci sono gli avvisi e cosa puoi fare, tenendo conto dei rimedi già trovati. Serve la chiave di OpenRouter (vedi [Le regole dei docenti](04-regole.md)). All'AI arrivano gli avvisi, le regole dei docenti coinvolti e gli orari delle campanelle, con i docenti al posto dei nomi come codici (D1, D2…); i nomi tornano al loro posto sul tuo computer.

![La spiegazione degli avvisi](img/spiegazione-avvisi.png)

## Consultare l'orario

- **Classi** o **Docenti**: scegli come guardare l'orario.
- Scegli la classe o il docente dall'elenco, oppure scorri con le frecce.
- Le classi con lo stesso nome in plessi diversi (la 1A della primaria e la 1A della secondaria) sono distinte dal nome del plesso.
- Le caselle a righe sono ore in cui il plesso della classe non fa lezione.

![L'orario di una classe](img/orario-classe.png)

Nell'orario di un docente che lavora in più plessi, sotto ogni lezione c'è il plesso: così si vede a colpo d'occhio quando si sposta.

![L'orario di un docente su due plessi](img/orario-docente.png)

## Stampare

- **Stampa**: l'orario della classe o del docente che stai guardando.
- **Stampa tutte le classi** / **Stampa tutti i docenti**: una pagina A4 orizzontale per ciascuno.

La pagina si apre nel browser, con la finestra di stampa: da lì stampi su carta oppure scegli **Salva come PDF** per avere un file da mandare o pubblicare. Ogni pagina riporta l'istituto, l'anno scolastico e se si tratta dell'orario definitivo o di una bozza.
