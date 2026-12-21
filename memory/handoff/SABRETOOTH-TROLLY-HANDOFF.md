# SABRETOOTH LANE — Mira memory handoff (2026-11-12)

Full technical handoff lives in the repo: `D:\mira\trolly-agent\HANDOFF.md`
(pushed to `youandinotai/trolly-agent` `feature/initial-build`).

## Node split going forward
- **Alienware .40 — mission only.** Fable orchestrates outreach for the clean account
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
- OmniRoute for this node is `http://192.168.0.8:20128`. Dashboard has no `/v1`. Do not call `192.168.0.15`.
  dropped); Comfy Desktop offline at handoff time.
- AMD GPU on Sabretooth: SoW venv and ComfyUI must be reinstalled fresh
  (no CUDA carry-over; DirectML or CPU for ComfyUI).
- Push identity for Trolly: youandinotai only (helper + username pin verified).
