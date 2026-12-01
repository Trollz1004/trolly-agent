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
  P --> S[21+ Adult gate and Clean text checks]
  M --> S
  subgraph Local["Local application data"]
    AG[Agent profile registry — loaded, not executed]
    W[Workspace tasks — resume fills Stage]
    MC[MCP registry — configured stdio or HTTP connections]
  end
  AG --> D
  W --> U
  MC --> T[21+ gate, explicit MCP calls, mode-aware text-output checks]
  S --> V[Vault: encrypted bytes and names, locked by default]
```

The provider dropdown is available at startup. Ollama uses its local API; OmniRoute,
OpenCode-through-OmniRoute, Hermes, and custom providers use an OpenAI-compatible
`/models` and `/chat/completions` endpoint. Provider credentials remain in that
service. Image attachments are currently supported only by Ollama.

Agent profiles are loaded from `agent-profiles.json` and can be selected in Stage.
No profile runs at startup. Task titles, notes, and statuses are stored locally in
`tasks.json`; resuming a task only populates the Stage composer.

Hub opens the embedded GitHub, Claude, Freebuff, and OpenBot pages in webviews.
It starts on the Studio tab, so no remote page loads at launch. Pane URLs and
the allowlist live together in `src/lib/hub-policy.ts`. A guest attaches only
when selected; `will-attach-webview` removes any preload, forces context
isolation and the sandbox, and the same check blocks a navigation or redirect to
any host outside the lane hosts, their sign-in hosts, or a loopback/private
OpenBot address. Popups are denied.

Fresh MCP configuration is empty. The UI offers filesystem, custom agent, browser,
Playwright, and ComfyUI MCP (`npx --yes comfyui-mcp`) stdio templates. Image, video,
and edit jobs stay in Stage chat and select only `artokun/gemma4-comfyui-mcp:e2b`.
The Comfy template does not connect by itself. After Connect and Director Run, chat on that model may make one Ollama tool round against the connected server. Tool text is filtered after the call. Non-text results are withheld. New servers are not auto-connected; previously
enabled config entries may reconnect at startup only after 21+ verification.
Connecting and calling tools require the same verification and explicit user
action. The filesystem template passes an explicit folder to its server; Trolly
does not sandbox arbitrary stdio commands. MCP also supports Streamable HTTP:
one http(s) URL, JSON or SSE replies, and `Mcp-Session-Id` reuse. The form saves
no credentials and the client has no OAuth flow, so an OAuth-protected server
answers 401.

Stage's **MCP tools** toggle (persisted per device) routes a chat task through
`runMcpAgent` in the main process. The model is asked for one JSON
`{"tool","arguments"}` call per turn; an unknown name comes back with the valid
list, results are clamped to 4,000 characters, and the loop stops after 6 steps
by default (12 at most). Every result passes the active text policy after the
call, so a server side effect cannot be undone by filtering. Stage renders each
step in the transcript.

Mind → Lorebooks stores read-only built-ins plus user copies, each with a 2D
portrait and an optional Studio VRM/GLB. A selected book is prepended to the
Stage system prompt; entries match by exact keys or meaning-bearing words, and
an active entry pulls in the entries it names, two hops deep, capped at 8.

`trolly:workflow:*` IPC exposes the orchestration runner (`Orchestrator` plus
`WorkflowGraph`): worker lanes, judge scores, gates, and session traces under
the data directory. No renderer surface calls it yet.

Mind checks a full, self-reported date of birth against 21+ in memory and stores
only the verification state and policy threshold; this is not identity
verification, and legacy year-only checks are invalidated.
Clearing verification locks the Vault, disconnects MCP servers, and switches the
session to Clean. Clean applies limited lexical checks to chat and text/tool
output. Standard image/video prompts reject adult, under-21, and gore terms, but
These text checks do not certify generated media or an MCP server's side effects.
Chat image attachments are blocked until a suitable local age/content classifier
exists. Local dictation accepts only a bounded WebM transcription request; the
result still passes the active text-content policy.
MCP text output is screened in both modes: Adult sexual text needs explicit 21+
ages, restricted harm/gore terms are blocked, and non-text output is withheld.
This happens after a tool call, so it cannot undo server side effects.

The Vault encrypts file bytes and the filename index with AES-256-GCM. A random
Vault key is wrapped by a scrypt-derived password key; new passwords require at
least 12 characters. Legacy plaintext media is migrated only after explicit
confirmation. Locking clears the in-memory key. After Dark requires explicit
numeric 21+ ages and validates the prompt before reference upload; its local
vision check fails closed. Output defaults under app data or honors the explicit
`TROLLY_AFTER_DARK_DIR` override; source-tree output is rejected.

App data defaults to `path.join(app.getPath('userData'), 'data')`. The
`TROLLY_DATA_DIR` override relocates that root; Vault and Studio can be
overridden separately with `TROLLY_VAULT_DIR` and `TROLLY_STUDIO_DIR`, and
their stores reject paths inside the application source tree. Generated
Artistry media and After Dark output use the same data root by default. A local Studio sample model can be
provided through `TROLLY_STUDIO_SAMPLE_MODEL`.

