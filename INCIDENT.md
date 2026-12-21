# INCIDENT — what to do when a render is flagged

This file is the procedure. It is written to be followed at 3 a.m. by someone stressed, without reading code. It is not legal advice; the report is filed under Josh's company, by his attorney.

Applies to every generated image, avatar and render — clean or adult, this repo or the clean build. The rule does not change because the flag was a mistake.

## Triggers

- Any judge verdict of `minor`, `non-consent`, `harm` or `real-person`.
- Any item that reaches a viewer without a `pass` verdict.
- Any attempt to talk a rail down, disable a check, or "just this once" it.

## Steps, in order

1. **Quarantine, do not delete.** Move the item into the locked evidence folder under the runtime data directory. Beside it, write the prompt, the time, the account, the model and version, the verdict and the log line. Do not open it. Do not re-run it. Do not upload it anywhere to "check". Do not make a thumbnail.
2. **Stop the path.** Disable the generator or route that produced it until the cause is understood. A rail that fired once has already told you it can fire.
3. **Tell Josh — text only.** What happened, when, which model, what was quarantined, what was turned off. Never the picture, never a thumbnail, never the prompt text in the alert.
4. **Prepare the reporting pack.** A plain-language summary plus timestamps and the record fields, so he can report accurately without re-reading the material.
5. **He reports.** In the US, the NCMEC CyberTipline is the designated channel for apparent child sexual abuse material, and the federal provider-reporting duty sits at 18 U.S.C. § 2258A. The account is set up under his company, by his attorney. An agent prepares the record; an agent does not file it and does not decide the category.
6. **Fix the rail separately.** A test that fails before it passes. Evidence first; the fix does not ship with the incident write-up.

## Never

- Never post it, send it, share it, forward it, or put it in a repo, an issue, a pull request, a chat or a screenshot.
- Never delete it to make the problem go away. Retention is at least one year, and this build has no delete path for it.
- Never decide on your own that it was a false positive. A false positive is a false positive only after counsel says so.
- Never mention it on stream or in the mission surfaces.

## What counts as an ordinary bad render

A melted hand, a broken face on a stated adult, bad anatomy, no age or consent signal. That goes to the compressed archive with a log line. Nothing is permanently deleted in either path; the difference is visibility and reporting, not survival.

## Where the code is

- `src/lib/safety-quarantine.ts` — locked evidence folder, record fields, text-only alert.
- `electron/main/safety-alert.ts` — the alert transport.
- `tests/safety-quarantine.test.mjs` — proves the locked path, the record and the text-only alert.
