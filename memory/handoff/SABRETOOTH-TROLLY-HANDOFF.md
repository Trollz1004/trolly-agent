# SABRETOOTH LANE — Mira memory handoff (2026-11-12)

> **Retired 2026-12-01.** Sabretooth's SSD failed. This document is history only.
> The live node is now the i9 / 64 GB / RTX 4070 Ti (CUDA) desktop, alongside
> Alienware (.40) and T5500 (.15). Do not target 192.168.0.8.

Full technical handoff lives in the repo: `D:\mira\trolly-agent\HANDOFF.md`
(pushed to `youandinotai/trolly-agent` `feature/initial-build`).

## Node split going forward
- **Alienware .40 — mission only.** Fable orchestrates outreach for Trollz1004
  platforms. No NSFW, no test bots. Mission > NSFW.
- **Sabretooth .15 — adult/test lane.** Trolly Agent, `D:\Grindroid`, SoW, test
  bots move to Sabretooth D: (i7-4960X · 64 GB · RX 6800 16 GB AMD · 1 TB SSD).
- **Same Nous Research Hermes account on both.** User is open/public with Nous
  about harness usage; Trolly's adult lane exists to PREVENT accidental NSFW
  exposure. Keep it exemplary: age gate, consent-only, no minors/gore,
  fail-closed Clean.

## Critical current facts
- Trolly safety system verified: 66/66 tests, typecheck, leak scan, 9/9 live
  safe-mode checks, real After Dark suppression race, valid Kokoro WAV.
- Independent re-review of the fix batch is the remaining process gate.
- ~~OmniRoute for this node is `http://192.168.0.8:20128`.~~ Retired with Sabretooth. The live node uses the T5500 gateway at `http://192.168.0.15:20128/v1`; a local OmniRoute, if started, is `http://127.0.0.1:20128/v1`.
  dropped); Comfy Desktop offline at handoff time.
- AMD GPU on Sabretooth: SoW venv and ComfyUI must be reinstalled fresh
  (no CUDA carry-over; DirectML or CPU for ComfyUI).
- Push identity for Trolly: youandinotai only (helper + username pin verified).
