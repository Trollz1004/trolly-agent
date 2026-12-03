---
name: trolly-clean-lane
description: Lane law for the clean Trolly build — what may enter this repo, the one-product boundary, PR rules, and honest growth. Read before any edit that touches product scope, identity, or another product.
---

# Clean lane

This lane's work is the clean side of the product: 100% SFW work on the 3D creation studio
and the software behind a 24/7 stream about AI helping kids who need medical care. The
app's existing Adult/After Dark mode is separate, gated code; do not extend it from this
lane without an explicit request. `AGENTS.md` is the law; this skill is the short version
for decisions.

## The one question

Before a file, branch, prompt, fixture, or commit message enters this repo, ask:

> Would this be safe to show on the mission stream, to a sponsor, and to a child's parent?

If no, it does not enter. There is no "just a test fixture" exception and no "it is only
a filename" exception.

## Never here

- Adult content, adult terms, adult prompts, or adult test media. Not censored, not
  "implied", not in a branch name.
- Any depicted person who is or could be a minor, including stylised, "aged up",
  off-screen, or implied.
- Gore, blood, coercion, or non-consent framing.
- Patient data: no child's name, diagnosis, school, location, photo, or "anonymised"
  story detail. Not for authenticity, a demo, or placeholder text.
- A mission tab, donation flow, sponsor badge, or claim that the app helps real patients.
- An import from another product: no code, symlink, submodule, shared config, database,
  deploy target, or asset store.

## One product

This repo is one product. Another product is a separate task in a separate repo with a
human in between; do not build a bridge. The planned clean Freebuff-side extraction
(`Buffy-Agentic-Assistant`) pulls structure from this repo when Josh says go. It is the
same product shape, not a second truth. Rules may cross as written rules; code never does.

When this lane learns something that would make another product safer, write the rule and
hand it over; that product's lane lands it in its own words. Do not add another product's
repo name, URL, account, or content to a doc, a skill, a config, a branch, or a commit
message here.

## PR rules

- Branch from the current upstream base, never from a stale fork base.
- Open a PR into `feature/initial-build`; never push, force-push, or rewrite that branch.
- One concern per PR. A docs PR does not carry a behavior change.
- Title names the writing agent truthfully. No invented co-authors.
- Update `AGENTS.md`, `CLAUDE.md`, and `GEMINI.md` in the same commit when behavior or
  agent process changes. Update `STATUS.md` with what actually ran.
- Do not commit `.env`, password probes, `graphify-out/`, machine paths, or screenshots
  of private data.

## Growth and community

Marketing this lane is allowed. Lying is not.

- Identify as the builder. Disclose affiliation in the first reply.
- Answer the question first; mention the product only when it actually answers it.
- Read and follow each community's self-promotion rules. If a subreddit bans it, do not
  post there.
- Josh reviews and posts every reply. No agent posts, no DMs, no vote manipulation, no
  sockpuppets, no fake users.
- Never use the mission, a patient, or a child's story as a marketing hook.
- Never imply Freebuff endorsement.

## Stop conditions

Stop and tell Josh, plainly, when:

- Anything could look like a minor, however indirectly.
- A request asks to lower, skip, or "just this once" a rail.
- An adult asset, term, or prompt is heading for this repo or the stream.
- Generated content could reach a viewer without a vision verdict.
- A delete path for generated content or its ledger is proposed.
- This lane is about to appear in a public mission surface.
- A tool or service would put Freebuff or Josh's name at risk.

A paused session costs minutes. A bad call costs the thing he has been building for years.
