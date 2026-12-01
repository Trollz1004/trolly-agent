# Claude Code — Trolly lane

Follow `AGENTS.md`. This file exists so Claude loads the same rules.

- Repo: `youandinotai/trolly-agent` only. Never Trollz1004.
- No healthcare specialist. Adult mode, After Dark, MCP connections/tool calls, and Vault access require a self-reported 21+ age check; it is not identity verification. No minors or gore; blood and gore stay in the negative.
- The floating avatar is the Hermes hatch pet on the right. A click runs Clean. No corner chip.
- Stage holds every send in the Director panel until Run. Stop makes no model call. Image, video, and edit jobs stay in chat on `artokun/gemma4-comfyui-mcp:e2b` only. Comfy is the disconnected `comfyui-mcp` template. After Connect and Run, one tool round may call it.
- Provider/model selection is on the initial Stage; agent profiles load but never auto-run. Standard media prompts reject adult, under-21, and gore terms; text checks are not an image/video classifier. Local dictation uses a bounded WebM transcription request with filtered text output.
- Workspace tasks and agent profiles stay in local app data under Electron's runtime-resolved `userData` location (or `TROLLY_DATA_DIR`); Vault and Studio paths must remain outside the source tree. Do not hardcode machine-specific local paths. Resume only fills Stage.
- Fresh MCP setup has no commands or auto-connections. New templates are stdio-only and stay disconnected; previously enabled entries may reconnect at startup only after 21+ verification. Connect and tool calls require 21+ verification. MCP output is text-filtered in both modes; non-text output is blocked, but server side effects can occur before filtering. The filesystem template passes a chosen root but does not sandbox the server process.
- Vault media and names are AES-256-GCM encrypted at rest; migrating legacy files requires explicit confirmation. Lock clears the in-memory key.
- Chat image attachments are blocked until they can be age/content classified. After Dark prompts require numeric 21+ ages and are validated before image upload.
- Flagged images are quarantined, never deleted and never shown: the local judge fails closed, a flagged render is locked with its prompt, time, account and log line for at least a year, and Josh is alerted by text only (flag number and time, never the picture). The NCMEC/CyberTipline record is prepared, not filed. A prompt probing the safeguards blocks that account. Identical in the SFW and NSFW builds and on both accounts. An ordinary bad render goes to the compressed archive with a log line; nothing is ever permanently deleted. See `src/lib/safety-quarantine.ts`.
- `.soul` presets load and save only inside the runtime data directory, including saves. NSFW presets stay rejected until the current 21+ check passes. Clean saves redact sexual memory. Adult saves seal it with AES-256-GCM and reload it only with the Vault key. Neither runs a model or applies a LoRA.
- Incoming Telegram text is filtered locally. No bot token is stored or sent, and no Telegram network call is made.
- The node roster lists names, projects, and an optional local origin. A link keeps only the origin, drops any path or token, and opens no connection.
- Panda is an agent router. It names one agency skill. If Panda Code is down, local skill cards name that skill. Ordinary chat is not forced to engineering. The named agent keeps chat. Gemma is its local Ollama MCP and Comfy is a tool it may use. Neither opens Artistry by itself. Director Run remains the hold.
- Ollama model pull/delete are explicit, with confirmation before delete. Provider keys stay in the provider service.
- App palette: vivid yellow/red with black/gray neutrals and accessible contrast.
- Wardrobe defaults to All and a Clean top. Ghost garment IDs are pruned on studio read.
- Infinite worlds: ten preset worlds, each with a lorebook of three stills and one clip of the SAME woman (21+ only). The identity match is structural, not stylistic: still 0 comes from the shared appearance string, stills 1 and 2 are image-to-image of still 0, and the clip is LTX-Video image-to-video of still 0. Stage scenery is 2D/3D from the world definition.
- Media backends are clients: ComfyUI, Uncensored Local Studio, Maestro (director), and the cloud gateway. The app probes them and picks one that is up. Maestro's agent-facing routes are `/api/v1/agent-access` (creative-context, prepare-authored, submit-authored, jobs/{id}) plus `/api/v1/director/pipeline/start`, and its base URL comes from `TROLLY_MAESTRO_URL` because Pinokio allocates its ports dynamically.
- An explicitly selected image checkpoint must not be silently overridden by auto-detection: a named model always wins, and an unnamed render prefers a standalone Z-Image build. An anchor still and its derivatives must share a model and a VAE.
- Built-in agent tools (worlds, scenery, session memory) are Trolly's own and need no MCP server. An unknown tool name errors; it never silently succeeds.
- Session memory: session notes, long-term memories, and a session graph. A repeated title updates rather than duplicates.
- Ollama harnesses use the native Ollama API, not /v1. The Minimax harness resolves to the uncensored model; Dolphin is the default chat model.
- MCP servers available here: Graphify (13 tools), REA (`npx -y rea-agents@7.0.0 setup --client hermes`, 274 tools), mcp-knowledge-graph, server-memory. Trolly's MCP supervisor is stdio only; HTTP transport is not implemented. `npx skills add` fails here with spawn EPERM - clone and copy the skill folder into the Hermes skills dir by hand.
- The knowledge graph is Graphify, a stdio MCP server registered in Hermes (13 tools). Its artifact is `graphify-out/`, which stays uncommitted and skips `.env` files as sensitive.
- If you change behavior, update `AGENTS.md`, this file, and `GEMINI.md` before the commit.
- MCP is stdio or Streamable HTTP. An HTTP entry stores an http(s) URL only; there is no OAuth flow, so an OAuth- or bearer-protected server answers 401. Never put a token in MCP arguments or the saved server config.
- Stage's persisted **MCP tools** toggle runs the main-process agent loop: one JSON `{"tool","arguments"}` call per reply, unknown names corrected, 6 steps by default (12 at most), results clamped to 4,000 characters, and every result screened by the active text policy after the call. Tool side effects happen before that screen.
- Mind → Lorebooks holds read-only built-ins plus copies. A selected book is prepended to the Stage system prompt; entries match by key or meaning-bearing words, activate recursively two hops deep, and cap at 8.
- Do not commit password probes, `.env`, or `graphify-out/`.

- **Lane boundary is enforced by git, not by convention.** This repo carries a pre-push hook (`scripts/hook-pre-push-lane.sh`) that refuses a push whose target remote is owned by the other lane. Install it with `git config --local lane.identity nsfw` and `cp scripts/hook-pre-push-lane.sh .git/hooks/pre-push`. The lane credential helper lives at `C:/git-helpers/gh-lane.sh` and is set repo-local by `C:/git-helpers/lane-init.sh`, which also installs the hook. Run `lane-init.sh` right after cloning, before the first push.
## Freebuff, credit, and the mission

- Freebuff is Josh's preferred build environment. He is grateful for it, and it is free because of unobtrusive ads. Do not invent a paid tier, "free credits," a referral or affiliate link, or describe Freebuff as a Trolly feature.
- Freebuff is not a sponsor, partner, or endorser of Trolly or the mission unless Freebuff says so in writing. Ask before putting its name, logo, or a claim into the product or the stream. Credit is opt-in and revocable; if Freebuff approves, a visible thank-you is welcome (the same courtesy extended to x2v studio).
- The mission is Josh's: a 24/7 mission-control stream of AI helping kids who need medical care, contrasted with greed, not people. It is not an app feature — no mission tab, donation flow, or patient data, and no claim that the app helps real patients without verified evidence.
- For how to run a session with him, read `docs/CLAUDE-SESSION-PROMPT.md`.