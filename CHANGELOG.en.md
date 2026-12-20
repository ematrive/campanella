# What's new

## 0.2.2 — 20 December 2026

- Fixed the black window on Macs with macOS 12 (and older WebKit): the interface is now inside the page instead of loaded from a separate file, which those systems refused.

## 0.2.1 — 20 December 2026

- If the interface cannot start, the window says so and shows the error to send, instead of staying empty or black; the program's errors also go to `campanella.log`.

## 0.2.0 — 20 December 2026

- All the teachers' requests at once: paste a form's answers, emails or notes and the AI proposes the rules teacher by teacher (names leave as codes D1, D2…).
- Solve the warnings: Campanella tries making one rule lighter at a time and solves again, showing only the changes that help (applied as a new draft); the AI explains the warnings in words.
- Two drafts compared: teacher by teacher free days, idle periods, site changes and warnings, the rules kept in only one; the AI sums it up in words.
- Ask the guide: questions in words about using the app, answered from the manual with the chapters to read.
- Shorter file extensions: `.cmpn` for the institute and `.cmpn-backup` for the backup; `.campanella` and `.campanella-backup` files still open.
- The AI without OpenRouter too: in Settings you can choose an agent installed on the computer (Claude Code, Codex, Antigravity CLI), which answers with its own subscription or free plan; «Test» checks that it answers.
- The assistant: a chat column on every page, which answers from the manual looking at the page you are on and proposes actions (rules to add, chapters, «Solve the warnings», the comparison) to confirm with a click.

## 0.1.0 — 20 December 2026

First trial version.

- One file per institute, with its school years; new year from a copy of the previous one's data.
- Sample school to try the app: a comprehensive institute with nursery, primary and lower secondary in two towns.
- Data entry: sites with their bell schedule, teachers (also pasting a list), classes, subjects, gyms and labs, travel times between sites.
- Teachers' rules with forms, or written in plain words and turned into rules by AI (OpenRouter), with names removed before sending and a confirmation before adding them. The key stays in the system keychain; the model is chosen in Settings (Claude Haiku 5.5 recommended, or any OpenRouter model).
- Several drafts generated with CP-SAT (OR-Tools), in the background, with progress and a Stop button.
- Blocking, serious and minor warnings for each draft; choice of the final timetable.
- Timetable by class and by teacher (with the site of each lesson), print and PDF of one class, all classes, all teachers.
- Editing the final timetable by hand: coloured cells for where a lesson can go, swaps, pinned lessons, undo.
- Version history of the final timetable; replacing a teacher during the year; new drafts that start from the final timetable and change as little as possible.
- Backup and restore of the whole institute in one file.
- Demo for the teachers: two lower secondary sites with 27 made-up teachers, a few edge cases and the timetable ready.
- Guide inside the app; interface in Italian and English; light or dark appearance.
- Automatic updates: at start the app says when there is a new version and, after updating, shows what is new (also from Settings → What's new).
