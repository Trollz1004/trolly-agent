# Status — local development and verification

This records results observed in the current worktree. No deployment or
publication was performed.

## Infinite worlds, media backends, and this node (2026-11-30)

New node `STUDIO-4070TI`: i9-11900K, 64 GB RAM, RTX 4070 Ti 12 GB, Windows 11,
C: only (no D: drive). This is a fresh machine, so every backend was installed
from scratch on it.

### Verified by running it

- `node --test tests/` — **172 passed, 0 failed**. Two pre-existing failures
  (`soul-preset`, `telegram-message`) were fixed first: they imported
  `content-policy` and `vault-lock` without a file extension, which Node's ESM
  loader cannot resolve. `tsconfig.json` now sets `allowImportingTsExtensions`.
- `npm run typecheck` — passed (Electron `tsc` and renderer `vue-tsc`).
- `npm run build` — passed. Vite reports a 994.73 kB chunk, above its 500 kB advisory.
- `npm run verify:leak` — **PASS, 0 source-brand tokens**.
- `git diff --check` — clean.
- ComfyUI **0.46.0** installed at `C:\ComfyUI` with **torch 2.11.0+cu128**
  (`cuda_available True`, 11.99 GB VRAM seen). `torchvision` had to be moved to
  `0.26.0+cu128` to match torch; the CPU build raised
  `operator torchvision::nms does not exist` at startup.
- Model set actually downloaded and loaded: `z_image_turbo_int8_convrot`
  (5.91 GB), `qwen_3_4b_fp8_mixed` (5.25 GB), `ae.safetensors` (0.32 GB).
  NVFP4 was downloaded then removed: it targets Blackwell (sm100), not Ada.
- `node scripts/probe-generate.mjs` — **real local image render**, saved a
  1.34 MB PNG of a brass key on a salt-crusted bench. A vision pass confirmed
  a coherent photorealistic image with no people and no sexual content.
- `node scripts/probe-generate.mjs ... cloud` — **real cloud image render**
  through the gateway, saved a 1.2 MB PNG. A vision pass confirmed an adult
  woman in a neon alley, no sexual content.
- `node scripts/probe-video.mjs ... cloud` — **real video render**, a 742,867
  byte MP4 downloaded from the gateway.
- `node scripts/probe-starters.mjs saltworks comfyui` — **real lorebook
  starter set**: three stills of one woman (28 year old Sri Lankan woman,
  silver-grey locs, stormy blue eyes). Vision passes on all three confirm the
  same subject: braided/locked hair, blue eyes, dark complexion, charcoal top.
  The local clip was skipped: no local video checkpoint is installed yet.
- The live Electron app was driven over CDP: the **Worlds** view renders, lists
  the ten preset worlds, shows the selected world's lorebook, offers the
  2D/3D stage, and paints a layered 2D scenery (burgundy hills, coral
  foreground, grey spires). The backend probe reported
  `cuda:0 NVIDIA GeForce RTX 4070 Ti` and marked studio and maestro offline.
- Ollama models pulled on this node: `rickypantis83/reef` (1.88 GB) and
  `jimscard/new-adult-writer` (8.95 GB). `reef` answered a chat turn over the
  native Ollama API. `new-adult-writer` returns its output in `thinking`, which
  `OllamaClient.chat` already falls back to.
- **Graphify MCP** (`graphify` 0.9.124, `graphify-mcp.exe` in
  `C:\Users\joshi\.local\bin`) was verified as a working stdio MCP server
  with 13 tools, then registered in Hermes with all 13 enabled:
  `hermes mcp list` reports `graphify  graphify-mcp  all  enabled`.

### Verified in the live app, not just in scripts

- The **Worlds** view was driven in the running Electron app with the
  `agent-browser` CLI (Vercel Labs, `npx skills add` cannot spawn git from this
  shell, so the skill was cloned and installed by hand into
  `C:\Users\joshi\AppData\Local\hermes\skills\agent-browser`).
  `agent-browser connect 48702` attaches to the app's CDP port and
  `agent-browser tab t2` selects the app window.
- Pressing **Generate starters** in the app produced the complete set and the
  view reported: **"Rendered 3 stills and 1 clip for Rosalind."**
  - Files written to
    `C:\Users\joshi\AppData\Roaming\Trolly Agent\data\worlds\worlds\saltworks\`:
    three PNGs (`saltworks-anchor_00007..00009_.png`) and
    `saltworks-anchor-clip.mp4` (601,086 bytes).
  - A vision pass on the three stills confirms **the same woman**: dark
    complexion, long silver-grey locs, black turtleneck, grey trousers,
    matching the lorebook's `28 year old Sri Lankan woman / silver-grey
    locs / stormy blue eyes` and the charcoal-turtleneck wardrobe.
  - The clip is a **cloud** render (text to video), so it matches the woman
    less exactly than the stills. The local image-to-video path keeps the
    identity exactly but needs an LTX checkpoint, which is not installed.
- Two live bugs were found this way and fixed:
  1. The three finished stills were **discarded** when the video step failed.
     Assets are now recorded as each one lands, and the clip falls back to
     the cloud when no local video checkpoint is installed.
  2. An explicitly chosen checkpoint was being **overridden** by the
     auto-detected Z-Image model. A named checkpoint now wins.

### More that was installed and verified

- **Pony Diffusion V6 XL** (the uncensored SDXL base) is now installed:
  6,938,041,050 bytes from
  `https://huggingface.co/LyliaEngine/Pony_Diffusion_V6_XL/resolve/main/ponyDiffusionV6XL_v6StartWithThisOne.safetensors`,
  verified HTTP 200 with a matching content-length, plus `sdxl_vae.safetensors`
  (334,641,162 bytes) in `models/vae/`. The mirrors tried first all returned
  HTTP 401 from this network; this one works.
- **Graphify** built the repo graph: **28,493 nodes, 76,618 edges, 656
  communities** in `graphify-out/graph.json`. A query for the starter-media
  path correctly resolves `LorebookEntry`, `StarterSpec`, `WorldDoc`,
  `buildStarters()`, `comfyImage()`, `cloudImage()`, and `cloudVideo()`.
  Graphify classifies `.env` and `.env.txt` as sensitive and skips them.
- **agent-browser** was installed from `https://github.com/vercel-labs/agent-browser`
  and now drives the app over CDP.
- **The Uncensored Local Studio produced a real image.** With Pony loaded on
  the GPU backend, `POST /v1/images/generations` returned HTTP 200 in **29.2 s**
  with a base64 PNG (832x1216, 2,024,375 bytes). A vision pass confirms a
  coherent portrait of an adult with no sexual content.
  Its backend probe initially reported "0 models" because the 4 s probe
  timeout expired while the Studio was busy rendering; the probe timeout is
  now 10 s, and the probe then reported Pony correctly.
- **Pinokio 8.4.1** is installed headlessly at `C:\PinokioHeadless\Pinokio.exe`
  with `PINOKIO_HOME=C:\pinokio`, and **Uncensored Local Studio** is installed
  under it. Its setup script completed ("Setup complete!"), the server runs on
  **:8080**, and `/api/health` returns `{"ok":true,"build":"text-image-v1"}`.
  The Studio picked up Pony V6 XL the moment it was dropped into its models
  directory: `/api/models` reports it as `detectedKind: image`, and
  `POST /api/restart-backend` loaded it on the GPU.
  The Studio reports models as `{filename, sizeBytes, detectedKind}`, not
  `{name}`, so the app's Studio client was corrected to read `filename`.
- **Identity continuity needed a real fix, and now has one.** Rendering all
  three stills from one appearance string and nearby seeds did **not** give the
  same woman: a verification sheet showed dark hair in one panel, silver hair
  in another, pale skin in one and dark skin in the third, and the clip was a
  different person entirely. One prompt cannot pin a face in a diffusion
  model. The fix is to condition every later asset on the first one:
  - still 0 is rendered from text;
  - stills 1 and 2 are rendered as **image-to-image of still 0**
    (`LoadImage` -> `VAEEncode` -> `KSampler` with `denoise: 0.55`), which
    keeps the face while still moving the pose and the setting;
  - the clip is rendered as **LTX-Video image-to-video of still 0**
    (`LoadImage` -> `LTXVImgToVideo`), so the woman in the clip is the woman
    in the still.
  The anchor file is pushed into ComfyUI's input folder with
  `POST /upload/image` before the graph is built.
  A verification sheet of anchor, image-to-image derivative and video frame
  now reads as one woman: the same updo with side-swept bangs, the same vivid
  blue eyes, the same facial structure, the same high-neck top.
  The same check was then run on the set the **app itself** produced through
  the Worlds tab, and the verdict was stronger: "Yes, strongly - the bright
  blue eyes, blue-black updo-like hair, facial structure, complexion, and the
  gray turtleneck-and-shorts outfit make them read as four versions of the
  same character." The clip is h264, 832x1216, 25 frames.
  `buildImg2ImgWorkflow()` and `buildLtxImgToVideoWorkflow()` implement the two
  new chains; `tests/identity-chain.test.mjs` covers them.
- **Local video now works.** LTX-Video 2B 0.9.8 distilled fp8
  (`ltxv-2b-0.9.8-distilled-fp8.safetensors`, 4,461,695,684 bytes) and the
  standalone T5 encoder (`t5xxl_fp8_e4m3fn_scaled.safetensors`, 5,157,348,688
  bytes) are installed, both verified HTTP 200 with matching content-length.
  The 0.9 build predates LTX-2.3, so the app's workflow builder was wrong for
  it: the 0.9 chain needs a standalone T5 loaded with `type: 'ltxv'` and a
  plain `KSampler`, not `LTXAVTextEncoderLoader` and the guider/sigmas chain.
  `buildLtxVideoWorkflow()` implements the 0.9 chain and `isLtx09Checkpoint()`
  picks between the two, so one app serves both builds.
  A real render through the app's own builder produced a **45,612 byte MP4**
  in about 9 seconds. `ffprobe` confirms `codec_name=h264, width=512,
  height=512, nb_frames=25, duration=1.0`, and an extracted frame is a
  coherent red ball on a wooden floor with no people and no sexual content.
- **The NSFW image path was verified end to end.** `scripts/gen-legal-adult-image.mjs`
  was repointed at this node's ComfyUI and ran a real render with Pony V6 XL:
  the repo's own `safetyVerdict` gate returned `legal adults only`, the job
  was accepted (HTTP 200), and a 1.10 MB PNG was produced. A vision check
  confirmed a clearly adult subject, no minors in frame, and no gore or blood.
  The script's old target (`192.168.0.8:8188`, `D:/Trolly/data`) was stale for
  this node and now points at `127.0.0.1:8188` and a path outside the source tree.

### MCP servers now live in Hermes

- **REA** is registered. `npx -y rea-agents@7.0.0 setup --client hermes --yes`
  wrote `mcp_servers.rea` into the Hermes config and installed the
  `reverse-engineer-anything` skill. `hermes mcp test rea` reports
  **Connected (1418 ms), 274 tools discovered**.
- **Graphify** stays registered (13 tools).
- Trolly itself now offers **REA**, **Graphify**, **Memory**, and
  **knowledge-graph memory** as MCP templates, all in portable `npx` form so no
  machine path is baked in.

### Corrections to earlier assumptions, from the research

- The upstream AIRI project has **no "scenery", no "infinite worlds", and no
  "character world" feature**. Its 2D/3D stage is a set of *display models*
  (Live2D, Spine, Tachie, MMD, VRM). Its *Lorebook* is real but narrow (a
  CCv3 `character_book` codec), and it is **not wired into prompt assembly**.
  So the Worlds feature here is an original implementation of the requested
  feature set, not a port of an upstream one.
- **REA is not an adult-content tool.** It is a general reverse-engineering
  agent (binaries, Electron/JS, .NET, Android, firmware, websites) with no
  adult surface to gate.
- The `remake` engine is `rubenhassid1/remake`, installed with
  `npm install -g github:rubenhassid1/remake` (the bare `remake` package on
  npm is an unrelated 2021 project). It has **no MCP server and no HTTP API**;
  `remake serve` is a static preview of the captured site.
  `moiru-labs/remake` does not exist.
- **Civitai downloads need a logged-in account** (HTTP 401 on every file
  tested). **AI Horde has no anonymous weight-download endpoint** either, so
  neither is a usable fallback for fetching model files.

#- **The default image model was silently displaced, and is fixed.** The
  checkpoint resolver filled in the first installed checkpoint *before* it
  checked whether a Z-Image build was available, so an auto-detected default
  was indistinguishable from a model the user had named. Installing Pony
  therefore made Pony the default, and the Z-Image branch became unreachable.
  The resolver now separates the two: a model the caller names always wins,
  and when the caller names nothing a standalone Z-Image build is preferred
  and the first full checkpoint is the fallback.
- **The Z-Image chain needed its own image-to-image.** A derivative of a
  Z-Image anchor encoded through a different model's VAE drifts in colour and
  detail. `buildZImageImg2ImgWorkflow()` loads the identical VAE and encodes
  the anchor with it, so the derivative never crosses VAEs. The starter
  generator's image-to-image and text-to-image calls also resolve the chain
  the same way, so an anchor and its derivatives always share a model.
- **Z-Image keeps its own sampler settings.** The starter spec carries
  SDXL-tuned values (30 steps, cfg 7). Z-Image Turbo is distilled and wants 8
  steps at cfg 1, so the inherited sampler settings are dropped for that
  chain and the model's own defaults apply.
- **The default path produces the better result, and it is verified.** With
  no checkpoint configured, the app rendered the saltworks set end to end on
  Z-Image: three stills and one clip, all reading as one woman, and the
  render now follows the lorebook description rather than fighting it -
  "28 year old Sri Lankan woman, silver-grey locs, stormy blue eyes" produced
  deep brown skin, black braids with silver-white highlights, and vivid blue
  eyes. The Pony path was the one that ignored "silver-grey locs" and
  rendered dark hair instead.
- **A missing checkpoint now says so.** With no checkpoint installed the
  graph reached ComfyUI with an empty `ckpt_name` and came back as an opaque
  400 about a missing node input. `requireImageCheckpoint()` and
  `requireVideoCheckpoint()` now fail with a message a person can act on.

- **The Maestro client was talking to routes that do not exist.** It guessed
  `/api/director/plan` and `/api/director/jobs`. Reading Maestro's own source
  on this machine shows the real surface is `/api/v1/agent-access`, reached by
  a four-step handshake: `creative-context` -> `prepare-authored` ->
  `submit-authored` -> `GET jobs/{job_id}`. The Director pipeline has its own
  route, `POST /api/v1/director/pipeline/start`, and Maestro also serves a
  Worlds API at `/api/v1/worlds`. The client now speaks the real handshake,
  with the route paths and body shapes in `src/lib/maestro.ts` and covered by
  `tests/maestro-client.test.mjs`, which walks the whole exchange against a
  stub server. The OpenAI-shaped image route stays as a fallback so a plain
  still still renders.
- **Maestro's MCP is not on 7860.** The MCP endpoint is a separate HTTPS
  controller on a dynamically chosen port with OAuth; there is also a local
  STDIO mode. The 7860 default only applies when Maestro runs outside
  Pinokio, and under Pinokio its own ports are allocated from a 42003+ pool.
  `TROLLY_MAESTRO_URL` overrides the base URL for that reason.
- **Maestro's agent-access surface has 30 tools, not 24.** The count was 19 on
  2026-10-31, 24 on 2026-11-01 and 30 since 2026-11-07. The Director
  pipeline is real and substantial: `app/services/director/` holds the
  orchestrator, planners for music video, short film and podcast, renderers and
  validators, over a `ProductionPlan` / `ShotPlan` schema.
- **Uncensored Local Studio's studio UI port is dynamic, not 42013.** Only
  the image API is fixed, on 8080, and that is what this app talks to. The web
  UI takes whatever port Pinokio allocates from its 42003+ pool.

### Still open

- **The description is followed more closely on the Z-Image path.** On the
  default path the lorebook's "silver-grey locs, stormy blue eyes" renders as
  silver-highlighted braids and vivid blue eyes. On the Pony path, which is
  what an explicitly configured checkpoint selects, Pony is an anime-flavoured
  model and renders dark hair instead. The set is internally consistent either
  way.
- **Maestro has still never had a live run on this machine.** It is
  installed at `C:\pinokio\api\maestro` with its Director module intact,
  but nothing is listening on 7860 or on any MCP port. The install script
  refuses to run below NVIDIA driver 580, because RTX 40-series uses the
  CUDA 13 environment. Its contract here was read from source, not from a
  live response, so the client is written to fall back rather than assume.

## Not verified here

- **Maestro is installed but not running.** `Blizaine/Maestro` is under
  `C:\pinokio\api\maestro` with its `app/` clone present, and its
  `app/launch.py` documents `SERVER_PORT` defaulting to 7860. Its runtime
  environment (WanGP, torch, and the model stack its install script fetches)
  was not built on this node, so no live Maestro call was made.
- Every media prompt in the preset lorebooks is SFW by construction.
## Pass — 2026-12-01

- `npm run typecheck` — **exit 0** for Electron and Vue.
- `npm test` — **145 passed, 0 failed** (1.1 s), including the new `mcp-agent`, `mcp-http`, `lorebooks`, `agency-pets`, and `agent-world` suites.
- `npm run build:electron` — **exit 0**. `npm run build:renderer` — **exit 0**; Vite's chunk-size advisory remains.
- MCP now has a stdio and a Streamable HTTP transport. Stage's **MCP tools** toggle runs the agent loop; the HTTP client accepts http(s) URLs only and refuses embedded credentials.
- Hyper3D (`https://api.hyper3d.com/api/mcp`) is configured in Codex, not in Trolly. It requires OAuth, and its unauthenticated `initialize` returned **401**, so no live Hyper3D tool call was made from Trolly.
- Not verified this pass: no MCP server was connected inside the running app, so the agent loop has no live end-to-end run; no VRM/GLB assets exist, so built-in lorebook premades are 2D-only; the Electron UI was not visually inspected.

### Audit fixes

- Lore activation now ranks the seed set and caps every return path at 8 entries. A test covers 12 matching entries and the no-prompt case. `node --test tests/lorebooks.test.mjs` — **6 passed, 0 failed**.
- Enabled HTTP MCP servers now reconnect at startup (`cfg.command || cfg.url`), which is what the docs already promised.
- Hub starts on the Studio tab, so no remote page loads on launch. `will-attach-webview` strips any preload, forces context isolation and sandboxing, allows only the lane hosts plus loopback/private OpenBot addresses, and guests cannot open popups.
- `electron/main/env.ts` no longer defaults to a machine-specific key folder; `TROLLY_STUDIO_ENV_DIR` is opt-in. `.env.*` and `.env.txt` are ignored.
- `git diff --check` — exit 0; the trailing blank line in `lorebook-library.ts` was removed.
- Personal machine and network notes were removed from the PR branch and kept only in the local worktree.

### Second audit fixes

- Hub pane URLs and the guest allowlist now live in `src/lib/hub-policy.ts`. `will-attach-webview`, `will-navigate`, and `will-redirect` all use it, so a guest cannot leave the lane hosts, their sign-in hosts, or a loopback/private OpenBot address. `tests/hub-policy.test.mjs` — **4 passed, 0 failed** (lane hosts, sign-in hosts, lookalikes, embedded credentials, non-web schemes, link-local metadata, LAN).
- Removed the dev-only `world.html` and `src/world-preview.ts`; neither was in the packaged build.
- README surface table and architecture tree now list the Hub, Studio, Streamable HTTP MCP, and the shared policy.
- `npm test` — **150 passed, 0 failed**; `npm run typecheck` — exit 0; `npm run build:electron` — exit 0; `npm run build:renderer` — exit 0.
- The local `memory/` notes are ahead of the PR on purpose. They are not published.

## Verified

- `node --test tests/soul-preset.test.mjs` — **4 passed, 0 failed** after the save-boundary and sealed-reload change. Saves cannot leave the data directory. Adult memory reloads only with the Vault key. Loading or saving does not run a model or apply a LoRA.
- `node --test tests/node-roster.test.mjs` — **2 passed, 0 failed**. A local link keeps only the origin. Paths and tokens are dropped. No connection is opened.
- `node --test tests/panda-route.test.mjs` — **6 passed, 0 failed**. Ordinary chat names product. A TypeScript bug names engineering. A down Panda server still names a skill and does not run it.
- `node --test tests/comfy-mcp.test.mjs tests/panda-route.test.mjs` — **10 passed, 0 failed**. A picture job stays in chat on `artokun/gemma4-comfyui-mcp:e2b`. Ordinary chat is not moved onto that model. The Comfy template is `npx --yes comfyui-mcp`. Only a connected matching server is offered as tools.
- `npm run typecheck` — passed for Electron and Vue after dropping `.ts` suffixes on renderer imports in `soul-preset.ts` and `telegram-message.ts`. Those suffixes typecheck under Electron's `rewriteRelativeImportExtensions` but fail `vue-tsc`.
- `npm run build` — passed. Electron, renderer, and yellow/red app and tray icons built. Vite reports a 987.26 kB minified JavaScript chunk, above its 500 kB advisory threshold.
- `node --test tests/data-paths.test.mjs tests/studio.test.mjs` — **5 passed, 0 failed**.
- `git diff --check` — passed.
- `npm run verify:leak` — passed; **0 source-brand tokens** found in the shipped surface.
- A TCP check confirmed `127.0.0.1:2222` is listening; the preview process was not stopped or modified.
- Browser visual verification was not completed: browser approval for the local preview was denied. No browser page was opened.
- `remake report` (from `airi-remake/`) — **exit 2** because the overall gate is incomplete. Capture passed (1 page, 886 files); desktop and phone matches were 100.00%, motion match was 99.69%; the swap checklist passed at **43/43 (100%)**. “Live and private” is NOT YET because deployment was intentionally not requested.
- `remake images` (from `airi-remake/`) — **exit 0**; 0 original images remain to replace.
- The Impeccable detector reports only an advisory on the transparency checkerboard in `src/styles.css`; it is retained because it communicates the transparent viewport.
- `npm ci` completed. Its install summary reported 8 dependency advisories (3 moderate, 5 high); they were not investigated or changed in this task.

## Implemented

- Provider selection at startup for Ollama, OmniRoute, OpenCode-through-OmniRoute, Hermes local proxy, and custom OpenAI-compatible endpoints. Provider/model choices flow through the main-process adapter; endpoint and model choices persist locally.
- Agent profiles load from `agent-profiles.json`, can be selected in Stage, and show visible run state. The Director Run/Stop hold remains the only path into task execution; profiles do not auto-run.
- MCP templates support filesystem, custom agent tools, browser, and Playwright stdio servers. Fresh setup has no commands or auto-connections; filesystem access requires an explicit root.
- Local Ollama model inventory, pull, and confirmed delete actions.
- Local task workspace with status updates and resume-to-Stage behavior; resume does not submit or run the task.
- Runtime data defaults under Electron's `userData` location, with `TROLLY_*` directory overrides; Vault and Studio reject source-tree paths.
- Yellow/red with black/gray app palette and generated icons.
- 21+ verification now uses the full birth date without persisting it. Adult mode, MCP connect/tool calls, and Vault access have main-process gates; clearing verification locks the Vault and disconnects MCP servers.
- Vault media bytes and filenames are AES-256-GCM encrypted, with an explicit legacy migration confirmation and 12-character minimum for new passwords.
- Clean-mode text checks are limited heuristics. Standard media prompts reject adult, under-21, and gore terms; image/video outputs and MCP side effects are not automatically classified.
- MCP output is filtered in both modes; Adult sexual text requires explicit 21+ ages and non-text output is withheld. The tool may already have caused a server-side effect before output filtering.
- Chat image attachments are disabled. Bounded local WebM dictation remains available, and its transcript passes the active text-content policy.
- `.soul` preset load and save both stay inside the runtime data directory. NSFW presets stay blocked until the current 21+ check. Clean saves replace sexual memory with `[redacted]`. Adult saves store memory as AES-256-GCM `sealedMemory` and reload it only with the Vault key. Neither applies LoRA weights nor changes the avatar.
- Telegram intake accepts text and a chat id only. It does not connect to Telegram, store a bot token, or bypass the Director hold.
- The node roster can store one local origin per node. It strips paths and tokens and does not connect or launch Pinokio or t3code.
- Panda names one agency skill before any model call. If Panda Code is down, local skill cards still name that skill. Chat stays with that agent. Image, video, and edit jobs stay in that chat and select only `artokun/gemma4-comfyui-mcp:e2b`. Comfy is the disconnected `npx --yes comfyui-mcp` template. Director Run still holds the call. After Connect, one Ollama tool round may call that server. Panda Code itself was not cloned or started. A live Gemma MCP call was not made. `node --test tests/comfy-mcp.test.mjs` — **4 passed, 0 failed**. The tool menu includes only a connected `npx --yes comfyui-mcp` server.
- `ollama list` showed `artokun/gemma4-comfyui-mcp:e2b` already installed (3.4 GB). `ollama pull artokun/gemma4-comfyui-mcp:e2b` failed with a registry TLS handshake timeout and did not replace the local copy.
- `gh repo edit youandinotai/trolly-agent --visibility public --accept-visibility-change-consequences` — repo is **public**: https://github.com/youandinotai/trolly-agent
- Duplicate non-templates were archived, not copied: `gh repo archive youandinotai/never-ever-touches-trollz1004 --yes` (trolly snapshot), `gh repo archive youandinotai/never-touches-trollz1004 --yes` (grindroid remake copy). `youandinotai/remake-airi` was already archived; its remake lives in this repo as `airi-remake/`.
- `gh repo archive youandinotai/Hermes --yes` and `gh repo archive youandinotai/youandinotai --yes` — Hermes and the date app stay archived, not merged.
- `gh repo list youandinotai --limit 100 --json name,url,visibility,isPrivate,isTemplate,isArchived,description` — active public product is `trolly-agent`. Left as templates: private `grindroid-ai` and archived private `youandinotai`. No Trollz1004 repo was fetched.

## Known limits

- Non-Ollama providers must expose OpenAI-compatible `/models` and `/chat/completions` endpoints; credentials must be configured in that provider service. OpenCode uses OmniRoute by default rather than its native HTTP API.
- Image attachments are disabled until local age/content classification is available; standard media checks are prompt-level only.
- MCP transport is stdio or Streamable HTTP; HTTP has no OAuth flow, so an OAuth-protected server answers 401. New server connections require explicit action; existing config entries marked `enabled` may reconnect at startup.
- One selected agent profile is applied per task; this does not fan out or execute every profile.
- The `trolly:workflow:*` runner has no renderer surface yet; it is reachable only over IPC.
