# Generate the drafts

In the **Drafts** tab Campanella builds the timetables.

1. Choose **how many drafts** you want (1 to 10) and **how much time** to spend on each.
2. Press **Generate drafts**. A bar shows which draft it is on and for how long it has been working. You can keep looking at the rest of the app.
3. At the end the drafts appear in the list on the left, **best first**.

![The generation running](img/generazione.png)

## How much time?

More time gives better drafts, up to a point. For a small school 30 seconds per draft is enough; for a comprehensive institute with several sites 1 or 2 minutes is better. Each draft is deliberately **different from the others**, so you have real alternatives to compare.

A new generation **adds** drafts to the ones already there. Drafts you do not need are deleted with the bin.

## Warnings

Each draft says what it does not respect:

- **Blocking**: a mandatory rule not respected, a lesson left without a place, two lessons at the same time. A timetable with blocking warnings needs fixing.
- **Serious**: an important rule not respected, or two lessons of the same subject on the same day.
- **Minor**: a preference not respected.

The **score** sums up the warnings: the lower, the better. Campanella always tries to leave no blocking warnings: if some remain, it usually means the mandatory rules together are impossible (for example a teacher unavailable on too many days to teach all their periods). The warning then says which rule and which teacher.

## Compare the drafts

Click a draft to see it: the timetable class by class or teacher by teacher, with the warnings of the one you are looking at on the right. The **All warnings** tab lists them all, most severe first.

![The drafts and the timetable of a class](img/bozze.png)

To choose between two drafts, **Compare** puts them side by side: the warnings of both, how many lessons are in another place and, teacher by teacher, days at school, free days, idle periods, site changes and warnings, in green where the second draft is better for them and in red where it is worse. Only the teachers for whom something changes appear, and below them the rules kept in one draft and not in the other.

![Two drafts compared](img/confronto-bozze.png)

With the OpenRouter key, **Sum up with the AI** puts the comparison in a few lines: which draft looks better and who gains or loses. The AI only gets the numbers of the comparison, with codes (D1, D2…) for the teachers.

If a draft has blocking or serious warnings, **Solve the warnings** looks for ways to remove them: see [The final timetable](06-orario-definitivo.md).

## Stop a generation

**Stop** interrupts the generation within a few seconds. Finished drafts stay; the one halfway through is not saved.
