# Trolly Agent architecture

```mermaid
graph TD
  subgraph Stage["Stage — explicit Director hold"]
    U[User prompt] --> R[Classify and planRouteSteps]
    R --> D[Director preview: profile, task, backend, model, steps]
    D -->|Stop| X[No model or tool call]
    D -->|Run| C{Task type}
  end
  C -->|chat| P[Selected provider adapter]
  P --> O[Ollama local]
  P --> G[Configured OpenAI-compatible endpoint]
  C -->|image video edit| M["Chat on artokun/gemma4-comfyui-mcp:e2b"]
  M --> MC
  P --> S[Text content checks]
  M --> S
  subgraph Local["Local application data"]
    AG[Agent profile registry — loaded, not executed]
    W[Workspace tasks — resume fills Stage]
    MC[MCP registry — configured stdio connections]
  end
  AG --> D
  W --> U
  MC --> T[Explicit MCP calls, text-output checks]
  A[Artistry] --> CF[ComfyUI render]
  CF -->|image| J[Local vision check, fails closed]
  CF -->|video| H[Saved locally, preview hidden]
  J -->|pass| SV[Saved and shown]
  J -->|flag| QT[Locked, logged, text-only alert]
```

The provider dropdown is available at startup. Ollama uses its local API; OmniRoute,
OpenCode-through-OmniRoute, Hermes, and custom providers use an OpenAI-compatible
`/models` and `/chat/completions` endpoint. Provider credentials remain in that
service. Image attachments are currently supported only by Ollama.

Agent profiles are loaded from `agent-profiles.json` and can be selected in Stage.
No profile runs at startup. Task titles, notes, and statuses are stored locally in
`tasks.json`; resuming a task only populates the Stage composer.

Fresh MCP configuration is empty. The UI offers filesystem, custom agent, browser,
Playwright, and ComfyUI MCP (`npx --yes comfyui-mcp`) stdio templates. Image, video,
and edit jobs stay in Stage chat and select only `artokun/gemma4-comfyui-mcp:e2b`.
The Comfy template does not connect by itself. After Connect and Director Run, chat on that model may make one Ollama tool round against the connected server. Tool text is filtered after the call. Non-text results are withheld. No server
connects by itself, including at startup. Connecting and calling tools require
an explicit user action. The filesystem template passes an explicit folder to its server; Trolly
does not sandbox arbitrary stdio commands. HTTP MCP transports are not implemented.

Text checks are lexical. They run in Electron main on chat, router prompts, media
prompts, and tool output, and there is no setting that relaxes them. MCP text is
filtered after a tool call, so filtering cannot undo server side effects. Non-text
tool output is withheld. Chat image attachments are blocked until they can be checked
locally. Local dictation accepts only a bounded WebM transcription request; the result
passes the same text check.

`electron/main/comfy.ts` hands each rendered image to `electron/main/render-safety.ts`
before a byte is written or returned. The check asks a local vision model and fails
closed. A flagged image is locked, logged, and alerted on with text only. Video has no
check yet: it is saved, marked `reviewed: false`, and its preview stays hidden. ComfyUI
keeps its own copy of every render in its own output folder.

App data defaults to `path.join(app.getPath('userData'), 'data')`. The
`TROLLY_DATA_DIR` override relocates that root, and `TROLLY_STUDIO_DIR` moves the
Studio store, which rejects paths inside the application source tree. A local Studio
sample model can be provided through `TROLLY_STUDIO_SAMPLE_MODEL`.
