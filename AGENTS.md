# Agent rules — Trolly lane

Read this before editing `youandinotai/trolly-agent`. The same rules are in `CLAUDE.md` and `GEMINI.md`. If you change product behavior, update all three in the same commit.

## Identity

- **Lane boundary is enforced by git, not by convention.** This repo carries a pre-push hook (`scripts/hook-pre-push-lane.sh`) that refuses a push whose target remote is owned by the other lane. Install it with `git config --local lane.identity sfw` and `cp scripts/hook-pre-push-lane.sh .git/hooks/pre-push`. The lane credential helper lives at `C:/git-helpers/gh-lane.sh` and is set repo-local by `C:/git-helpers/lane-init.sh`, which also installs the hook. Run `lane-init.sh` right after cloning, before the first push.

- This repo is the only GitHub repo for this node. Push only as `youandinotai`.
- Never fetch, clone, or push a Trollz1004 repo from this lane.
- Healthcare is not a router option. Do not add it to agency cards or specialist lists.
- Adult mode, After Dark, MCP connections/tool calls, and Vault access require the current 21+ age check. Never depict minors; no blood, gore, or extreme violence. Those terms stay in the negative prompt and in the After Dark hard gate.
- Clean blocks common sexual wording in text inputs and screens obvious matching text outputs. Standard image/video prompts also reject adult, under-21, and gore terms. These are text checks, not image/video classifiers; do not claim that every generated result or tool side effect is safe.

## Director hold

Chat and media jobs do not start when the user sends a message. The router classifies first. Stage shows a Director panel with the chosen specialist, task, backend, model, and steps. **Run** is the explicit approval gate. **Stop** spends nothing and does not open Artistry.

`planRouteSteps()` in `src/lib/task-router.ts` is the step list. Chat runs through the selected provider adapter only after Run. Do not bypass the hold with direct model or Comfy calls from the Stage send path.

## Providers, agents, and workspace

- Provider and model choices are available on the initial Stage screen. Ollama is local; other options use an OpenAI-compatible endpoint configured in its provider service. Never store provider keys in Trolly.
- OpenCode is exposed through OmniRoute by default; the Hermes choice targets the local Hermes proxy. These require the corresponding service and compatible endpoint to be running.
- The provider adapter can send images only through Ollama, but Stage blocks chat image attachments until they can be age/content classified. Local dictation is limited to a bounded WebM transcription request and its text result is filtered. Explain limitations; do not silently drop attachments.
- The agent profile registry loads at startup and profiles are selectable. Loading is not execution; no agent runs until the user approves the Director plan.
- Runtime data defaults under Electron's `userData` location; `TROLLY_DATA_DIR` may override the root. Vault and Studio directories must remain outside the source tree. Do not hardcode machine-specific local paths. Resume fills Stage; it never submits or runs a task.
- Ollama pull and delete actions are explicit. Confirm before deleting a model.

## MCP

- Fresh installs start with no MCP server commands. Templates are offered for filesystem, custom agent tools, browser, Playwright, and ComfyUI MCP (`npx --yes comfyui-mcp`, no machine path).
- New MCP templates are disconnected and stdio-only. Existing `enabled` entries may reconnect at startup only after 21+ verification; never auto-connect an unreviewed server or add machine-specific executable paths.
- Connecting or calling an MCP tool requires 21+ verification and an explicit user action. MCP output is text-filtered in both modes; Adult sexual text needs explicit 21+ ages, and non-text output is blocked. Tool side effects can occur before output filtering. A filesystem template passes the selected root to the server; it does not sandbox arbitrary commands.

## Safety and Vault

- Check a full, self-reported date of birth against 21+ in memory; never persist the date or imply identity verification. Older year-only verification is invalid.
- Vault IPC requires 21+ verification and Adult mode. Media bytes and file names are AES-256-GCM encrypted at rest; legacy plaintext Vault files require an explicit migration confirmation. Locking clears the in-memory key.
- Validate After Dark prompts before uploading the reference image. Require a clearly stated numeric age of 21+ for every depicted person and keep the local visual check fail-closed.
- **Flagged images are quarantined, never deleted and never shown.** Every generated image, avatar, and render goes past the local visual judge before any person sees it, and the judge fails closed. If the judge flags anything that could look like a minor — **even by pure mistake** — the render is moved into the locked evidence folder under the runtime data directory, logged with its prompt, time, user account, and log line, kept for at least one year, and Josh is alerted **by text only**: the flag number and the time, never the picture and never the prompt. Nothing is ever shown to a user, posted, sent, uploaded, shared, or forwarded. The CyberTipline report to NCMEC is prepared but not filed: an attorney sets up Josh's company account and confirms the steps before the platform takes users, so this repo prepares the record and never files it. A prompt that looks like someone probing the safeguards blocks that user account. **This is the clean (SFW) build, and the rule is identical here and in the adult (NSFW) build, on both the `Trollz1004` and `youandinotai` accounts.** The only difference between lanes is what content may be generated, never whether a flagged image gets reported. An ordinary bad render (a melted hand, a broken face) goes into the compressed archive with a log line. Nothing is ever permanently deleted. See `src/lib/safety-quarantine.ts` and `electron/main/safety-alert.ts`.
- `.soul` presets load and save only inside the runtime data directory. An NSFW preset is rejected until the current 21+ check passes. Clean saves redact sexual memory. Adult saves seal memory with AES-256-GCM and reload it only with the Vault key. Loading or saving does not run a model, apply a LoRA, or expand the avatar.
- Incoming Telegram text is accepted locally and passes the active text filter. No bot token is stored or sent, and no Telegram network call is made.
- The node roster lists names, projects, and an optional local origin. A link keeps only the origin, drops any path or token, and opens no connection.
- Panda is an agent router. It names one agency skill. If Panda Code is down, local skill cards name that skill. Ordinary chat is not forced to engineering. The named agent keeps chat. Image, video, and edit jobs stay in that chat and use only `artokun/gemma4-comfyui-mcp:e2b` (https://ollama.com/artokun/gemma4-comfyui-mcp). Comfy is the disconnected `comfyui-mcp` stdio template, not an Artistry jump. Director Run remains the hold. The template does not connect by itself. After Connect and Director Run, one Ollama tool round may call that connected server. Tool text is filtered. Non-text results are withheld.

## Visual system

- Use vivid yellow and red with black and gray neutrals across app surfaces and states. Keep semantic status visible in text and preserve accessible contrast.

## Wardrobe

- Closet category defaults to All.
- New-piece form defaults to a Clean top (White oxford), not a bikini.
- Studio `read()` drops garment IDs that no longer exist and writes that prune back.
- Clean hides bikini and underwear. Wear with no actor selected must show an error, not fail silently.

## Floating avatar

The SFW floating avatar is the Hermes hatch pet, `src/assets/pets/hermes-pet.png`: full body, white shirt, black skirt, pinned to the right. A click runs Clean. Do not replace it with a corner chip or a CSS blob. `/hatch` in Hermes is how that pet is made. Trolly displays the installed sprite. It does not generate a new one.

## Files agents must keep current

Any behavior change updates, in the same commit:

- `AGENTS.md`
- `CLAUDE.md`
- `GEMINI.md`
- `docs/ARCHITECTURE.md` if the route or gate changed
- `STATUS.md` with what actually ran, not what was intended
- `README.md` when its feature or setup descriptions change

Do not commit probe scripts that read passwords, `.env` files, or `graphify-out/`.

## Not built yet

The aim includes Apps, Multi-Project, Design, Automations, Atlas, and Hot-Swap AI Plans. Those menus are not implemented. Do not claim they are.
