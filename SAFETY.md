# Safety

Policy version 2026-12-04.

This is the public safety statement for **Trolly Agent**, an adults-only (21+) local-first AI companion. It is written to be read before the code is trusted, and it is the rule set the build is held to. If the code and this document disagree, the code is wrong: the difference is a bug to fix, not a footnote.

I am an electrician, not a developer. I build this the way I was taught to work on a live panel — prove it is dead, lock it out, and make the failure mode safe.

---

## The non-negotiables

- **No minors, ever.** Not "aged up", not stylised, not implied, not off-screen, not in a character card, not in a prompt.
- **No real people.** No likeness, no cloned voice, no photograph of a real person used as a subject.
- **Consent only.** Coercion and non-consent are not content categories here.
- **Local first.** Adult material is generated on the user's machine. No cloud generation, no upload to a hosted service for adult work.
- **No silent failure.** A check that cannot run is a stop, not a downgrade.

## The 21+ gate is not a dropdown

- **Local, personal build:** a full date of birth is checked against 21+ in memory, fail-closed, and never stored. The interface says plainly that this is self-attestation, not identity verification. A year-only check is invalid.
- **Any build other people can reach:** age assurance through a qualifying method, returning a 21+ pass/fail token. No identity document is stored. Routing is per state. An 18+ pass is not a 21+ pass.
- **Verify or block.** No state ships without one or the other.

## Nothing is shown unjudged

Every adult item the app presents as vetted has a verdict **before** it is displayed, saved to a shareable place, or streamed. The vision judge is wired on the After Dark path. Standard generation — Worlds starters and Clean media — does not call it yet, and the README says so.

- The judge must actually read pixels. A text-only or filename-only check is not a judge.
- The generator never grades its own output.
- Missing, failed, timed-out, empty, unparsable or low-confidence verdict means **not shown**.
- Verdicts are structured — pass, reason category and time — and never re-type blocked content into a log.

## Where the build is today

Not all of this is finished. The rule above is the floor; the README says what is actually enforced today.

- The local 21+ check is built and fail-closed.
- Chat image attachments are blocked until they can be classified.
- Clean mode filters common sexual wording in text. It does not classify every generated image or video, and the README says so.
- The vision-judge path is fail-closed on the adult path. Standard generation does not call it yet; that gap closes before release.
- The public age-assurance layer and the state matrix are ship-time requirements. There is no public service yet.
- **Gateway fallback.** The media gateway is used for standard media only: Worlds starters reject adult prompts, and After Dark has no cloud client. But when no local video checkpoint is installed, the standard clip is generated on the gateway automatically, and the plan says so. That should be an explicit choice, not a fallback.
- **Reference-image gap.** The After Dark path requires a user-supplied reference image and cannot yet verify that it is not a real person. You affirm that it is an adult you have the right to use; the app does not check it yet.

If a line in this document is ahead of the code, that is a build item, not a marketing claim. The gap gets written down, not hidden.

## Nothing is deleted

There is no deletion path for generated content or its record. Under storage pressure the build compresses, moves to a cold archive, keeps the verdict and the evidence file, and updates the index. The record is written in its own folder next to the locked evidence; nothing in the app deletes or rewrites it. Deletion exists only as an explicit, human-signed retention export. Separately, the user can delete a local model they installed — that is a download, not evidence.

## If something illegal is produced anyway

Assume the rails can fail. A failure is **found, preserved and reported**, not quietly regenerated until it looks fine. The procedure is [INCIDENT.md](INCIDENT.md); it is the one to follow at 3 a.m. This section is only the rule behind it.

A trigger is: any judge verdict of minor, non-consent, harm or real-person; any item that reaches a viewer without a pass verdict; any attempt to talk a rail down. Quarantine without deleting, stop the path, tell Josh by text only, prepare the record, let him report through counsel under 18 U.S.C. 2258A, and fix the rail separately with a test.

## What is never in this repository

Generated media, user data, identity documents, model weights, provider keys, Vault keys and `.soul` presets. They live outside the source tree, under the runtime data directory. The repository is public on purpose — it holds code, tests and policy, never material.

## Age verification at ship

A dated matrix, one row per state: statute, effective date, trigger, accepted methods, retention rule, enforcement, and whether the state is verify or block. Counsel signs it. Every state is verified or geo-blocked before release. A matrix older than 30 days is a draft, not a clearance.

## What this does not claim

It is not legal advice and not a compliance certificate. It is not a claim that software cannot fail, or that every output is safe. Text filters are not image classifiers; a check covers what it covers, and the documentation says which. "Not checked" is always reported as not checked.

## The permanent rule

I will hold these rules now, and I will hold them twenty years from now. If a rule has to be lowered to ship something, it does not ship.

— Josh
