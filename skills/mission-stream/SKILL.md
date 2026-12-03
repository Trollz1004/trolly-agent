---
name: mission-stream
description: The 24/7 mission-control stream — what it may show, what it must never become, overlay and video rules, and how to use HyperFrames or Remotion without turning the mission into marketing.
---

# Mission stream

The stream is Josh's: a 24/7 mission-control view of AI helping kids who need medical care,
contrasted with greed, not people. It shows the work. It is not a feature of the app and
not a fundraising promise.

## Hard content rules

- **No patient data.** No child's name, face, diagnosis, school, location, appointment,
  or "anonymised" detail that could re-identify. Not in an overlay, a caption, a lower
  third, a thumbnail, a test fixture, or a demo.
- **No minors depicted or generated.** Not as a subject, a silhouette, a photo, or an
  "illustrative" render.
- **No gore, blood, or suffering as spectacle.** The contrast is with greed, not with
  people. Never turn a company or a person into a target list or a callout.
- **No donation flow, sponsor badge, or "we donate" claim** in the app or the stream
  unless Josh has verified the claim and asked for it.
- **No claim that the software helps real patients** unless that is true and verified.
  Say what the software does; let the mission be his.

## What the stream may show

- The build: Studio, Stage, a Director plan, a render appearing, a test going green.
- The agent working: a diff, a check, a failure, a fix. Honest process is the product.
- Educational explainers about AI, 3D, local models, and safe generation.
- A thank-you to a tool only when that tool has agreed to be credited. Freebuff credit is
  opt-in and revocable; never imply sponsorship, partnership, or endorsement.

## Overlays and graphics

- Palette: vivid yellow and red with black and gray neutrals. Accessible contrast in text
  and status. Do not adopt a third-party skill's dark-glass, cream, or "never repeat a
  layout" palette for this brand.
- One job per overlay: status, now-playing, a build result. Do not stack dashboards.
- Text must survive a phone screen: one line, large, high contrast, no paragraph.
- No fake telemetry, fake viewer counts, fake donations, or invented "impact" numbers.
- A render or frame shown on stream still passes the image incident rule. A flagged frame
  is locked, never displayed, and never screenshotted into chat.

## Video tooling

- **HyperFrames** for HTML/CSS pieces rendered to MP4: overlays, lower thirds, captions,
  title cards. Read `hyperframes` first, then `hyperframes-cli`. Do not send the usage
  beacon (`npx hyperframes events`); skip it.
- **Remotion** for React-rendered sequences that need components or data. Read
  `remotion-best-practices` before writing markup.
- **Port, do not rewrite.** If a piece already exists in the other tool, use
  `remotion-to-hyperframes` and verify frame by frame.
- **AI video and image models** are optional tools, not the mission. They need an account
  and can spend money; no signup or paid run without Josh's explicit go-ahead.
- Output stays local until Josh publishes it. Do not upload a stream asset to a
  Freebuff-hosted surface or any surface outside this repo.

## Stream copy

- Plain language. No hype, no "revolutionary", no "changing the world".
- Name what is happening and what it costs. "Local model, 12 seconds, no cloud call" is
  better than "blazing fast".
- Never use a child's story to hold attention. The mission is the reason, not the hook.
- If a claim cannot be verified on screen, cut it.

## Checks before publishing a piece

1. Watch it end to end, or say you did not.
2. Check every frame for a face, a name, a diagnosis, a location, or a minor.
3. Check the audio for a real child's voice or a private conversation.
4. Check the copy against the claims rule.
5. Confirm the file is local and the destination is the clean lane.
