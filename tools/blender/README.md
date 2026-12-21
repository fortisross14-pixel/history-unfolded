# The miniature bench

From the checkout, run in a disposable background process. Blender 4.3.2 with the bundled glTF exporter was tested on Linux.

```sh
blender -b --factory-startup --python-exit-code 1 -P tools/blender/studio.py -- /tmp/atlas.glb
```

This clears the Blender scene, writes the named review GLB, and regenerates `src/render/lofts.ts`. Review the triangle diff before committing. The GLB shows a flared hull, swept tiled pavilion, stepped monument, cedar, well and articulated walking study. Its leg animation uses object pivots. It is a prototype for motion review, with no skeletal skin or runtime animation dependency. Keep review GLBs outside the game.

The two exported triangle arrays are original models for a fleet hull and pavilion eaves. The game uses only the eaves now; its ships are built in `city3d.ts`. Add lofts in counterclockwise rings of equal size, ordered from bottom to top. Blender triangulates and checks face areas. Convert once from Blender Z up to Three Y up via (x,z,-y). Recompute flat normals in `loftMesh`. Keep one builder unit per city plot and fit eaves within ±0.5. Reuse `M` materials, and bake world instances with the rest of the settlement. Never put Blender on the player path.

`civic.ts` determines a shared hall style from terrain, age, paths, local faith and tier. `civicHall` uses these cues in both views. Its broad influences are interpretive, not evidence of historical attribution. Inspect flat and pitched roofs, stepped plinths, domes, clerestories and veranda silhouettes alongside actual district structures. Check the style key whenever adding dependencies on state. Test all four rigs through ship design. A fleet represents its largest group. Mixed land formations sample distinct designs in up to four ranks, with fewer figures for guns and mounts.

For future art review, capture both ages with the same map framing, compare selection rings and city labels at minimum and maximum zoom, and inspect a district in close view. Preserve existing game data and keep generated previews out of saved games.
