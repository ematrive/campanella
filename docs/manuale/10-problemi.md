# Problemi frequenti

## Sul Mac l'app non si apre la prima volta

Campanella non è firmata da Apple. La prima volta: clic destro sull'app → **Apri** → **Apri**. Se macOS dice che l'app «è danneggiata» o non offre «Apri»: Impostazioni di Sistema → Privacy e sicurezza → in fondo **Apri comunque**.

## La finestra resta vuota o nera

Se l'interfaccia non riesce a partire, dopo al massimo 20 secondi la finestra mostra **Campanella non è riuscita ad avviarsi** con il testo dell'errore: copialo (o fai una foto) e mandalo a chi ti ha dato l'app. Serve anche il file `campanella.log`, che sul Mac sta in `~/Library/Logs/app.campanella.desktop` (nel Finder: Vai → Vai alla cartella…). Campanella usa il motore di Safari: su Mac serve Safari 16.4 o più nuovo (Aggiornamento Software).

## «Motore di riserva in uso»

Campanella calcola gli orari con CP-SAT (OR-Tools di Google), che viaggia insieme all'app. Se non lo trova usa un motore di riserva, più lento e con bozze peggiori, e lo dice nella scheda Bozze e in Impostazioni. Reinstallare l'app di solito risolve.

## Restano avvisi bloccanti

- Dai **più tempo** per bozza e genera di nuovo.
- Leggi gli avvisi bloccanti: spesso indicano regole obbligatorie che insieme non si possono rispettare (troppi giorni liberi, troppe indisponibilità per le ore da fare, spostamenti tra plessi senza il tempo di viaggio).
- Valuta se qualche regola obbligatoria può diventare importante: un avviso grave è meglio di un orario impossibile.

## La generazione è lenta

Il tempo per bozza è quello che scegli tu: 5 bozze da 2 minuti sono 10 minuti. Puoi fermarla quando vuoi con **Ferma**: le bozze finite restano.

## Il file non si apre

Campanella apre solo i file `.cmpn` creati da Campanella (e quelli `.campanella` della versione 0.1: sono lo stesso formato, con il nome vecchio; lo stesso per i backup `.campanella-backup`). Un file di una versione più nuova dell'app chiede di aggiornare l'app.
