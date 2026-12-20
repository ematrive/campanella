# During the year

The final timetable can be touched up by hand, kept in several versions and updated when a teacher is replaced or their availability changes.

## Editing by hand

In the **Final timetable** tab, **Edit by hand** turns editing on.

1. Click a lesson: the cells where it can go are coloured. **Green**: the timetable gets better (light green: it stays the same); **yellow**: it gets worse; **red**: it adds a blocking problem (for example the teacher is already in another class).
2. Click the cell: the lesson moves. If the cell holds a lesson of another subject, the two swap.
3. **Esc** (or another click on the lesson) leaves it where it is.

![Editing by hand](img/modifica-a-mano.png)

Lessons moved by hand stay **pinned** (the dot ●): if you generate the timetable again, they stay where you put them. **Pin** and **Unpin** fix or free a lesson without moving it. **Undo** goes back one step. **Done editing** goes back to viewing.

## Versions

**Save version** keeps a copy of the current timetable, with the current data and a note (for example "September timetable"). Campanella also saves a version by itself, before a substitution and before replacing the final timetable with another draft.

**History** lists the versions: **View** shows one (and it can be printed), **Restore** goes back to it, the bin deletes it. Going back to a version brings back the data of then too (teachers, subjects, rules); the current timetable stays in the history.

![The version history](img/storico.png)

## Replacing a teacher

For a long substitution, a transfer, a maternity leave: in **Data → Teachers**, the button with the arrows next to the teacher.

1. Write who arrives and from which day.
2. Choose whether the teacher's rules also hold for the substitute.
3. **Replace**: the newcomer takes the lessons and their place in the timetable, with a note "Sostituisce … dal …". The timetable from before stays in the history.

![Replacing a teacher](img/sostituzione.png)

## A change that touches the timetable

When something changes (a teacher who can no longer come on Monday, a subject with more periods), there is no need to redo the whole timetable: first update the data (the new rule, the new lesson), then in **Drafts** tick **Start from the final timetable and change as little as possible** and generate. Campanella starts from the final timetable and moves only the lessons needed to respect the change: usually few, even in a large school. Lessons pinned by hand stay where they are.

![Changing as little as possible](img/rigenera-alcuni.png)

If it cannot (with the fallback solver, or if the change is impossible together with the other rules), the draft stays the same as the final timetable, with warnings saying what does not fit: nothing gets worse.

Then choose the new draft as final, as always: the one from before stays in the history.
