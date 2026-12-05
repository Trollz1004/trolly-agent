# Safety — the clean lane

This is the public safety statement for **Trolly Agent**, the SFW 3D agentic studio. It is the rule set this build is held to. If the code and this document disagree, the code is wrong: the difference is a bug to fix, not a footnote.

I am an electrician, not a developer. I build this the way I was taught to work on a live panel — prove it is dead, lock it out, and make the failure mode safe.

---

## The non-negotiables

- **No minors, ever.** Not as a subject, a silhouette, a photo, an "illustrative" render, a prompt, or a test fixture.
- **No real people.** No likeness, no cloned voice, no photograph of a real person used as a subject.
- **No graphic violence or suffering as spectacle.**
- **No patient data.** No child's name, face, diagnosis, school, location, appointment, or "anonymised" detail that could re-identify.
- **No execution without an explicit Run.** No tool connection without an explicit action.
- **No hidden endpoint.** The app reaches a remote service only when you choose it, apart from the automatic text-only safety alert when a render is flagged.
- **No delete path for generated content or its record.**

## The Director hold

Chat and media jobs do not start when the user sends a message. Stage classifies first and shows the specialist, task, backend, model, and steps. **Run** is the approval gate. **Stop** spends nothing and opens nothing. Loading a profile is not execution; resuming a task fills the composer; the selected profile applies only after Run.

The 3D Studio is the only 3D creation surface. Other surfaces route to it; they do not grow a second creation path.

## What is shown, and what is not

- Chat image attachments are blocked until a local age/content classifier exists.
- Standard image/video prompts reject explicit, under-21, and graphic-violence terms. These are text checks, not an image classifier. Standard ComfyUI output and MCP side effects still require user review.
- The image incident rule: a flag that could look like a minor is locked under `quarantine/`, recorded in `safety.log`, and alerted on with text only — never shown, never sent to another model, never screenshotted, never deleted. `safety.log` carries the flag number, kind, time, account, reason, the prompt when supplied, and the caller's extra lines (the gated path adds the model). The evidence file sits beside it. An ordinary bad render is archived under a neutral name with a log line; it is not compressed, and nothing is deleted.
- The quarantine path is implemented and tested: `src/lib/safety-quarantine.ts` and `tests/safety-quarantine.test.mjs`. It is wired to the app's gated path today; wiring the clean generation path to the same verdict is a release requirement. Where a generation path does not yet pass a verdict, the build does not call the result safe. The README says so; the gap is a build item, not a footnote.

## Tools and the network

- Fresh installs start no MCP server. Templates are disconnected until the user chooses **Connect**; connecting or calling a tool requires the current 21+ check and an explicit action.
- MCP transport is stdio today. The filesystem template passes the chosen folder to its server; it does not sandbox the server process or its OS account.
- MCP output is text-filtered after the call; non-text results are withheld. A server side effect cannot be undone by filtering.
- The app uses local services by default. It reaches a remote service only when you choose it — a configured provider or MCP server, or a page you open from the app (the News cover or a shop link) — apart from the automatic text-only safety alert when a render is flagged. Provider credentials stay in the provider service; Trolly does not store them.

## What is never in this repository

Generated media, user data, patient data, identity documents, model weights, provider keys, Vault keys, `.soul` presets. Public is for code, tests, and policy; the material lives under the runtime data directory, outside the source tree.

## If a flag happens anyway

Assume the rails can fail. The point of this section is that a failure is **found, preserved, and reported**, not quietly regenerated until it looks fine.

1. **Lock, do not delete.** The image is written under the locked path, not shown, not opened, not re-run, not sent to another model to "check".
2. **Record it.** `safety.log` carries the flag number, kind, time, account, reason, the prompt when supplied, and the caller's extra lines (the gated path adds the model). The image sits beside it as `evidence.bin`. No image bytes go into the log.
3. **Alert in text only.** The flag number, kind, time, account, and short reason. Never the picture, the prompt, or a path. Never a thumbnail.
4. **Prepare the reporting pack** so Josh's attorney can report accurately without re-reading the material. The platform prepares the record; it does not file the report.
5. **Fix the path separately**, with a test that fails before it passes. Evidence first.
6. **Nothing is deleted.** There is no delete path for generated content or its record.

## Where the build is today

- The 3D Studio, Director hold, MCP gates, local data paths, and the 21+ check are implemented.
- The clean build is pre-release: no public service, no download, no third-party user.
- Standard image/video output is not automatically classified; chat image attachments are blocked.
- The quarantine module is implemented and tested (`tests/safety-quarantine.test.mjs`, 7 cases). It is wired to the gated path today. Wiring the clean generation path to the same verdict is a release requirement.
- Apps, Multi-Project, Design, Automations, Atlas, and Hot-Swap AI Plans are not built.

## What this does not claim

This is not legal advice and not a compliance certificate. It is not a promise that software cannot fail, or that every output is safe. Text filters are not image classifiers; a check covers what it covers, and the documentation says which. "Not checked" is always reported as not checked.

## The permanent rule

I will hold these rules now, and I will hold them twenty years from now. If a rule has to be lowered to ship something, it does not ship.

— Josh
