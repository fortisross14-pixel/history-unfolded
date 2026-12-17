# Atlas plates

Run in the repository root with Node 24. Use `npm run build` and `npm run preview -- --port 4173 --strictPort` in another terminal. If Playwright Chromium is already installed, omit the CHROMIUM assignment. Otherwise use the path of a compatible local Chromium.

```sh
CHROMIUM=/usr/bin/chromium node tools/art/scenes.mjs /tmp/plates
CHROMIUM=/usr/bin/chromium node tools/art/scenes.mjs /tmp/candidate http://localhost:4173/ /tmp/plates
```

The last argument is optional. Point it at the approved set of twelve PNGs from a previous run, never the output directory. The comparison downscales to 360×225, counts pixels where any RGB channel differs by more than 35, and fails above 3.5% per plate. It also fails on page exceptions, a Vite error overlay, missing WebGL, unavailable screens or broken fixture assumptions. Use the same browser, GPU mode, fonts and viewport. Inspect the original images for small text and visual errors even on a pass. Compare against a stable build to avoid hot reloads mid-run. Regenerate references only after review.

For manual play on a computer with a display, prefix the first command with `PLAY=classical` or `PLAY=industrial`. Close the test browser when done. Each session uses a disposable browser context. The fixture does not ship with the game or alter player saves.

The menu selects Pangaea, standard size, seed 3, deterministic quick-start ruler. After the Ancient plate, the script finds a coastal site (currently hex 2411), centres the camera at zoom 91 and stages turns 86 and 281 from separate clones of the same start. These are art direction fixtures, not legal progression replays. The engine founds the city. The script supplies techs, buildings, troops, fleet, roads and wonders directly, so costs, build prerequisites and timing may be unrealistic. A staged harvest is resolved through the actual dialog and the research message uses the in-game summary hook. The final plates exercise faith, houses, chronicle, wonders, rankings and victory. Use the repository UI and mobile smoke scripts for normal interaction coverage.

The checked-in miniature plates in `tools/art/reference` are 360 × 225 PNGs. Pass that directory as the last argument for a review against this revision. Use `references.mjs` as described in [the production guide](../../docs/ART_PIPELINE.md) for an intentional refresh. A phone or missing-GPU test is a separate smoke pass.

The current game also exercises the three minimap layers and the Industrial milestone after the reference sequence. Those extra captures are interaction checks outside the twelve-image comparison. For local review of any two full sets, run the following with a fresh output filename.

```sh
node tools/art/compare.mjs /tmp/plates /tmp/candidate /tmp/comparison.html
```

Open the HTML locally. Select a scene, then drag the divider with the slider or switch the full image using Original and Updated. The HTML includes the screenshots and does not contact a server. Keep it outside the game and apply the same distribution restrictions as the source artwork.

Run `CHROMIUM=/usr/bin/chromium node tools/art/touch.mjs /tmp/hu/touch` for a 390 × 844 touch session with the flat atlas, 120% text, muted effects and reduced motion. It verifies the decision fits the viewport and can be resolved, and records the phone menu, map and event.
