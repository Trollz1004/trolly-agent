# Claude Code: Trolly Agent

Follow `AGENTS.md`. This file exists so Claude loads the same rules.

- This is the public, general-audience build. There is no other mode, no age gate, and no setting that relaxes the content filter. Do not add one.
- Changes arrive by pull request. Never push to the default branch and never force-push.
- **Flagged images are quarantined, never deleted and never shown.** Every generated image, avatar, and render goes past the local visual judge before any person sees it, and the judge fails closed. If the judge flags anything that could look like a minor — **even by pure mistake** — the render is moved into the locked evidence folder under the runtime data directory, logged with its prompt, time, user account, and log line, kept for at least one year, and Josh is alerted **by text only**: the flag number and the time, never the picture and never the prompt. Nothing is ever shown to a user, posted, sent, uploaded, shared, or forwarded. The CyberTipline report to NCMEC is prepared but not filed: an attorney sets up Josh's company account and confirms the steps before the platform takes users, so this repo prepares the record and never files it. A prompt that looks like someone probing the safeguards blocks that user account. An ordinary bad render (a melted hand, a broken face) goes into the compressed archive with a log line. Nothing is ever permanently deleted. See `electron/main/render-safety.ts`, `src/lib/safety-quarantine.ts`, and `electron/main/safety-alert.ts`.
- `ComfyClient` checks image bytes before it writes or returns them. Video has no check yet, so its preview stays hidden. Never mark something reviewed that did not pass.
- Stage holds every send in the Director panel until Run. Stop makes no model call. Image, video, and edit jobs stay in chat on `artokun/gemma4-comfyui-mcp:e2b` only. Comfy is the disconnected `comfyui-mcp` template. After Connect and Run, one tool round may call it.
- MCP servers are stdio only and stay disconnected until the user presses Connect, on every launch. Text output is filtered and non-text output is withheld, but side effects can occur first.
- Runtime data stays under Electron's runtime-resolved `userData` location (or `TROLLY_DATA_DIR`). The Studio path must stay outside the source tree. Do not hardcode machine-specific paths. Resume only fills Stage.
- Chat image attachments are blocked until they can be checked locally.
- `.soul` presets load and save only inside the runtime data directory, and filtered memory is redacted both ways.
- Incoming Telegram text is filtered locally. No bot token is stored or sent, and no Telegram network call is made.
- The node roster lists names, projects, and an optional local origin. A link opens no connection.
- Panda is an agent router. It names one agency skill. Healthcare is not a router option. Director Run remains the hold.
- Ollama model pull and delete are explicit, with confirmation before delete. Provider keys stay in the provider service.
- The avatar's own clothing stays on and chosen pieces go over it. A model with no recognised clothing stays covered.
- App palette: vivid yellow and red with black and gray neutrals, and accessible contrast.
- If you change behavior, update `AGENTS.md`, this file, and `GEMINI.md` before the commit.
- Do not commit password probes, `.env`, generated media, or `graphify-out/`.
