# Status

Results observed on 2026-12-26 on Linux with Node 22. Nothing was deployed.

## Verified

- `npm test`: 114 of 114 passed.
- `npm run typecheck`: passed for Electron and Vue.
- `npm run build:electron` and `npm run build:renderer`: passed.
- `npm run verify:leak`: passed.
- The real Electron app was opened with local stand-ins for ComfyUI and Ollama. A passing image was saved and shown. A refused image was quarantined and not shown. A model with no recognised clothing stayed covered. No page errors were logged.

## Not verified

- No render was made against a real ComfyUI, and the image check was not run against a real vision model. Both were tested against local stand-ins.
- Text-only safety alerts were not sent through a real Hermes.
- The packaged app was not run on Windows.

## Known limits

- Video has no safety check yet. The file is saved locally and its preview stays hidden.
- ComfyUI keeps its own copy of every render in its own output folder.
- Chat image attachments are disabled until they can be checked locally.
- An avatar is shown only when its clothing materials carry VRoid Studio names. Any other model stays covered.
- Text checks are word lists. They miss some wording and can block some ordinary wording.
- Non-Ollama providers must expose OpenAI-compatible `/models` and `/chat/completions` endpoints. Credentials stay in that provider service.
- MCP transport is stdio only, and every connection is made by hand on each launch.
- One selected agent profile is applied per task.
