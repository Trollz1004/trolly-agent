---
name: trolly-mcp-rails
description: Adding, connecting, and calling MCP servers in Trolly — stdio only, the 21+ gate, the Director hold, the tool loop, secrets, and the verified Blender MCP setup.
---

# MCP rails

MCP is how Trolly borrows tools. It is also the easiest way to give a model a loaded gun,
so the rails are not optional.

## Product rules

- Fresh installs start with **no** server commands and no auto-connections.
- New templates are stdio-only and stay disconnected. Previously `enabled` entries may
  reconnect at startup only after the current 21+ check.
- Connecting and calling a tool require the 21+ check and an explicit user action.
- The Director hold still applies: a plan is shown, **Run** approves it, **Stop** spends
  nothing. Do not add a path that calls a tool on send.
- Transport is **stdio only**. `src/lib/mcp-client.ts` is JSON-RPC 2.0 over
  newline-delimited JSON on a child process. There is no HTTP, SSE, or session-id
  transport in this repo, and no URL-only entry. Do not promise one; adding it is a
  product change with its own tests.
- The filesystem template passes a chosen root to the server. It does not sandbox the
  process or its OS account. Say that plainly.
- MCP output is screened by the active text policy **after** the call. A server side effect
  cannot be undone by filtering. Non-text output is withheld.
- The Stage **MCP tools** toggle runs the main-process loop: one JSON
  `{"tool","arguments"}` call per reply, unknown names corrected, 6 steps by default
  (12 at most), results clamped to 4,000 characters, every result screened after the call.

## Adding a server

1. Name the job the server does and the smallest scope that does it.
2. Prefer a maintained server with a pinned package or version. No floating `latest` in a
   path that ships.
3. Add it as a **disconnected** template first. No auto-connect, no machine-specific
   executable path in the committed config.
4. Test: connect, list tools, call one read-only tool, then disconnect. Record what
   actually happened in `STATUS.md`.
5. If it writes outside its sandbox, say so in the UI copy and the README.

## Verified local setup: Blender

Blender 5.3 is installed. The `mcp-for-blender` addon is installed and enabled.

```json
{
  "mcpServers": {
    "blender": {
      "command": "C:\\Users\\<you>\\AppData\\Local\\Microsoft\\WinGet\\Packages\\astral-sh.uv_Microsoft.Winget.Source_8wekyb3d8bbwe\\uvx.exe",
      "args": ["mcp-for-blender"],
      "env": { "DISABLE_TELEMETRY": "true" }
    }
  }
}
```

- `uvx` must be a full path for GUI clients that do not inherit PATH.
- The addon serves `127.0.0.1:9876` only while Blender is open. A headless
  `blender --background` refuses to serve commands.
- Read `get_addon_status` and `get_scene_info` before any write. `execute_blender_code`
  runs arbitrary Python in a live session; treat it like a shell.
- `generate_3d`, `generate_image`, and `generate_video` can cost money or credits. Ask
  first, every time.
- Verified on this machine: initialize returned `MCP for Blender 1.30.0`, the server
  reported 12 tools, and `get_scene_info` returned the live scene. That is the evidence
  to cite; do not claim more.

## HTTP servers are not implemented

- There is no URL-only MCP entry, no SSE reply path, and no bearer-token field. Do not add
  one by hand or describe one as supported.
- A server that only speaks Streamable HTTP cannot be connected yet. Say that plainly
  instead of pasting its URL into the stdio config.
- Do not add the `nvidia-app` server (`127.0.0.1:13508/mcp`) to this repo. It is a
  machine-level tool for Josh's clients, not a Trolly feature.

## Stop conditions

- A server needs a credential in the config to work.
- A tool can delete, publish, pay, or message someone.
- A tool result is an image, video, or file that no judge has seen.
- A server would run outside the machine or phone home with user content.
- A path would auto-connect at startup without the 21+ check.

Stop, say which condition fired, and ask.
