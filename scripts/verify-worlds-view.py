"""Drive the Trolly Agent Worlds view and capture what is on screen.

Runs against the live Electron instance on the CDP port. Verifies that the
new Worlds tab renders, lists the ten preset worlds, and shows the stage
scenery. Writes a screenshot next to the output.
"""
import json
import sys

from cdp import cdp, evaluate, find_page

page = find_page()
ws = page["webSocketDebuggerUrl"]
print("target:", page.get("url"))

# Click the Worlds nav item.
clicked = evaluate(
    ws,
    """(() => {
      const items = [...document.querySelectorAll('.rail-item')];
      const target = items.find((item) => item.textContent.trim() === 'Worlds');
      if (!target) return { ok: false, items: items.map((i) => i.textContent.trim()) };
      target.click();
      return { ok: true };
    })()""",
)
print("nav click:", json.dumps(clicked))

# Give Vue a beat to mount the view.
import time

time.sleep(2.5)

state = evaluate(
    ws,
    """(() => {
      const view = document.querySelector('.worlds-view');
      const worldItems = [...document.querySelectorAll('.worlds-item')];
      const title = document.querySelector('.worlds-stage-head h2');
      const canvas = document.querySelector('.worlds-canvas');
      const backends = [...document.querySelectorAll('.backend-picker option')].map((o) => ({
        value: o.value,
        label: o.textContent.trim(),
      }));
      const detail = document.querySelector('.backend-detail');
      const lorebooks = [...document.querySelectorAll('.lorebook')].map((b) => ({
        subject: b.querySelector('.lorebook-subject')?.textContent.trim(),
        tags: [...b.querySelectorAll('.lorebook-tag')].map((t) => t.textContent.trim()),
      }));
      return {
        viewPresent: !!view,
        worldCount: worldItems.length,
        worldTitles: worldItems.slice(0, 3).map((i) => i.querySelector('.worlds-item-title')?.textContent.trim()),
        selectedTitle: title?.textContent.trim(),
        canvasPresent: !!canvas,
        canvasSize: canvas ? [canvas.width, canvas.height] : null,
        backends,
        backendDetail: detail?.textContent.trim(),
        lorebooks,
        lorebookCount: lorebooks.length,
      };
    })()""",
)
print("state:", json.dumps(state, indent=1))

# Is the canvas actually painted (not a blank rectangle)?
painted = evaluate(
    ws,
    """(() => {
      const canvas = document.querySelector('.worlds-canvas');
      if (!canvas) return { painted: false };
      const context = canvas.getContext('2d');
      const data = context.getImageData(0, 0, canvas.width, canvas.height).data;
      const colors = new Set();
      // Sample a grid, not a fixed stride: a stride can land in one band.
      for (let y = 0; y < canvas.height; y += 12) {
        for (let x = 0; x < canvas.width; x += 12) {
          const i = (y * canvas.width + x) * 4;
          colors.add(`${data[i]},${data[i + 1]},${data[i + 2]}`);
        }
      }
      return { painted: colors.size > 3, distinctColors: colors.size };
    })()""",
)
print("painted:", json.dumps(painted))

# Screenshot the window.
shot = cdp(ws, "Page.captureScreenshot", {"format": "png"})
import base64
import os

out = os.environ.get("TROLLY_SHOT", "worlds-view.png")
with open(out, "wb") as handle:
    handle.write(base64.b64decode(shot["result"]["data"]))
print("screenshot:", out, os.path.getsize(out), "bytes")
