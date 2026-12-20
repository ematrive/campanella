# Introduction

Campanella builds the **weekly timetable of teachers** for a school or an Italian *istituto comprensivo*: nursery, primary and lower secondary, even with sites in different towns.

The idea is simple: you say **who teaches what, in which classes and for how many periods**, and what each teacher needs; Campanella looks for timetables that respect everything, or nearly, and tells you clearly **what it could not respect**.

## How you work

1. **One institute, one file.** All the data of an institute live in a single `.cmpn` file, saved wherever you like. Copying that file is the backup.
2. **One school year at a time.** Inside the institute there are the school years (2026/27, 2027/28…). Each year has its own sites, teachers, classes, subjects and rules; a new year starts from a copy of the previous one.
3. **Drafts.** With one button Campanella generates several draft timetables, each different from the others, best first.
4. **Warnings.** Each draft has its warnings: **blocking** (a mandatory rule not respected, a lesson without a place), **serious** (an important rule) and **minor** (a preference).
5. **The final timetable.** Choose the draft you prefer: it becomes the year's final timetable, to look at and print class by class or teacher by teacher.

## What this version does

The whole path: enter the data (sites, teachers, classes, subjects), write the teachers' rules (with the form or in plain words), generate drafts, compare them, choose the final one, touch it up by hand, print it; during the year, replace a teacher and keep the versions of the timetable. **Backup** saves everything in one file. To try without real data there are the **sample school** and the **demo for the teachers**.

## This guide

The guide is always at hand from the book button at the top right. The chapters and the search are on the left.

![The guide inside the app](img/guida.png)

**Ask the guide** answers a question written in words ("how do I give a teacher Saturday off?") with the help of the AI: the answer comes from this manual and ends with the chapters to read, which open with a click. The AI only gets the question and the manual, no school data: do not write teachers' names in the question. It needs the AI set up in **Settings** (see below). With an institute open, **Ask the guide** opens the assistant (see below) instead, which also knows which page you are on.

![Ask the guide](img/chiedi-alla-guida.png)

## The AI in Campanella

The AI helps in several places, always optional: rules in plain words and [everyone's requests](04-regole.md), the [explanation of the warnings](06-orario-definitivo.md), the [summary of the comparison of drafts](05-bozze.md), this guide and the assistant. The same principle always holds: the AI proposes, Campanella checks and you confirm. Teachers' names never leave: codes take their place (D1, D2… or "[DOCENTE]"), and every window shows the text sent. Without the AI everything else works.

In **Settings**, **Who answers the AI requests** chooses the engine:

- **OpenRouter**, with a key (pay per use, a few cents per hundred requests) and the model chosen there; requests ask OpenRouter not to keep the data;
- an **agent installed on the computer**: **Claude Code**, **Codex** (OpenAI) or **Antigravity CLI** (Google). It answers with your subscription or free plan, without a key and without OpenRouter credit, with the agent's default model; the terms of its service apply. Campanella starts it each time in an empty temporary folder: Claude Code without tools, Codex read-only, Antigravity CLI in its sandbox. They remain agents running on your computer with your account: the data they get already have codes in place of names. Agents not installed are greyed out, with the link to install them; after installing one, open it once in the terminal to sign in to your account.

**Test** sends a minimal question to the chosen engine and says whether it answers.

![Choosing the AI engine](img/motore-ai.png)

## The assistant

The **Assistant** button at the top opens a chat column on the right, which stays open as you move from page to page. Ask how to do something ("how do I give a teacher Friday off?", "why are there serious warnings?"): the assistant answers from this manual and from what you are looking at (the tab, the draft or the final timetable with its warnings, the chosen teacher with their rules).

Below the answer it may propose actions: open a chapter of the guide, take you to a page, add rules for a teacher (you choose which, and they are added only with **Add**), open **Solve the warnings** or the comparison of two drafts. It does nothing by itself: every action is a button you press.

![The assistant next to a teacher's rules](img/assistente.png)

It uses the engine chosen in **Settings** (OpenRouter or an installed agent). As always, teachers' names leave as codes, and under every answer is the text sent. The conversation lasts while the app is open; the bin clears it. From the guide, **Ask the guide** opens the assistant when an institute is open.
