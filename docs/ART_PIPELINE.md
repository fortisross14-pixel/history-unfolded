# Atlas production workflow

Start with [the brief](ART_BIBLE.md), [tool trials](STUDIO_RESEARCH.md) and [rights register](ASSET_LICENSES.md). The production game uses React, Three.js and Vite. The studio additionally uses Node 24, Chromium, Playwright and optionally Blender 4.3.2. The two Fontsource packages bundle Latin WOFF2 locally. No font requests, keys, generation credits or hosted services are needed to play.

## Local checks

Use a clean checkout of the revision to test. From its root run:

```sh
npm ci
npm test
npm run build
npm run preview -- --host 0.0.0.0 --port 4173 --strictPort
```

Keep the last process running. In a second shell at the checkout root:

```sh
export CHROMIUM=/usr/bin/chromium
mkdir -p /tmp/hu/ui /tmp/hu/mobile
npm run test:ui -- /tmp/hu/ui
npm run test:mobile -- /tmp/hu/mobile
node --no-warnings scripts/save-smoke.ts
npm run check:perf
node tools/art/scenes.mjs /tmp/hu/plates http://localhost:4173/ tools/art/reference
```

If using Playwright's matching browser instead, omit the export and run `npx playwright install chromium` once. The cloud image already supplies Chromium. No Node preload is needed with these scripts. For iteration use `npm run dev` and pass the resulting URL as the second scene argument. Use a frozen build for approval. Do not compare HMR frames. Follow [scene controls](../tools/art/SCENES.md) to play the staged scenarios.

The perf runner uses Pangaea, seed 3, huge map, 1280 × 800, DPR 2, CPU slowdown 4×, full exploration and 60 pans. It waits for queued chunks before collecting draw times. For an earlier build served on 4174 use `npm run check:perf -- http://127.0.0.1:4174/` from this revision. Use matching renderers and avoid simultaneous browser jobs. These times measure JavaScript drawing and submission, including possible driver stalls. They exclude compositor presentation and cannot establish battery cost or real mobile frame rates.

## Production passes

1. Photograph the original in context. Record seed, view, rules state, zoom, renderer, browser and text scale. Choose an actual interaction to improve.
2. Check the sprite manifest and local rights register. Preserve the source and license for any import. No downloaded assets without commercial rights evidence.
3. Work by subsystem. The title screen lives in HomeScene.tsx and home.css (its painting and the app icons are cut by tools/cut_home_art.py), the setup page's charts in Atlas.tsx and atlas.css, and the shared finish of windows, buttons and great moments in premium.css, which loads last. Events and milestones use Folio.tsx and folio.css. Resolve illustrations through the installed art registry. Keep decisions in existing callbacks. Send procedural cues through sound.ts. Check mute during playback.
4. For geometry use [the Blender bench](../tools/blender/README.md). Keep the GLB for review outside the checkout. The player consumes generated triangles via lofts.ts. Match flat normals and linear vertex colours. Avoid per-prop shader programs. Keep terrain detail last in the merged buffer so strategic zoom can shorten its draw range. Update cache keys for each dependency. Keep known and visible terrain separate.
5. Compare full-resolution captures and the small regression references. Check for accidental 2D fallback, missing models, clipped help or disabled touch actions. Inspect with reduced motion, with sound off and with the largest text setting. Verify save migration after state-adjacent changes.
6. Make a second person or independent review pass responsible for rejection. Record issues and corrections in the visual audit. Refresh only accepted references using the commands below.

```sh
CHROMIUM=/usr/bin/chromium node tools/art/references.mjs /tmp/hu/plates /tmp/hu/new-reference
```

Check the new files before replacing the reviewed PNGs under tools/art/reference. The reference images are QA material outside public. Do not distribute them as a standalone art pack.

At zoom below 14 the renderer limits the WebGL buffer to one sample per CSS pixel. The name canvas retains device resolution. Zoom below 26 drops the last merged range, including accessory peaks, extra trees, foam and grass flecks. Normal zoom restores relief lighting and full detail. Terrain keys, visibility and fog depend on the game version, so calls that change sight, construction or exploration must bump the game version before drawing. To record the final strategic view, set `ATLAS_CAPTURE` to a writable PNG path when running the performance script.
