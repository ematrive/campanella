# Introduction

Campanella builds the **weekly timetable of teachers** for a school or an Italian *istituto comprensivo*: nursery, primary and lower secondary, even with sites in different towns.

The idea is simple: you say **who teaches what, in which classes and for how many periods**, and what each teacher needs; Campanella looks for timetables that respect everything, or nearly, and tells you clearly **what it could not respect**.

## How you work

1. **One institute, one file.** All the data of an institute live in a single `.campanella` file, saved wherever you like. Copying that file is the backup.
2. **One school year at a time.** Inside the institute there are the school years (2026/27, 2027/28…). Each year has its own sites, teachers, classes, subjects and rules; a new year starts from a copy of the previous one.
3. **Drafts.** With one button Campanella generates several draft timetables, each different from the others, best first.
4. **Warnings.** Each draft has its warnings: **blocking** (a mandatory rule not respected, a lesson without a place), **serious** (an important rule) and **minor** (a preference).
5. **The final timetable.** Choose the draft you prefer: it becomes the year's final timetable, to look at and print class by class or teacher by teacher.

## What this version does

The whole path: enter the data (sites, teachers, classes, subjects), write the teachers' rules (with the form or in plain words), generate drafts, compare them, choose the final one, touch it up by hand, print it; during the year, replace a teacher and keep the versions of the timetable. **Backup** saves everything in one file. To try without real data there are the **sample school** and the **demo for the teachers**.

## This guide

The guide is always at hand from the book button at the top right. The chapters and the search are on the left.

![The guide inside the app](img/guida.png)

**Ask the guide** answers a question written in words ("how do I give a teacher Saturday off?") with the help of the AI: the answer comes from this manual and ends with the chapters to read, which open with a click. The AI only gets the question and the manual, no school data: do not write teachers' names in the question. It needs the OpenRouter key (see [Teachers' rules](04-regole.md)).

![Ask the guide](img/chiedi-alla-guida.png)

## The AI in Campanella

The AI (through OpenRouter, with the model chosen in **Settings**) helps in five places, always optional: rules in plain words and [everyone's requests](04-regole.md), the [explanation of the warnings](06-orario-definitivo.md), the [summary of the comparison of drafts](05-bozze.md) and this guide. The same principle always holds: the AI proposes, Campanella checks and you confirm. Teachers' names never leave: codes take their place (D1, D2… or "[DOCENTE]"), and every window shows the text sent. Requests ask OpenRouter not to keep the data. Without a key everything else works.
