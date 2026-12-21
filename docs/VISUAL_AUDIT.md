# Visual audit — the coastal capital

Reference revision fee30be. The original inspection used the existing UI and phone walkthroughs, then staged equivalent atlas scenes on the unchanged production build before comparing the candidate. The existing sprite inventory and rights risks are in [the register](ASSET_LICENSES.md). Retain the leader, emblem, technology, ship and wonder paintings. Their readable contours already work at small sizes.

## Findings in priority order

| Observation in the reference | Impact / implementation cost | Intervention and remaining risk |
| --- | --- | --- |
| Small starting island, repeated forest cones, abrupt depth steps in open sea, broad flat fills | High / high | Larger desktop framing, exposed cliffs, blended facet edges, shared waterline, dunes, branching silhouettes and contact colour. Tile shape still visible at cliffs. |
| Pawn bases dominate people. Different troop designs in one formation share the lead uniform. | High / medium | Smaller enamel rims and sampled equipment groups. Inspect crowding when horses share a city. |
| Districts read as repeated red marks. Towers and shoreline ships change little with progression. | High / high | Public buildings get central plots. Hall silhouettes, sail plans, hulls, railway sleepers and a warmer or cooler key differentiate the same city. Fine roof detail still disappears at distance. |
| Neutral menu floats on empty paper. Selected controls and disabled controls look too similar. | High / low | Chart frontispiece, port and wonder art, six engraved map types and dark active state. Phone uses a compact masthead. |
| Terrain colours on the old minimap obscure both owners and travel corridors | Medium / low | Separate terrain, realm and transport views. Routes show connected road and rail infrastructure, not trade volume. |
| Event choices, research notices and history use similar boxes | Medium / medium | Local heraldic landscape, discovery strip, Chronicle heading, differentiated procedural cues. Many stories still share a vignette. |
| Online font requests fail when offline | High / low | Local OFL Latin fonts. Check fallback glyphs when adding languages. |

## Evidence and rejection notes

The independent reviewer rejected pale selected options, a clipped phone title, oversized faction bases and a transient development error screen. Stronger selectors, an explicit phone masthead row, narrower rims and production captures resolved those issues. A second pass increased the height of district landmarks and connected roads into built plots. The review still found nearby units easier to distinguish than small outer buildings. At high zoom the raised riverbanks, sail and city core should read before texture details.

![Start](../tools/art/reference/ancient.png)
![Coastal capital](../tools/art/reference/classical.png)
![Industrial capital](../tools/art/reference/industrial.png)
![Harvest](../tools/art/reference/event.png)
![Discovery](../tools/art/reference/discovery.png)
![Chronicle](../tools/art/reference/chronicle.png)

The fixed capture set also covers configuration, faith, dynasties, rankings, wonders and victory. The normal desktop walkthrough covers city management, district placement, equipment and naval design, research, culture, goods, attack preview, battle result and diplomacy. Phone and tablet runs cover touch travel, panels, military tabs, research, end turn and minimap placement. A passing script establishes interaction coverage, not comprehensive visual approval of every age, viewport or state.

The twelve reference thumbnails support comparative tests. Inspect full captures for spelling, small type, fast transitions and artifacts. The later era is staged, so the apparent prosperity does not establish that a campaign can reach those exact buildings on that turn.

## Reproducible checks

The cloud run used Node 24 and system Chromium. All 35 engine scripts completed, with 1,440 output lines marked ok and none marked FAIL. Type checking and the Vite production build passed. Vite still warns about chunks exceeding 500 KB. The desktop, mobile and IndexedDB migration runners passed with local fonts. A separate 390 × 844 test exercised an enlarged-text comet decision in reduced-motion 2D. Both the scene-to-scene comparison and the downsampled reference comparison passed. The additional layer controls and Industrial summary are exercised separately from the pixel threshold. The interactive local review loaded all 24 source images.

The first matched huge-map WebGL benchmark regressed from 12.1 ms mean and 24.2 ms p95 to 20.2 ms mean and 45.1 ms p95. Moving secondary trees and peaks out of the distant range and skipping terrain scans on camera moves was insufficient alone (20.2 / 51.2 ms). Limiting terrain buffer resolution below zoom 14 brought this to 15.2 / 33.7 ms. These are individual cloud runs with different draw counts. Compare only like-for-like renderer, seed, viewport and CPU throttle. The original random-map and fallback 2D timings are excluded.

A trial using unlit terrain and cached sight measured 15.7 / 36.7 ms and was reverted. Keeping the hover outline separate from the selection and reach meshes brought the final run to **11.3 ms mean, 34.2 ms p95 and 79.6 ms maximum** across 140 draws. The reference had 139 draws, 12.1 ms mean, 24.2 ms p95 and 43.0 ms maximum. The mean improved by about 7%, but p95 remained about 41% slower. The performance script reports measurements and does not enforce a threshold. This misses the budget and needs further profiling of slow frames on representative hardware before release. The numbers are CPU draw durations, not presented frame intervals.

## Round 9: models, getting about, and art still to come (21 Dec 2026)

**Models.** Soldiers have posed arms, faces, hair and helmets and shields of their own shape. Horses, herd animals and wild beasts share one builder (`src/render/kit.ts`). Ships have ribbed hulls, castles, oars and billowed sails. Homes follow the realm's building tradition and age, twelve trades have their own building instead of borrowing another's, and hills, marshes and deposits have more relief. All of it is read from saved state and drawn from code.

**Getting about.** Every realm screen carries the four areas and the tabs of the open one. Keys 1 to 4, R, C, G, V and F open screens, H goes home, comma and full stop step through settlements or forces, and the panel has matching arrows. Landscape tablets have the areas in a dock.

**Rejected and fixed in review.** Reversed shield faces; hair hiding faces; hills poking through unit bases; sails edge-on; a phone screen that slid sideways when a late tab opened; a close button dropping to a second line on narrow screens; the open tab cut off at the edge. The phone walkthrough now checks the last three.

**Measured.** Huge map, CPU slowdown 4x, old and new builds alternated on the same machine: p95 30.8 and 27.2 ms before, 35.4 and 26.5 ms after; mean 12.0 and 10.9 before, 11.4 and 10.7 after. The runs differ among themselves by more than the builds do. No real phone was measured.

**Pictures.** All four sheets of `art/R9-SHEETS.md` (184 pictures) are drawn, cut and in the game. Two pictures of sheet 2 come from its second drawing. The first cut was rejected: JPG specks shrank some pictures and pale paint turned clear, so `cut_icon_sheets.py` gained a cleaner lift for these sheets.

## Round 10: title screen, icon and finish (21 Dec 2026)

**Title screen.** One painting fills the window, with the title as real text over its sky and a single menu over its quiet side. Setup sits one step behind it. Phones held upright get an upright crop of the same painting. The fire, its sparks, the sun on the sea and the birds are pinned to places in the painting. They only decorate, and stop with reduced motion.

**Icon.** Five sizes from one picture. The maskable one is drawn smaller so a round crop clears the scroll.

**Windows.** Each book keeps one binding colour, so tabs no longer show oxblood on blue, green or purple. All windows share a gilt edge, cards have depth, and the enamel is the atlas teal. Moving between realm screens swaps the page without reopening the window.

**Effects.** Battles throw sparks and dust; captures, new settlements and finished buildings throw gold (`drawBurst` in `src/render/fx.ts`, shared by the 3D and flat maps). A battle or founding plays for 0.6 s before its window fades in. A new age or wonder gets a large plaque with turning rays. End turn glows when nothing is left to do.

**Rejected and fixed in review.** A subtitle over the chimneys; birds across the subtitle on tablets; gold that vanished on bright grass; an old ribbon ghosting behind plaques; windows that hid the effect they followed.

**Resolved.** The wedding and the banker now wear older dress.

**Not measured.** Battery use of the title screen, and frame rate on a real phone.
