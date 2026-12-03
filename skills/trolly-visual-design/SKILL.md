---
name: trolly-visual-design
description: Trolly's visual system for app surfaces, Stage/Studio, and stream graphics — vivid yellow and red on black/gray, accessible contrast, and explicit overrides for third-party design skills.
---

# Trolly visual design

Trolly has a look. A third-party design skill does not get to replace it.

## The system

- **Primary:** vivid yellow. It is the signal, the action, the live state.
- **Secondary:** red. It is the alert, the stop, the incident. Never decoration.
- **Neutrals:** black and gray. They carry the room so the two colors can mean something.
- **Status:** always visible in text, not color alone. A colorblind viewer must still read
  the state.
- **Contrast:** meet WCAG AA for body text and controls. Yellow on white is not text;
  yellow on black is.

## Where it applies

- App shell, tray icon, Stage, Studio, Tools, Mind, Workspace, and every modal.
- Stream overlays and title cards.
- Icons and empty states.
- Error, warning, success, and locked states.

## Rules

- One accent per screen. If everything is yellow, nothing is.
- Red is reserved for a real stop, refusal, or incident. Do not use it for "delete" alone.
- No gradient soup, glassmorphism, neon purple, or cream editorial palettes. Those belong
  to a different brand.
- No generic AI landing-page composition inside the app. This is a tool, not a pitch.
- Motion is short and functional: 120–220 ms, one property, no bounce for its own sake.
  Respect `prefers-reduced-motion`.
- Type: one family, a clear scale, no display font that hurts a 12 px label.
- Every interactive element has a visible focus state and a touch target of at least
  44×44 px where the surface is touch-capable.
- A loading state says what is loading. A disabled state says why.
- Do not add a new dashboard, card grid, or "OS" surface to show off the palette.

## Third-party skills

`high-end-visual-design` is a reference for spacing, hierarchy, and motion discipline. Its
palette archetypes (OLED glass, cream editorial, soft structuralism), its banned-font list,
and its "never repeat a layout" mandate do **not** apply here. When it conflicts with this
skill, this skill wins.

`image-to-code` may be used to translate a reference into a surface, but the reference is
Trolly's own system, not a generic SaaS hero.

## Stream graphics

- Safe margins for a 16:9 stream and a vertical crop.
- One line of large text beats three lines of small text.
- No patient data, no child's face, no real name, no location.
- No fake numbers, fake chat, fake donations, or fake viewer counts.
- A lower third names the segment, not the sponsor, unless the sponsor agreed in writing.

## Check

- Look at the surface at 1440×900 and at 390 px wide, or say you did not.
- Check text contrast and focus states.
- Check that yellow and red still read as signal and alert, not decoration.
- Check that no new surface was added to show the design.
