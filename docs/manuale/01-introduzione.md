# Introduzione

Campanella prepara l'**orario settimanale dei docenti** di una scuola o di un istituto comprensivo: infanzia, primaria e secondaria di primo grado, anche con plessi in paesi diversi.

L'idea è semplice: tu dici **chi insegna cosa, in quali classi e per quante ore**, e quali esigenze ha ogni docente; Campanella cerca gli orari che rispettano tutto, o quasi, e ti dice con chiarezza **cosa non è riuscito a rispettare**.

## Come si lavora

1. **Un istituto, un file.** Tutti i dati di un istituto stanno in un solo file `.cmpn`, salvato dove vuoi tu. Copiare quel file è la copia di sicurezza.
2. **Un anno scolastico alla volta.** Dentro l'istituto ci sono gli anni scolastici (2026/27, 2027/28…). Ogni anno ha i suoi plessi, docenti, classi, materie e regole; il nuovo anno parte dalla copia del precedente.
3. **Le bozze.** Con un pulsante Campanella genera più bozze di orario, ognuna diversa dalle altre, ordinate dalla migliore.
4. **Gli avvisi.** Ogni bozza ha i suoi avvisi: **bloccanti** (una regola obbligatoria non rispettata, una lezione senza posto), **gravi** (una regola importante) e **lievi** (una preferenza).
5. **L'orario definitivo.** Scegli la bozza che preferisci: diventa l'orario definitivo dell'anno, da consultare e stampare classe per classe o docente per docente.

## Cosa c'è in questa versione

Il percorso completo: inserire i dati (plessi, docenti, classi, materie), scrivere le regole dei docenti (con il modulo o a parole), generare le bozze, confrontarle, scegliere il definitivo, ritoccarlo a mano, stamparlo; durante l'anno, sostituire un docente e conservare le versioni dell'orario. Il **Backup** salva tutto in un file. Per provare senza dati veri ci sono la **scuola di esempio** e la **demo per i docenti**.

## Questa guida

La guida è sempre a portata di mano dal pulsante con il libro in alto a destra. A sinistra ci sono i capitoli e la ricerca.

![La guida dentro l'app](img/guida.png)

**Chiedi alla guida** risponde a una domanda scritta a parole («come faccio a dare il sabato libero a un docente?») con l'aiuto dell'AI: la risposta viene da questo manuale e finisce con i capitoli da leggere, che si aprono con un clic. All'AI arrivano solo la domanda e il manuale, niente dati della scuola: non scrivere nomi di docenti nella domanda. Serve l'AI configurata in **Impostazioni** (vedi sotto). Con un istituto aperto, invece, **Chiedi alla guida** apre l'assistente (vedi sotto), che sa anche in che pagina sei.

![Chiedi alla guida](img/chiedi-alla-guida.png)

## L'AI in Campanella

L'AI aiuta in più punti, sempre facoltativi: le regole scritte a parole e le [richieste di tutti](04-regole.md), la [spiegazione degli avvisi](06-orario-definitivo.md), il [riassunto del confronto tra bozze](05-bozze.md), questa guida e l'assistente. Vale sempre lo stesso principio: l'AI propone, Campanella controlla e tu confermi. I nomi dei docenti non partono mai: al loro posto ci sono codici (D1, D2… o «[DOCENTE]»), e ogni finestra mostra il testo inviato. Senza AI tutto il resto funziona.

In **Impostazioni**, **Chi risponde alle richieste all'AI** sceglie il motore:

- **OpenRouter**, con una chiave (a consumo, pochi centesimi ogni cento richieste) e il modello scelto lì; le richieste chiedono a OpenRouter di non conservare i dati;
- un **agente installato sul computer**: **Claude Code**, **Codex** (OpenAI) o **Antigravity CLI** (Google). Risponde con il tuo abbonamento o piano gratuito, senza chiave e senza crediti di OpenRouter, con il modello predefinito dell'agente; valgono i termini del suo servizio. Campanella lo avvia ogni volta in una cartella temporanea vuota: Claude Code senza strumenti, Codex in sola lettura, Antigravity CLI nella sua sandbox. Restano agenti che girano sul tuo computer con il tuo account: i dati che ricevono sono già con i codici al posto dei nomi. Gli agenti non installati sono in grigio, con il link per installarli; dopo l'installazione aprili una volta nel terminale per accedere al tuo account.

**Prova** manda una domanda minima al motore scelto e dice se risponde.

![La scelta del motore dell'AI](img/motore-ai.png)

## L'assistente

Il pulsante **Assistente** in alto apre a destra una colonna con una chat, che resta aperta mentre passi da una pagina all'altra. Chiedi come fare una cosa («come do il venerdì libero a un docente?», «perché ci sono avvisi gravi?»): l'assistente risponde a partire da questo manuale e da quello che stai guardando (la scheda, la bozza o l'orario definitivo con i suoi avvisi, il docente scelto con le sue regole).

Sotto la risposta può proporre delle azioni: aprire un capitolo della guida, portarti a una pagina, aggiungere delle regole a un docente (si sceglie quali, e si aggiungono solo con **Aggiungi**), aprire **Risolvi gli avvisi** o il confronto tra due bozze. Non fa niente da solo: ogni azione è un pulsante che premi tu.

![L'assistente accanto alle regole di un docente](img/assistente.png)

Usa il motore scelto in **Impostazioni** (OpenRouter o un agente installato). Come sempre i nomi dei docenti partono come codici, e sotto ogni risposta c'è il testo inviato. La conversazione resta finché l'app è aperta; il cestino la azzera. Dalla guida, **Chiedi alla guida** apre l'assistente quando c'è un istituto aperto.
