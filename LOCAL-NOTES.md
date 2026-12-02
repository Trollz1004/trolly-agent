# Local environment notes

Facts about this machine that are easy to forget and expensive to rediscover.
Paths, ports, and which backend actually serves what.

---

## This node: STUDIO-4070TI (2026-11-30)

Fresh machine. i9-11900K, 64 GB RAM, RTX 4070 Ti 12 GB, Windows 11.
**C: only — there is no D: drive.** The previous node's `D:\Trolly` layout
(Comfy Desktop, Pinokio, Maestro, Uncensored Local Studio, SoW) does not
exist here. Everything below was installed fresh on this box.

| Thing | Where | Notes |
|---|---|---|
| ComfyUI | `C:\ComfyUI` | v0.46.0. `C:\ComfyUI\.venv` is Python 3.12 with **torch 2.11.0+cu128**. |
| ComfyUI models | `C:\ComfyUI\models` | `diffusion_models/z_image_turbo_int8_convrot.safetensors` (5.91 GB), `text_encoders/qwen_3_4b_fp8_mixed.safetensors` (5.25 GB), `vae/ae.safetensors` (0.32 GB). |
| Electron binary | `C:\STUDIO-4070TI\trolly-agent\node_modules\electron\dist` | npm's install-script gate skipped the download. The zip was fetched with `@electron/get` and extracted with `Expand-Archive`. `path.txt` must contain `electron.exe`. |
| Graphify | `C:\Users\joshi\.local\bin\graphify-mcp.exe` | 0.9.124. 13 MCP tools. Registered in Hermes: `hermes mcp list`. |
| Ollama models | `C:\Users\joshi\.ollama` | `rickypantis83/reef` (1.88 GB), `jimscard/new-adult-writer` (8.95 GB), plus the pre-existing four. |

### Two traps that cost time

1. **torch and torchvision must be the same build.** The requirements install
   pulled a CPU `torchvision` next to a CUDA `torch`, and ComfyUI died at
   import with `RuntimeError: operator torchvision::nms does not exist`.
   Fix: install both from `https://download.pytorch.org/whl/cu128`.
2. **`uv pip install --index-url` will not downgrade a satisfied dependency.**
   It reported "Checked 14 packages" and left the CPU build in place. Use
   `--reinstall-package torch` (and the same for `torchvision`).

### Model choice for 12 GB

`z_image_turbo_bf16` is 12.3 GB and does not fit alongside its text encoder.
Use the int8 convrot diffusion model. **NVFP4 is Blackwell-only (sm100) and
does not belong on Ada** — it downloaded fine and would have failed at run
time. The ComfyUI recipe for this card is int8 diffusion + fp8 text encoder.

### Pinokio is installed here now

Pinokio 8.4.1 is installed headlessly at `C:\PinokioHeadless\Pinokio.exe`
(download: `https://github.com/pinokiocomputer/pinokio/releases/download/v8.4.1/Pinokio.exe`,
156,466,920 bytes). `PINOKIO_HOME` is `C:\pinokio`. There is **no JSON
manifest API**; `api.pinokio.computer` does not resolve. Apps live in
`C:\pinokio\api\<name>`, not `apps\`.

| Package | Source | Notes |
|---|---|---|
| Maestro | `https://github.com/Blizaine/Maestro` | `app/launch.py` is a FastAPI wrapper around WanGP. **`SERVER_PORT` defaults to 7860**, but under Pinokio the port comes from its 42003+ pool. The agent-facing HTTP surface is `/api/v1/agent-access` (creative-context, prepare-authored, submit-authored, jobs/{id}) plus `/api/v1/director/pipeline/start` and `/api/v1/worlds`. **The MCP server is NOT on 7860**: it is a separate HTTPS controller process with its own dynamic 53xxx port and OAuth, and there is also a local STDIO mode. |
| Uncensored Local Studio | `https://github.com/techjarves/Uncensored-Local-Studio` (301 to `Portable-Local-Studio`) | The Pinokio manifest is `cocktailpeanut/uncensored-local-studio.pinokio`. stable-diffusion.cpp based. `install.js` clones into `app/`, so on disk the setup script is at `C:\pinokio\api\uncensored-local-studio\app\scripts\setup\setup.ps1` (the extra `app\` level matters). It installs portable Node into `app/tools/node-win/` and the sd backends into `app/backend/win/{cpu,cuda,vulkan}/`. `start.js` runs `scripts/server/serve.cjs` with `FRONTEND_PORT`. **Only the image API is fixed, on 8080**; the studio UI takes a dynamic port from Pinokio's 42003+ pool. |

Install protocol: `POST /launcher/download/prepare` with
`{intent, ref, name}`, run the returned clone command, then
`POST /launcher/download/finalize` with `{intent, name}`. `intent` must be
`create_app`; `install` is rejected and `ask` is for task packages.

### Services that are NOT here

| Service | Old port | Status on this node |
|---|---|---|
| Maestro | 7860 | Installed under Pinokio at `C:\pinokio\api\maestro`, **runtime not started** - nothing listens on 7860 or on any MCP port. Its install script refuses to run below NVIDIA driver 580, because RTX 40-series uses the CUDA 13 environment. |
| Uncensored Local Studio | 8080 | **Running.** Image API on 8080 with Pony loaded. The studio UI is not on 42013; that was whatever the old node's port pool handed out. |
| Pinokio API | 42000 | Running. |
| Hermes proxy | 8645 | Not running. Hermes itself runs from the desktop app. |

The app has clients and MCP templates for Maestro and the Studio. The Studio
is live and was called: `POST http://127.0.0.1:8080/v1/images/generations`
returned HTTP 200 in 29.2 s with a base64 PNG. Maestro was never called, because
its runtime was never started.

### Cloud gateway

`http://192.168.0.15:20128/v1` on the LAN. It serves `/v1/images/generations`
(`antigravity/gemini-3.1-flash-image` works) and `/v1/videos/generations`
(`gc/grok-imagine-video` works, ~30 s). The key lives in the OneDrive
`.env.txt`, not in this repo.

## Ports

**Never use a common port.** This machine hosts the game stack; the reserved
list comes from the DREAM-Engine README and `api.workflow.json`.

| Reserved | What |
|---|---|
| 3130 | Mission Control (T5500) |
| 8082 | Free Claude Code admin |
| 8188 | ComfyUI |
| 8390 | OPSis Cut & Reach Studio |
| 8391 | YouTube Shorts worker (Sabretooth) |
| 8392 | Hermes Leadgen |
| 9119 | Hermes (Sabretooth) |
| 9127 | Live NPC Lab |
| 9133 | DreamOps Bridge |
| 9150 | — |
| 9180 | DREAM Engine / 3D Studio viewport |
| 11434 | Ollama |
| 20128 | OmniRoute (T5500) |
| 27123 | — |
| 42000 | Pinokio API |
| 42013 | Reserved - Uncensored Local Studio's studio UI lands in Pinokio's 42003+ pool, which is where 42013 came from |
| 49374 | Shared ai-memory (T5500) |

**The 48xxx band belongs to Trolly Agent.**

| Port | What |
|---|---|
| 48701 | Trolly vite dev server |
| 48702 | Electron remote-debugging (CDP) |
| 48703 | Remake local serve |
| 48777 | Chrome remote-debugging (throwaway profile) |

---

## Services

| Service | Where | Notes |
|---|---|---|
| ComfyUI | `http://127.0.0.1:8188` | Comfy Desktop. Started with `--enable-cors-header "*"` so browser apps can call it. |
| ComfyUI FL-MCP | stdio | 136 tools. Spawned per-client; no fixed port needed. |
| Ollama | `http://127.0.0.1:11434` | Model store on `D:\ollama\models`. |
| Maestro | `http://127.0.0.1:7860` (override with `TROLLY_MAESTRO_URL`) | 30 MCP tools plus 3 prompts, on a separate dynamic HTTPS port. The Director pipeline is real: `app/services/director/` holds the orchestrator, planners, renderers and validators over a `ProductionPlan` / `ShotPlan` schema. |
| Uncensored Local Studio | `http://127.0.0.1:8080` | Image API on `:8080` (this is what the app calls), text API on `:10086`. |
| Pinokio API | `http://127.0.0.1:42000` | See the install recipe below. |

---

## Uncensored Local Studio

- Installed at `C:\pinokio\api\uncensored-local-studio` (Pinokio package
  `cocktailpeanut/uncensored-local-studio.pinokio`).
- Models live in `D:\pinokio\api\uncensored-local-studio\app\app\models`.
  Drop a `.safetensors` or `.gguf` in and it appears on the next `/api/models`.
- Image backend is **stable-diffusion.cpp** (`sd-cuda.exe`). Supported
  architectures: `sd1 sd2 sdxl sd3 flux aura hyvid ltxv wan lumina2 hidream
  cosmos chroma qwen_image`.
- **It has no MiniMax support.** The MiniMax-H3 GGUFs declare an unknown
  architecture, so the Studio will not classify them as image models.
- Useful endpoints:
  - `GET /api/health` — runtime health and resolved paths
  - `GET /api/models` — what it has detected
  - `POST /api/restart-backend` — load a model: `{model, steps, cfgScale,
    sampler, width, height, use_gpu, backend_type}`
  - `POST /v1/images/generations` — OpenAI-shaped generation
  - `GET /api/outputs` — generated files

### Installing a Pinokio package from a git URL

`intent` is the part that bites — `install` is rejected.

```bash
# 1. prepare
POST /launcher/download/prepare  {"intent":"create_app","ref":"<git url>","name":"<folder>"}
#    -> returns {clone:{message,path,env}, finalize:{intent,name}}

# 2. run the clone command it returned

# 3. finalize
POST /launcher/download/finalize  {"intent":"create_app","name":"<folder>"}
#    -> {"ok":true,"url":"/initialize/<folder>"}
```

`intent: "ask"` is for *task packages* (tool plugins), not apps.
`POST /task/install` with `{"id":"t1"}` renders the install page; the page's
own form drives the actual run.

---

## Models

| Model | Where | Notes |
|---|---|---|
| `ponyDiffusionV6XL_v6StartWithThisOne.safetensors` | `D:\Comfy-Desktop\ComfyUI-Shared\models\checkpoints` (hardlinked into the Studio's models dir) | SDXL. Pony V6, 6616 MB. euler / normal / cfg 7 / 30 steps. |
| `z_image_turbo_bf16.safetensors` | `…\models\diffusion_models` | Standalone diffusion model, not a checkpoint. res_multistep / simple / cfg 1 / 8 steps. |
| `ltx-2.3-22b-distilled-fp8.safetensors` | `…\models\checkpoints` | LTX 2.3 video. Text encoder loads via `LTXAVTextEncoderLoader` against the checkpoint, not `CLIPLoader`. |
| `qwen_3_4b.safetensors` | `…\models\text_encoders` | Z-Image's encoder, `type: lumina2`. |
| `gemma_3_12B_it_fp4_mixed.safetensors` | `…\models\text_encoders` | LTX 2.3's encoder. |
| `ae.safetensors` | `…\models\vae` | Shared VAE. |

ComfyUI watches the model folders live — a new checkpoint shows up without a
restart.

### Civitai

Downloads work anonymously through `https://civitai.com/api/download/models/<versionId>?fileId=<fileId>`,
but **some** files redirect to `auth.civitai.com` and return a login page
instead of the model. `Illustrious-XL v2.0` is one of those; `Pony Diffusion V6
XL` is not. Check the final URL before pulling 6 GB.

`scripts/fetch-model.py` downloads with resume, follows the CDN redirect, and
refuses to accept a short payload as success.

---

## Ollama models

| Model | Notes |
|---|---|
| `huaquoctoan123/minimax-m3.1-uncensored:latest` | Thin wrapper around Ollama's **cloud** `minimax-m3.1-flash`. Uses no VRAM. |
| `qwen2.5vl:7b` | Local vision. |
| `eve-cpu:latest`, `kimi-k3:cloud`, and others | Local + cloud mix. |

There is **no small local MiniMax chat model**. Every MiniMax text model
(M1, M2, M3.1) is a large MoE — the smallest GGUF of M3.1 Flash is ~44 GB.
The cloud `minimax-m3.1-flash` is the fast option and leaves the 8 GB card
free for renders.

---

## Hardware

- GPU: NVIDIA RTX 3070, 8 GB VRAM.
- RAM: 39.7 GB.
- Model weights to fit 8 GB: `MiniMax-H3-Image-Pruned-Q2_K.gguf` (6.40 GB),
  `minimax_h3_ref2va_pruned-Q2_K_M.gguf` (6.26 GB).
- A 12 GB diffusion model (Z-Image Turbo bf16) runs, but offloads and takes
  ~6 minutes per 1024×1024 image. fp8/quantised weights are much faster.
