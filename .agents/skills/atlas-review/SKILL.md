---
name: atlas-review
description: Review visual changes to History Unfolded in fixed Playwright scenes and diagnose regressions.
---
Use tools/art/SCENES.md. Build the reference first and put its captures outside the checkout. Repeat on the candidate using the same browser, viewport and renderer. Reject missing WebGL, error overlays, missing models, clipped labels or lost selection contrast. Compare menu, unit gear, roads, districts, city banner, ship and event artwork at full size. Compare an actual touch run too. Classify differences as intentional, unstable or regressions. Record screenshot paths and retest any rejected case. Use warmed performance checks in docs/ART_PIPELINE.md.
