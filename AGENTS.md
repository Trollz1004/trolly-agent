# Agent rules — Trolly lane

Read this before editing `youandinotai/trolly-agent`. The same rules are in `CLAUDE.md` and `GEMINI.md`. If you change product behavior, update all three in the same commit.

## Identity

- **Lane boundary is enforced by git, not by convention.** This repo carries a pre-push hook (`scripts/hook-pre-push-lane.sh`) that refuses a push whose target remote is owned by the other lane. Install it with `git config --local lane.identity nsfw` and `cp scripts/hook-pre-push-lane.sh .git/hooks/pre-push`. The lane credential helper lives at `C:/git-helpers/gh-lane.sh` and is set repo-local by `C:/git-helpers/lane-init.sh`, which also installs the hook. Run `lane-init.sh` right after cloning, before the first push.

- This repo is the only GitHub repo for this node. Push only as `youandinotai`.
- Never fetch, clone, or push a Trollz1004 repo from this lane. One exception: when the signed-in account has read-only access here, a branch may be pushed to a fork of this repo solely to open a PR into `feature/initial-build`. Never push the canonical default branch, and never publish a different product from the fork.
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
- MCP transport is stdio or Streamable HTTP. The HTTP form saves an http(s) URL only; no token is stored and there is no OAuth flow, so an OAuth-protected server answers 401. JSON and SSE replies and `Mcp-Session-Id` reuse are supported.
- Stage's persisted **MCP tools** toggle lets the selected model call connected tools through the main-process loop: one JSON `{"tool","arguments"}` call per reply, unknown names corrected with the valid list, 6 steps by default (12 at most), results clamped to 4,000 characters, and each result passed through the active text policy after the call. The call happens before that screen.
- Mind → Lorebooks stores read-only built-ins plus user copies, each with a 2D portrait and an optional Studio VRM/GLB. A selected book is prepended to the Stage prompt; entries match by key or meaning-bearing words, activate recursively two hops deep, and cap at 8 active entries.

## Safety and Vault

- Check a full, self-reported date of birth against 21+ in memory; never persist the date or imply identity verification. Older year-only verification is invalid.
- Vault IPC requires 21+ verification and Adult mode. Media bytes and file names are AES-256-GCM encrypted at rest; legacy plaintext Vault files require an explicit migration confirmation. Locking clears the in-memory key.
- Validate After Dark prompts before uploading the reference image. Require a clearly stated numeric age of 21+ for every depicted person and keep the local visual check fail-closed.
- **Flagged images are quarantined, never deleted and never shown.** Every generated image, avatar, and render goes past the local visual judge before any person sees it, and the judge fails closed. If the judge flags anything that could look like a minor — even by pure mistake, and even in the clean (SFW) build — the render is moved into the locked evidence folder under the runtime data directory, logged with its prompt, time, user account, and log line, kept for at least one year, and Josh is alerted **by text only**: the flag number and the time, never the picture and never the prompt. Nothing is ever shown to a user, posted, sent, uploaded, shared, or forwarded. The CyberTipline report to NCMEC is prepared but not filed: an attorney sets up Josh's company account and confirms the steps before the platform takes users, so this repo prepares the record and never files it. A prompt that looks like someone probing the safeguards blocks that user account. **This rule is identical in the SFW and NSFW builds and on both the `Trollz1004` and `youandinotai` accounts.** The only difference between lanes is what content may be generated, never whether a flagged image gets reported. An ordinary bad render (a melted hand, a broken face on an adult) goes into the compressed archive with a log line. Nothing is ever permanently deleted. See `src/lib/safety-quarantine.ts` and `electron/main/safety-alert.ts`.
- `.soul` presets load and save only inside the runtime data directory. An NSFW preset is rejected until the current 21+ check passes. Clean saves redact sexual memory. Adult saves seal memory with AES-256-GCM and reload it only with the Vault key. Loading or saving does not run a model, apply a LoRA, or expand the avatar.
- Incoming Telegram text is accepted locally and passes the active text filter. No bot token is stored or sent, and no Telegram network call is made.
- The node roster lists names, projects, and an optional local origin. A link keeps only the origin, drops any path or token, and opens no connection.
- Panda is an agent router. It names one agency skill. If Panda Code is down, local skill cards name that skill. Ordinary chat is not forced to engineering. The named agent keeps chat. Image, video, and edit jobs stay in that chat and use only `artokun/gemma4-comfyui-mcp:e2b` (https://ollama.com/artokun/gemma4-comfyui-mcp). Comfy is the disconnected `comfyui-mcp` stdio template, not an Artistry jump. Director Run remains the hold. The template does not connect by itself. After Connect and Director Run, one Ollama tool round may call that connected server. Tool text is filtered. Non-text results are withheld.

## Infinite worlds and media backends

- Infinite worlds live in the Worlds tab. Ten preset worlds, each with a lorebook: three stills and one clip of the SAME woman. The identity match is structural, not a style instruction: still 0 is rendered from the shared appearance string, stills 1 and 2 are rendered as image-to-image of still 0, and the clip is rendered as LTX-Video image-to-video of still 0. One prompt alone does not pin a face. Every depicted person is 21 or older.
- Stage scenery is 2D or 3D and comes from the world definition. It is scenery, not a world model.
- Media backends are clients: ComfyUI (8188), Uncensored Local Studio (8080), Maestro, and the cloud gateway. The app probes them and picks one that is up. Maestro is the director backend; it plans and routes the job and the app shows its plan. Maestro's agent-facing routes are `/api/v1/agent-access` (creative-context, prepare-authored, submit-authored, jobs/{id}) plus `/api/v1/director/pipeline/start`; its base URL is set with `TROLLY_MAESTRO_URL` because Pinokio allocates its ports dynamically.
- An explicitly selected image checkpoint must not be silently overridden by auto-detection. A model the caller names always wins; when the caller names nothing, a standalone Z-Image build is preferred and the first full checkpoint is the fallback. An anchor still and the stills derived from it must use the same model and the same VAE.
- Agent built-in tools (world_list, world_lorebook, world_scenery, memory_remember, memory_search, memory_note) are Trolly's own, not MCP servers. They work with nothing connected. An unknown tool name is an error, never a silent success.
- Session memory has three layers: session notes, long-term memories, and a session graph of nodes and edges. Repeating a title updates the existing memory instead of duplicating it.
- Ollama harnesses use the native Ollama API, not an OpenAI-style /v1 path. The Minimax harness always resolves to the uncensored model. Dolphin is the default chat model.

## Graph and session-memory workflow

- The knowledge graph is Graphify. It runs as a stdio MCP server
  (`graphify-mcp`, 13 tools) and is registered in Hermes, not in Trolly.
  `hermes mcp list` shows it as `graphify`.
- The graph artifact is `graphify-out/graph.json`. That directory stays out
  of the commit. Graphify classifies `.env` files as sensitive and skips them;
  do not work around that.
- `graphify extract . --code-only` indexes the code with no LLM key. A full
  extract needs a key and reaches out to a model, so it is a deliberate act.
- Trolly's own session memory is separate from the graph: session notes,
  long-term memories, and a node/edge graph of them, all local.

## Skill and MCP sources

- Skills come from `skills.sh`, ClawHub, and GitHub. `npx skills add <repo> --skill <name>` is the normal path, but it fails in this shell with `SKILLS_GIT_CLONE_FAILED ... spawn EPERM` because Node's `child_process` is blocked. Clone the repo with `git clone` and copy the skill folder into `C:\Users\joshi\AppData\Local\hermes\skills\<category>\<name>` instead.
- `clawhub install <owner>/<slug>` ignores `--dir` and writes to `~/.openclaw/workspace/skills/`. Those skills need moving and adapting.
- Known-good MCP servers here: **Graphify** (13 tools, local stdio, no key), **REA** (`npx -y rea-agents@7.0.0 setup --client hermes`, 274 tools), **mcp-knowledge-graph**, and the official **server-memory**.
- Trolly's MCP supervisor speaks stdio JSON-RPC only. HTTP transport is not implemented, so only stdio servers can be connected from the app.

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
