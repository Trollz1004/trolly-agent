# Trolly Agent

**The clean lane. SFW only. No minors, no real people, no gore.**

A local-first 3D agentic studio and desktop companion: build a character in 3D, dress it, set a scene, and give it tools through a Director preview that runs nothing until you press **Run**.

Clean-room reimplementation of the AIRI desktop agent's *feature set* (Moeru AI,
v0.14.1). Feature-matched and visually distinct — no original code, artwork, copy,
fonts, or brand tokens are reused.

> I'm an electrician, not a developer. I build this the way I was taught to work on a
> live panel: prove it is dead, lock it out, and make the failure mode safe. — Josh

**Read [SAFETY.md](SAFETY.md) before running it.** That document is the floor: what this
build refuses, what protects other people, what protects the models it uses, and where
the build is ahead of the code. It does not move.

**Public repo, private material.** This repository contains code, tests, and policy. It
never contains generated media, user data, patient data, identity documents, model
weights, provider keys, Vault keys, or `.soul` presets — those live outside the source
tree under the runtime data directory. Public is the accountability; the material is
never in the tree.

---

## What it does

| Surface | What you get |
|---|---|
| **Stage** | Select a provider, model, and loaded agent profile. Every request waits in the Director preview; Stop makes no call. |
| **Studio** | The 3D creation surface: load a VRM or GLB actor, fit wardrobe, set hair, smile, and scene, and save the look locally. No model assets are committed. |
| **Workspace** | Save tasks and notes locally, update their status, and resume them into Stage without auto-running. |
| **Tools (MCP)** | Configure stdio filesystem, agent, browser, or Playwright servers. Connecting and calling tools requires the 21+ check and an explicit action. |
| **Providers** | Use local Ollama, OmniRoute-compatible endpoints, OpenCode through OmniRoute, or a Hermes proxy. Pull and delete local Ollama models. |
| **Artistry** | Generate video or images on local ComfyUI. Clean checks common explicit wording but does not classify every generated image/video. |
| **Mind** | Consciousness (the persona), long-term memories, prompt recipes, and content preferences. |

Runtime data remains on this device unless a provider endpoint or MCP server is
explicitly configured. Provider credentials stay in the provider service, not Trolly.

---

## The rules this build keeps

- **The Director hold.** Stage classifies first and shows the specialist, backend, model, and steps. **Run** executes. **Stop** spends nothing and opens nothing. Loading a profile is not execution; resuming a task fills the composer.
- **The 3D Studio is the only 3D creation surface.** Other surfaces route to it. Studio data lives outside the source tree; a source-tree path is rejected, including through a junction.
- **Tools are opt-in.** A fresh install starts no MCP server. Connecting or calling a tool requires the current 21+ check and an explicit action. Tool output is screened after the call; a server side effect cannot be undone by filtering.
- **Fixed limits.** No minors in any form. No real people. No gore or extreme violence. Sensitive operations require the 21+ check; it is self-reported, never stored, and not identity verification.
- **Local first, no surprise endpoints.** The app talks to a provider or MCP server only when the user configured one. Provider credentials stay in the provider service, not Trolly.
- **The image incident rule is the floor.** A flag that could look like a minor is locked, recorded, and alerted on with text only — never shown, never sent to another model, never deleted. The record carries the prompt, time, account, model, hash, and a one-year retention floor. The quarantine module and its tests are in the repo (`src/lib/safety-quarantine.ts`, `tests/safety-quarantine.test.mjs`). It is wired to the app's gated path today; standard image/video output is not automatically classified, and chat image attachments are blocked. Where a generation path is not wired to the rule, the build does not call the result safe.
- **Claims stay smaller than the evidence.** Standard image/video output is not automatically classified today, and chat image attachments are blocked. [SAFETY.md](SAFETY.md) says where the build is ahead of the code.

---

## Quick start

```bash
npm install
npm run build
npm start
```

`npm start` builds and launches the app on your desktop with a visible window.

| Command | Purpose |
|---|---|
| `npm run dev` | Vite dev server on :48701 (set `TROLLY_DEV_URL` to point Electron at it) |
| `npm run build` | Compile Electron (tsc) + renderer (vite) + assets |
| `npm test` | Unit tests (MCP client, ComfyUI graph, brand-leak scanner) |
| `npm run typecheck` | `tsc` for main/preload, `vue-tsc` for the renderer |
| `npm run verify:leak` | Brand-leak scanner over the shipped product surface |
| `python scripts/make-icons.py` | Regenerate the app/tray icons (pure stdlib) |

---

## Backends it talks to

All of these are **clients** — Trolly Agent never owns the server.

| Backend | Default | Used for |
|---|---|---|
| Ollama | `http://127.0.0.1:11434` | Local + cloud LLMs; manage installed local models. |
| OmniRoute | `http://127.0.0.1:20128/v1` | OpenAI-compatible provider gateway; credentials are configured in OmniRoute. |
| OpenCode | OmniRoute by default | Uses the selected OpenCode-backed model exposed by the configured gateway. |
| Hermes | `http://127.0.0.1:8645/v1` | Local OpenAI-compatible proxy, when available. |
| ComfyUI | `http://127.0.0.1:8188` | Video / image generation on your GPU. |
| MCP servers | per-config | Tools the character can call. |

### ComfyUI and CORS

Trolly Agent calls ComfyUI from the Electron **main** process, so it never
hits a browser CORS check. Other apps that call ComfyUI from a renderer do —
for those, ComfyUI must be started with the CORS header enabled:

```
python main.py --enable-cors-header "*"
```

On this machine Comfy Desktop stores its launch arguments in
`%APPDATA%\Comfy Desktop\installations.json` under `launchArgs`; that file
already carries `--enable-cors-header "*"` for every installed instance.

### MCP servers

Fresh installs have no preconfigured or auto-started MCP processes. The Tools
view provides templates for filesystem, custom agent tools, browser, and
Playwright servers. The filesystem template requires an explicit allowed folder.
New servers stay disconnected until the user chooses **Connect**; an existing
server explicitly marked `enabled` in local configuration may reconnect at
startup. MCP transport is currently stdio only. Configuration is saved in
`data/mcp-servers.json`. Connecting or calling a tool requires the 21+ check.
The filesystem template passes the chosen folder to its server but does not
sandbox the server process or its OS account.
There is no separate plugin runtime; integrations are configured MCP servers.

Agent profiles load from `data/agent-profiles.json` and are selectable in Stage.
Loading profiles does not execute them. The selected profile is applied only
after the user approves the Director plan with **Run**.

---

## The Mind

`Mind` is the agent's persistent identity, stored as one readable JSON file at
`data/mind.json`:

| Tab | What it holds |
|---|---|
| **Consciousness** | The persona prepended to every conversation. Edit it and the next message uses it. |
| **Memories** | Long-term facts that persist between sessions, with tags. |
| **Recipes** | Reusable prompts you can drop into the chat. |
| **Preferences** | Sensitive operations require a 21+ age check. |

### Sensitive operations and the age check

Sensitive operations require the current 21+ check. It uses a full date of birth in
memory, never stores the date, and is not identity verification; older year-only checks
are invalid.

The fixed limits above cannot be toggled off. Clean is the default at launch and after a
full renderer reload; a saved preference never restores sensitive visuals by itself.
Standard text checks are lexical heuristics: they cover common explicit wording but do
not classify generated images or video. Generation and agent tasks can continue behind
the Clean cover; media previews are hidden there.

This page documents the clean surface. The app's separate gated code is not part of this
lane and is not described here.

## Speech and Vision

Both run locally, with no cloud service:

- **Speech (TTS)** uses the Windows SAPI voice set through `System.Speech`.
  Audio is written to `data/speech/*.wav` and played back in-app.
- **Vision attachments** are currently blocked in Stage because Trolly has no
  age/content classifier for user-supplied images. The provider adapter itself
  sends images only to the selected Ollama service; removing the block requires
  a separately reviewed local classifier.
- **Dictation** records a bounded WebM clip and transcribes it with a local
  Whisper model if one is present in Ollama. The transcript passes the active
  text-content policy before it is returned.

## Architecture

```
electron/
  main/index.ts            window, tray, IPC, provider/profile/workspace startup
  main/mcp-supervisor.ts   owns explicitly configured stdio MCP servers
  main/provider.ts         Ollama and OpenAI-compatible provider adapter
  main/ollama.ts           Ollama models, chat, pull, and delete
  main/agent-registry.ts   local agent profile registry
  main/workspace.ts        persistent local task store
  main/studio.ts           local 3D studio store (actors, wardrobe, scenes)
  main/comfy.ts            ComfyUI client (status, checkpoints, generate)
  main/speech.ts           offline SAPI speech synthesis
  main/mind.ts             persona, memories, recipes, preferences
  preload/index.cjs        the only renderer surface (contextBridge)
src/
  lib/mcp-client.ts        JSON-RPC 2.0 over newline-delimited JSON
  lib/studio-types.ts      studio records and wardrobe types
  lib/comfyui.ts           workflow graph builders + history parsing
  views/                   Stage, Studio, Workspace, MCP, Providers, Artistry, Mind
scripts/
  verify-no-leak.mjs       Remake "100% Yours" leak scanner
  make-icons.py            icon generator (no dependencies)
tests/                     node:test suites
```

The renderer has **no Node access**: `contextIsolation: true`, `nodeIntegration: false`,
and a strict CSP. Every capability crosses the preload bridge.

---

## Local data

The app's data directory defaults to a `data` folder under Electron's
runtime-resolved `userData` location. Set `TROLLY_DATA_DIR` to override that
root. `TROLLY_STUDIO_DIR` can override the studio folder; it must remain outside
the application source tree. `TROLLY_STUDIO_SAMPLE_MODEL` optionally points to a
local model copied into the studio assets on first setup.

```
data\
  agent-profiles.json  loaded local agent roster
  mcp-servers.json     MCP server registry
  tasks.json           workspace tasks and notes
  mind.json            persona, memories, recipes, preferences
  artistry\            generated media
  speech\              synthesized WAV files
  userData\            Electron state
```

---

## Two rules this codebase keeps

**1. Clean-room.** The upstream project's brand tokens must not appear in the shipped
product surface (`src/`, `electron/`, `assets/`). `npm run verify:leak` fails the
build if they do. Provenance documents and the test-suite are not product surface and
are excluded by design.

**2. No surprise endpoints.** Trolly uses local services by default. External
network requests occur only when a user-configured provider or MCP server makes
them; provider credentials are not stored in Trolly. OpenAI-compatible providers
must expose `/models` and `/chat/completions`.

Chat image attachments are currently blocked pending local safety classification.

---

## License

MIT. Clean-room reimplementation; no upstream code or assets are included.
