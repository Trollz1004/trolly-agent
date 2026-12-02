"""Click "Generate starters" in the live app and verify the assets appear.

Runs the real IPC path: the renderer asks the main process, which calls the
media backend and writes the files. Then the view must show the stills.
"""
import json
import os
import sys
import time

from cdp import cdp, evaluate, find_page

page = find_page()
ws = page["webSocketDebuggerUrl"]

# Make sure we are on the Worlds view.
evaluate(
    ws,
    """(() => {
      const items = [...document.querySelectorAll('.rail-item')];
      const target = items.find((item) => item.textContent.trim() === 'Worlds');
      if (target) target.click();
      return true;
    })()""",
)
time.sleep(1.5)

before = evaluate(
    ws,
    """(() => ({
      starters: document.querySelectorAll('.starter').length,
      status: document.querySelector('.worlds-status')?.textContent.trim(),
      error: document.querySelector('.worlds-error')?.textContent.trim(),
    }))()""",
)
print("before:", json.dumps(before))

clicked = evaluate(
    ws,
    """(() => {
      const button = [...document.querySelectorAll('button')]
        .find((b) => b.textContent.trim().startsWith('Generate starters'));
      if (!button) return { ok: false };
      button.click();
      return { ok: true, label: button.textContent.trim() };
    })()""",
)
print("click:", json.dumps(clicked))

# The render takes time on a local GPU. Poll for the result.
deadline = time.time() + 900
result = None
while time.time() < deadline:
    time.sleep(10)
    result = evaluate(
        ws,
        """(() => ({
          starters: document.querySelectorAll('.starter').length,
          status: document.querySelector('.worlds-status')?.textContent.trim(),
          error: document.querySelector('.worlds-error')?.textContent.trim(),
          images: [...document.querySelectorAll('.starter img')].map((i) => i.src),
          videos: [...document.querySelectorAll('.starter video')].map((v) => v.src),
        }))()""",
    )
    print("poll:", json.dumps(result)[:300])
    if result.get("starters", 0) >= 3 or result.get("error"):
        break

print("final:", json.dumps(result, indent=1))

shot = cdp(ws, "Page.captureScreenshot", {"format": "png"})
import base64

out = os.environ.get("TROLLY_SHOT", "worlds-starters.png")
with open(out, "wb") as handle:
    handle.write(base64.b64decode(shot["result"]["data"]))
print("screenshot:", out, os.path.getsize(out), "bytes")
