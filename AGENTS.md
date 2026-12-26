# Agent rules: Trolly Agent

Read this before editing this repository. The same rules are in `CLAUDE.md` and `GEMINI.md`. If you change product behavior, update all three in the same commit.

## Identity

- This is the public, general-audience Trolly Agent. There is no other mode, no age gate, and no setting that relaxes the content filter. Do not add one. `tests/general-audience.test.mjs` fails if one returns.
- Changes arrive by pull request. Nobody pushes to the default branch and nothing is force-pushed.
- Healthcare is not a router option. Do not add it to agency cards or specialist lists.
- Text checks cover common wording. Do not claim that every reply or tool side effect is safe.

## Director hold

Chat and media jobs do not start when the user sends a message. The router classifies first. Stage shows a Director panel with the chosen specialist, task, backend, model, and steps. **Run** is the explicit approval gate. **Stop** spends nothing and does not open Artistry.

`planRouteSteps()` in `src/lib/task-router.ts` is the step list. Chat runs through the selected provider adapter only after Run. Do not bypass the hold with direct model or Comfy calls from the Stage send path.

## Providers, agents, and workspace

- Provider and model choices are available on the initial Stage screen. Ollama is local; other options use an OpenAI-compatible endpoint configured in its provider service. Never store provider keys in Trolly.
- OpenCode is exposed through OmniRoute by default; the Hermes choice targets the local Hermes proxy. These require the corresponding service and compatible endpoint to be running.
- The provider adapter can send images only through Ollama, but Stage blocks chat image attachments until they can be checked locally. Local dictation is limited to a bounded WebM transcription request and its text result is filtered. Explain limitations; do not silently drop attachments.
- The agent profile registry loads at startup and profiles are selectable. Loading is not execution; no agent runs until the user approves the Director plan.
- Runtime data defaults under Electron's `userData` location; `TROLLY_DATA_DIR` may override the root. The Studio directory must remain outside the source tree. Do not hardcode machine-specific local paths. Resume fills Stage; it never submits or runs a task.
- Ollama pull and delete actions are explicit. Confirm before deleting a model.

## MCP

- Fresh installs start with no MCP server commands. Templates are offered for filesystem, custom agent tools, browser, Playwright, and ComfyUI MCP (`npx --yes comfyui-mcp`, no machine path).
- Every server stays disconnected until the user presses Connect, on every launch. Never auto-connect a server or add machine-specific executable paths. Transport is stdio only.
- Calling a tool needs an explicit user action. MCP text output is filtered and non-text output is withheld. Side effects can occur before output filtering. A filesystem template passes the selected root to the server; it does not sandbox arbitrary commands.

## Safety

- `ComfyClient` inspects image bytes before it writes or returns them. Keep that order. Video has no check yet, so it comes back with `reviewed: false` and `SafeMedia` keeps it hidden. Never mark something reviewed that did not pass the check.
- **Flagged images are quarantined, never deleted and never shown.** Every generated image, avatar, and render goes past the local visual judge before any person sees it, and the judge fails closed. If the judge flags anything that could look like a minor — **even by pure mistake** — the render is moved into the locked evidence folder under the runtime data directory, logged with its prompt, time, user account, and log line, kept for at least one year, and Josh is alerted **by text only**: the flag number and the time, never the picture and never the prompt. Nothing is ever shown to a user, posted, sent, uploaded, shared, or forwarded. The CyberTipline report to NCMEC is prepared but not filed: an attorney sets up Josh's company account and confirms the steps before the platform takes users, so this repo prepares the record and never files it. A prompt that looks like someone probing the safeguards blocks that user account. An ordinary bad render (a melted hand, a broken face) goes into the compressed archive with a log line. Nothing is ever permanently deleted. See `electron/main/render-safety.ts`, `src/lib/safety-quarantine.ts`, and `electron/main/safety-alert.ts`.
- `.soul` presets load and save only inside the runtime data directory. Memory that matches the content filter is redacted both ways. Loading or saving does not run a model, apply a LoRA, or expand the avatar.
- Incoming Telegram text is accepted locally and passes the text filter. No bot token is stored or sent, and no Telegram network call is made.
- The node roster lists names, projects, and an optional local origin. A link keeps only the origin, drops any path or token, and opens no connection.
- Panda is an agent router. It names one agency skill. If Panda Code is down, local skill cards name that skill. Ordinary chat is not forced to engineering. The named agent keeps chat. Image, video, and edit jobs stay in that chat and use only `artokun/gemma4-comfyui-mcp:e2b` (https://ollama.com/artokun/gemma4-comfyui-mcp). Comfy is the disconnected `comfyui-mcp` stdio template, not an Artistry jump. Director Run remains the hold. The template does not connect by itself. After Connect and Director Run, one Ollama tool round may call that connected server. Tool text is filtered. Non-text results are withheld.

## Visual system

- Use vivid yellow and red with black and gray neutrals across app surfaces and states. Keep semantic status visible in text and preserve accessible contrast.

## Wardrobe

- Categories are hat, top, dress, and shoes. Closet category defaults to All, and the new-piece form defaults to White oxford.
- The avatar's own clothing always stays on and chosen pieces go over it. Only its shoes are swapped. A partly dressed model also gets a day dress and shoes. A model with no recognised clothing stays covered.
- Studio `read()` drops retired categories and garment IDs that no longer exist. It keeps one backup of the original file first.
- Wear with no actor selected must show an error, not fail silently.

## Floating avatar

The floating avatar is the Hermes hatch pet, `src/assets/pets/hermes-pet.png`, pinned to the right. It is decoration and takes no clicks. Do not replace it with a corner chip or a CSS blob.

## Files agents must keep current

Any behavior change updates, in the same commit:

- `AGENTS.md`
- `CLAUDE.md`
- `GEMINI.md`
- `docs/ARCHITECTURE.md` if the route or gate changed
- `STATUS.md` with what actually ran, not what was intended
- `README.md` when its feature or setup descriptions change

Do not commit probe scripts that read passwords, `.env` files, generated media, or `graphify-out/`.

## Not built yet

The aim includes Apps, Multi-Project, Design, Automations, Atlas, and Hot-Swap AI Plans. Those menus are not implemented. Do not claim they are.
