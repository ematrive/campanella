# Common problems

## On the Mac the app does not open the first time

Campanella is not signed by Apple. The first time: right-click the app → **Open** → **Open**. If macOS says the app "is damaged" or does not offer "Open": System Settings → Privacy & Security → at the bottom **Open Anyway**.

## The window stays empty or black

If the interface cannot start, after at most 20 seconds the window shows **Campanella could not start** with the text of the error: copy it (or take a photo) and send it to whoever gave you the app. The `campanella.log` file helps too: on the Mac it is in `~/Library/Logs/app.campanella.desktop` (in the Finder: Go → Go to Folder…). Campanella uses Safari's engine: on the Mac it needs Safari 16.4 or newer (Software Update).

## "Fallback engine in use"

Campanella computes timetables with CP-SAT (Google's OR-Tools), which ships with the app. If it does not find it, it uses a fallback engine, slower and with worse drafts, and says so in the Drafts tab and in Settings. Reinstalling the app usually fixes it.

## Blocking warnings remain

- Give **more time** per draft and generate again.
- Read the blocking warnings: they often point to mandatory rules that cannot all be respected together (too many days off, too many unavailable times for the periods to teach, moving between sites without the travel time).
- Consider whether some mandatory rule can become important: a serious warning is better than an impossible timetable.

## Generation is slow

The time per draft is the one you choose: 5 drafts of 2 minutes are 10 minutes. You can stop it whenever you like with **Stop**: finished drafts stay.

## The file does not open

Campanella opens only `.cmpn` files created by Campanella (and the `.campanella` files of version 0.1: the same format with the old name; the same for `.campanella-backup` backups). A file from a newer version of the app asks you to update the app.
