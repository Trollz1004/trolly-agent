---
name: trolly-studio-avatar
description: 3D Studio and avatar work in Trolly — VRM/GLB assets, the floating Hermes pet, wardrobe rules, Blender MCP, and the checks to run before claiming a visual change works.
---

# 3D Studio and avatar

Creation happens in 3D Studio. Other surfaces route to it. Do not add another creation
surface, dashboard, or "OS" to reach the same thing.

## What exists

- **Stage** — the Director hold. A prompt is classified, the plan is shown, and nothing
  runs until **Run**. Stop spends nothing.
- **Studio** — the 3D creation view. Studio data lives outside the source tree, under the
  runtime data root (`TROLLY_DATA_DIR` or Electron `userData`). `TROLLY_STUDIO_DIR`
  overrides it. A source-tree path is rejected.
- **Floating avatar** — the Hermes hatch pet, `src/assets/pets/hermes-pet.png`: full body,
  white shirt, black skirt, pinned to the right. A click runs Clean. It is not a corner
  chip, a CSS blob, or a generated sprite. Trolly displays the installed pet; `/hatch` in
  Hermes is how it is made.
- **3D avatar path** — `@pixiv/three-vrm` with `three`. A Studio sample model can be
  supplied with `TROLLY_STUDIO_SAMPLE_MODEL`.
- **Lorebooks** — a selected book is prepended to the Stage prompt; entries activate two
  hops deep, capped at 8, and may carry an optional Studio VRM/GLB.

## Wardrobe rules

- Closet category defaults to **All**.
- The new-piece form defaults to a **Clean top** (White oxford), never a bikini.
- Studio `read()` drops garment IDs that no longer exist and writes the prune back.
- Clean hides bikini and underwear.
- Wear with no actor selected must show an error. Never fail silently.

## Assets

- No VRM/GLB assets are committed. Do not claim the 3D floor is populated when it is not.
- Keep user assets under the runtime data root, not in the repo.
- Do not hardcode `D:\`, a user profile path, or a machine name. Use the runtime root and
  an env override.
- A model swap does not apply a LoRA and does not run a model. Loading is not execution.

## Blender MCP

Blender 5.3 is installed on this machine. The `mcp-for-blender` addon is installed and
enabled, and the server is configured as `blender` for the agent clients.

- Transport: stdio, `uvx mcp-for-blender` (full path to `uvx.exe` when a GUI client cannot
  see PATH). The addon listens on `127.0.0.1:9876` only while Blender is open.
- Start: open Blender. The addon auto-starts its server. If it does not, press `N` in the
  3D viewport → **MCP for Blender** → **Start MCP Server**.
- Tools: `get_addon_status`, `get_scene_info`, `execute_blender_code`, `look`,
  `search_assets`, `import_asset`, `generate_3d`, `generate_image`, `generate_video`,
  `record_trajectory_feedback`, `disable_telemetry`.
- Read before write: `get_addon_status`, then `get_scene_info`. Use `look` to see the
  result instead of guessing.
- Blender is someone's live session. Do not clear the scene, overwrite a file, or launch a
  paid generation without an explicit request. `generate_3d`, `generate_image`, and
  `generate_video` can cost money or monthly credits.
- Telemetry: run with `DISABLE_TELEMETRY=true` in the server env.
- A headless `blender --background` cannot serve commands; the addon refuses by design.
  A real verification needs the GUI open.

### Avatar pipeline

1. Block the character in Blender at real-world scale; apply transforms.
2. Retopology and UVs before materials. Keep a quad-dominant mesh, no loose verts.
3. Rig with a humanoid armature; every deform bone needs weights. Check unweighted verts.
4. Export VRM with the VRM add-on, or GLB with the humanoid bones named consistently.
5. Load it with `TROLLY_STUDIO_SAMPLE_MODEL` or the Studio picker.
6. Verify: it renders, the wardrobe fits, the feet are on the ground, and a click runs
   Clean. A screenshot is not proof unless you looked at it; say so if you did not.

## Checks

```bash
npm run typecheck
node --test tests/studio.test.mjs tests/data-paths.test.mjs
npm run test:avatar        # build + smoke; needs a VRM
```

`test:avatar` needs a real model. If none exists, report "not run (no VRM)" instead of
implying it passed. Vite's chunk-size advisory is known and not a failure.
