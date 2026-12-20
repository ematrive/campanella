# Le regole dei docenti

Le richieste dei docenti («il venerdì libero», «il lunedì non prima delle 10», «non più di quattro ore al giorno») diventano **regole**. Le bozze cercano di rispettarle e segnalano quelle che non ci riescono. Le regole sono nella scheda **Dati**, sezione **Regole**.

![Le regole](img/regole.png)

## Quanto conta una regola

| Peso | Significato | Se non è rispettata |
|---|---|---|
| **Obbligatoria** | Va rispettata sempre (un giorno di servizio in un'altra scuola, un permesso). | avviso **bloccante** |
| **Importante** | Da rispettare, salvo non ci sia altro modo. | avviso **grave** |
| **Preferenza** | Se possibile. | avviso **lieve** |

Meglio poche regole obbligatorie: troppe insieme possono rendere l'orario impossibile.

## Scrivere una regola con il modulo

**Nuova regola**: scegli il docente, quanto conta, il tipo e i suoi valori; nel campo **Perché** puoi scrivere il motivo, che resta accanto alla regola.

![Una regola nuova](img/regola-nuova.png)

I tipi di regola:

- **Non disponibile**: un giorno intero oppure una fascia oraria (dalle, alle);
- **Giorni liberi**: quanti, eventualmente scelti tra alcuni giorni (per esempio uno tra lunedì e sabato);
- **Massimo di ore al giorno** e **minimo di ore nei giorni di lavoro**;
- **Massimo di ore buche alla settimana**;
- **Massimo di ore di fila**;
- **Massimo di cambi di plesso al giorno** (0: un solo plesso al giorno).

Le regole si modificano (la matita) e si eliminano (il cestino). L'elenco si può filtrare per docente. Gli avvisi dell'orario definitivo si aggiornano subito.

## Scrivere una regola a parole

**Scrivi a parole** trasforma una richiesta scritta come la direbbe il docente in regole, con l'aiuto di un'intelligenza artificiale (tramite OpenRouter). Serve una chiave di OpenRouter, da inserire una volta in **Impostazioni** (resta nel portachiavi del computer), oppure un agente installato sul computer come Claude Code: vedi [L'AI in Campanella](01-introduzione.md).

Nelle stesse **Impostazioni** si sceglie il **modello dell'AI**. Quello consigliato (Claude Haiku) è veloce ed economico: pochi centesimi ogni cento richieste. In alternativa ci sono modelli di Google, OpenAI e Mistral, oppure, con **Altro modello di OpenRouter…**, il nome di un qualsiasi modello di OpenRouter (per esempio `anthropic/claude-sonnet-5.5`). Se il modello scelto non risponde, OpenRouter ne prova un altro. La scelta resta su quel computer.

![Chiave e modello nelle Impostazioni](img/impostazioni-ai.png)

1. Scegli il docente e scrivi la richiesta, per esempio «il lunedì non può prima delle 10 e vorrebbe il sabato libero».
2. **Proponi le regole**: Campanella mostra le regole proposte, già in parole, e quello che non è riuscito a trasformare in regola.
3. Togli la spunta a quelle che non vuoi, scegli quanto conta ciascuna e premi **Aggiungi**. La frase originale resta come nota della regola.

![Le regole proposte dall'AI](img/regole-a-parole.png)

**Privacy**: prima dell'invio, i nomi dei docenti vengono tolti dal testo (al loro posto c'è «[DOCENTE]»); all'AI arrivano solo la richiesta e l'orario delle campanelle. Campanella mostra esattamente cosa ha inviato. Le regole proposte non entrano nell'orario finché non le confermi.

## Le richieste di tutti in una volta

Se hai raccolto le richieste dei docenti con un modulo, per email o in appunti, non serve inserirle una per una: **Richieste di tutti** le prende tutte insieme.

1. Incolla il testo così com'è (per esempio le risposte del modulo copiate dal foglio di calcolo), una richiesta per riga o anche in disordine.
2. **Proponi le regole**: l'AI capisce chi chiede cosa e propone le regole docente per docente, con le sue parole sopra.
3. Le regole che ci sono già sono segnate «c'è già» e non spuntate; quello che non diventa una regola è scritto sotto il docente; le richieste di cui non si capisce il docente (un nome che non è tra i docenti, o un nome di battesimo che hanno in due) restano a parte, da inserire a mano.
4. Controlla, togli le spunte che non vuoi, scegli quanto conta ogni regola e premi **Aggiungi**: le parole del docente restano come nota.

![Le richieste di tutti](img/richieste-di-tutti.png)

**Privacy**: prima dell'invio ogni docente diventa un codice (D1, D2…) e i nomi tornano al loro posto solo sul tuo computer. Il riquadro **Inviato a…** mostra esattamente il testo partito.

Senza chiave tutto il resto funziona: le regole si scrivono con il modulo.
