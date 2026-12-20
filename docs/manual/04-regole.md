# Teachers' rules

Teachers' requests ("Friday off", "not before 10 on Monday", "no more than four periods a day") become **rules**. Drafts try to keep them and warn about the ones they cannot. Rules are in the **Data** tab, **Rules** section.

![The rules](img/regole.png)

## How much a rule counts

| Weight | Meaning | When it is not kept |
|---|---|---|
| **Mandatory** | Always kept (a day of service in another school, a leave). | **blocking** warning |
| **Important** | Kept, unless there is no other way. | **serious** warning |
| **Preference** | If possible. | **minor** warning |

Better few mandatory rules: too many together can make the timetable impossible.

## Writing a rule with the form

**New rule**: choose the teacher, how much it counts, the kind and its values; in **Why** you can write the reason, which stays next to the rule.

![A new rule](img/regola-nuova.png)

The kinds of rule:

- **Not available**: a whole day or a time window (from, to);
- **Days off**: how many, possibly chosen among some days (for example one between Monday and Saturday);
- **Most periods a day** and **fewest periods on working days**;
- **Most idle periods a week**;
- **Most periods in a row**;
- **Most site changes a day** (0: one site a day).

Rules are edited (the pencil) and deleted (the bin). The list can be filtered by teacher. The warnings of the final timetable update at once.

## Writing a rule in plain words

**Write in plain words** turns a request written as the teacher would say it into rules, with the help of an artificial intelligence (through OpenRouter). It needs an OpenRouter key, entered once in **Settings**: it stays in the computer's keychain.

In the same **Settings** you choose the **AI model**. The recommended one (Claude Haiku) is fast and cheap: a few cents per hundred requests. There are also models by Google, OpenAI and Mistral or, with **Another OpenRouter model…**, the name of any OpenRouter model (for example `anthropic/claude-sonnet-5.5`). If the chosen model does not answer, OpenRouter tries another one. The choice stays on that computer.

![Key and model in Settings](img/impostazioni-ai.png)

1. Choose the teacher and write the request, for example "cannot come before 10 on Monday and would like Saturday off".
2. **Propose rules**: Campanella shows the proposed rules, already in words, and what it could not turn into a rule.
3. Untick the ones you do not want, choose how much each counts and press **Add**. The original sentence stays as the rule's note.

![The rules proposed by the AI](img/regole-a-parole.png)

**Privacy**: before sending, teachers' names are removed from the text ("[DOCENTE]" takes their place); the AI only gets the request and the bell schedule. Campanella shows exactly what it sent. Proposed rules do not enter the timetable until you confirm them.

Without a key everything else works: rules are written with the form.
