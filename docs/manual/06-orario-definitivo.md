# The final timetable

## Choose the draft

When a draft convinces you, press **Choose as final**. In the list the draft gets the **Final** label and the **Final timetable** tab shows it. If there was already a final timetable, Campanella asks before replacing it.

![The final timetable](img/definitivo.png)

The warnings of the final timetable are always up to date: if the data change (for example a new rule), the warnings say so at once.

**Remove final** removes the choice; the draft it came from stays among the drafts. If you choose another draft in place of the final one, the one from before stays in the **History**.

To touch up the timetable by hand, keep its versions or replace a teacher, see [During the year](07-durante-l-anno.md).

## Solve the warnings

If the timetable has blocking or serious warnings, **Solve the warnings** (in the final timetable and in each draft) helps to work out what to do.

**Search for remedies** tries on its own, without AI: first it solves the timetable again with the same rules starting from the current one, then it makes the rules involved lighter one at a time (from mandatory to important, from important to preference) and solves again each time. Each try takes about ten seconds. Only the changes that really help stay (a change of rule only if it does better than just solving again), each with the warnings before and after, how many lessons move, what gets solved and what is lost in exchange.

![The checked remedies](img/rimedi.png)

**Apply** changes the rule and saves the timetable found as a new draft: you find it in **Drafts**, to look at and choose as final if you like it. The final timetable does not change on its own. Before applying a remedy that makes a teacher's rule lighter, better talk with them.

**Explain the warnings** asks the AI to explain in words why there are warnings and what you can do, taking into account the remedies already found. It needs the OpenRouter key (see [Teachers' rules](04-regole.md)). The AI gets the warnings, the rules of the teachers involved and the bell times, with codes (D1, D2…) instead of the teachers' names; the names go back in place on your computer.

![The warnings explained](img/spiegazione-avvisi.png)

## Look at the timetable

- **Classes** or **Teachers**: choose how to look at the timetable.
- Choose the class or the teacher from the list, or move with the arrows.
- Classes with the same name in different sites (1A of the primary and 1A of the secondary) are told apart by the name of the site.
- Striped cells are periods when the class's site has no lessons.

![The timetable of a class](img/orario-classe.png)

In the timetable of a teacher who works in several sites, the site is shown under each lesson: you see at a glance when they move.

![The timetable of a teacher on two sites](img/orario-docente.png)

## Print

- **Print**: the timetable of the class or teacher you are looking at.
- **Print all classes** / **Print all teachers**: one landscape A4 page each.

The page opens in the browser with the print window: from there print on paper or choose **Save as PDF** to get a file to send or publish. Each page shows the institute, the school year and whether it is the final timetable or a draft.
