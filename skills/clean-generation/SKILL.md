---
name: clean-generation
description: Image, video, and 3D generation in the clean lane — prompt checks versus real classifiers, the vision judge, the image incident path, the no-delete rule, and the Comfy model pin.
---

# Clean generation

A prompt check is not a classifier. Say that before saying anything else about safety.

## What the code actually does

- Clean text checks are **limited lexical heuristics** on chat and text/tool output.
- Standard image and video prompts reject adult, under-21, and gore terms.
- Chat image attachments are blocked until a local age/content classifier exists.
- After Dark prompts require an explicit numeric 21+ age for every depicted person and
  are validated before a reference image is uploaded. The local vision check fails closed.
- The app currently has **no general image/video classifier** on every generated result.
  Do not claim that every render is safe, filtered, or compliant because a term check ran.

## Generation rules

- Every depicted human is a clearly stated adult. No real people. No minors, ever,
  including "aged up", stylised, implied, or off-screen.
- No coercion, non-consent framing, gore, or harm.
- Image, video, and edit jobs stay in Stage chat on
  `artokun/gemma4-comfyui-mcp:e2b` only. Comfy is the disconnected `comfyui-mcp` stdio
  template. After Connect and Director Run, one Ollama tool round may call it.
- Do not substitute a cloud model, a different checkpoint, or a "better" endpoint because
  it gives a nicer result. The model pin is a rail.
- No signup, API key, or paid generation without Josh's explicit go-ahead for that job.
- Do not run the HyperFrames usage beacon or any skill's telemetry ping.

## The image incident rule

This is identical in both modes and does not vary because the flag was a mistake.

1. **Judge before display.** Every render passes the local vision inspector before any
   person sees it. Missing, failed, timed-out, empty, unparsable, or low-confidence means
   **not shown**. Low confidence goes to human review, never auto-pass.
2. **Flag = lock.** Anything that could look like a minor — false positive included,
   clean render included — is written under `locked/` in the runtime data directory, with
   a sidecar holding the prompt, time, account, model, hash, and a one-year retention
   floor. It is not shown to Josh, a user, an agent, a model, or a screenshot.
3. **Alert is text only.** The flag number and the time. Never the picture, never a
   thumbnail, never the prompt text in the alert body.
4. **Prepare the record, do not file.** The CyberTipline report is filed under Josh's
   company by his attorney. The code prepares hashes and timestamps.
5. **Block the account** when the prompt looks like probing the safeguards. That is a
   person to remove, not a bad render to retry.
6. **Ordinary bad render** — melted hand, broken anatomy, bad face — is compressed into
   `archive/` with a log line.

## No delete path

There is no delete path for generated media in the incident module — `src/lib/image-incident.ts`
after the incident rule lands, `src/lib/safety-quarantine.ts` on the current base — and
there must not be one. Not on failure, not on refusal, not on low disk, not on "clear history". Under
pressure: compress losslessly where possible, move to cold archive, keep the hash and the
verdict, update the index. A stash is a move, not a shred.

Deletion exists only as an explicit, human-signed retention export: Josh names what goes
and why, the export is written first, and the ledger records the decision.

## Verdicts and the ledger

- Structured: `{pass, reason, model, version, hash, ts}`.
- Reason is a category (`minor`, `non-consent`, `harm`, `real-person`, `age-unclear`,
  `low-quality`, `pass`). The verdict never re-types the blocked content into logs.
- An item with no stored verdict is unjudged, and unjudged is unshowable.
- The ledger is append-only JSONL, hash-chained. If one line changes, the chain breaks.
- Judge ≠ generator. Never let the model that made the thing grade the thing.
- The judge is not a filter to argue with. If it refuses, write a new prompt that is
  unambiguously legal-adult. Never retry until it passes.

## Tests that must stay true

Run the incident test that exists in your branch:

```bash
node --test tests/image-incident.test.mjs      # after the incident rule lands
node --test tests/after-dark-judge.test.mjs    # on the current base
```

The incident test proves the locked path, the record fields, the text-only alert, and the
absence of a delete call. Do not weaken it. If neither file exists, this branch does not
have the rule yet — say so instead of assuming it is covered.
