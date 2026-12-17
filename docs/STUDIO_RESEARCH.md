# Production capability review

The offline production path combines Blender Python, project-authored SVG and Three.js with Playwright captures. No subscription, paid generation, external rendering or new runtime asset service is required. [Asset register](ASSET_LICENSES.md) records the release obligations.

## Local trials

| Tool | Evidence and decision |
| --- | --- |
| [Blender](https://www.blender.org/) 4.3.2 | The background generator exported a GLB. Three.js GLTFLoader parsed the first review file as 25 meshes and 610 triangles with two animation clips and zero skinned meshes. The clips do not demonstrate skeletal skinning. Keep Blender off the player path. |
| [Inkscape](https://inkscape.org/) 1.4 and [ImageMagick](https://imagemagick.org/) 7.1.1-43 | Rasterized the project's compass to a nonempty 256 × 256 alpha image. Inkscape reported profile and font cache warnings in the read-only home. Use a writable profile for text conversion. Use ImageMagick for before/after contact sheets and alpha checks. |
| [GIMP](https://www.gimp.org/) 3.0.4 | Version probe passed. Useful for inspecting alpha fringes on a dark background. No interactive edits tested. |
| [Krita](https://krita.org/) and [Material Maker](https://www.materialmaker.org/) | Neither executable was found on PATH. Candidates for layered hand-painted vignettes and tileable roughness studies respectively. The current vector and vertex-color workflow needs neither. |
| [glTF Transform](https://gltf-transform.dev/) | Reviewed @gltf-transform/cli 4.5.1 metadata, MIT, Node 20+. The CLI includes image processing and compression dependencies. Defer installation until a shipping GLB merits compression. For now use Three.js to check geometry and clips. |
| [Khronos glTF Validator](https://github.com/KhronosGroup/glTF-Validator) | Reviewed its README. A future local validator run would check spec conformance beyond the loader smoke test. No asset was uploaded and validation is still untested. |
| [Blender MCP](https://github.com/ahujasid/mcp-for-blender) | Reviewed the server README. It provides arbitrary Python execution by default, optional remote integrations and telemetry controls. Direct background Python covers this workflow without a listening socket. No server, installer or add-on was executed. |

Run these checks from the repository root with dependencies installed. The Blender generator updates the project's derived mesh buffers. Review the diff afterwards.

```sh
mkdir -p /tmp/hu-art
inkscape src/windrose.svg --export-width=256 --export-filename=/tmp/hu-art/wind.png
magick identify -format '%wx%h alpha mean %[fx:mean.a]' /tmp/hu-art/wind.png
blender -b --factory-startup --python-exit-code 1 -P tools/blender/studio.py -- /tmp/hu-art/review.glb
node --input-type=module <<'JS'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { readFileSync } from 'node:fs';
const bytes = readFileSync('/tmp/hu-art/review.glb');
const asset = await new GLTFLoader().parseAsync(
  bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), ''
);
let meshes = 0, triangles = 0, skinned = 0;
asset.scene.traverse(node => {
  if (!node.isMesh) return;
  meshes++;
  if (node.isSkinnedMesh) skinned++;
  triangles += (node.geometry.index ?? node.geometry.attributes.position).count / 3;
});
if (!meshes || !(triangles > 0)) throw Error('Empty model');
console.log({ meshes, triangles, skinned, clips: asset.animations.length });
JS
```

## Skill review and applied checks

- [MengTo/Skills](https://github.com/MengTo/Skills) lists MIT licensing. Reviewed the audio feedback, rigged assets, Three.js optimization and playable web game testing instructions as text. Applied the actor audit to the Blender export above, separating clip count from actual skinning. Applied the profiling and test concepts to the existing panning benchmark and fixed scene captures. The initial CPU ×4 run logged 154 draws, mean 29.2 ms and p95 106.6 ms. This measures JavaScript draw duration and includes neither complete GPU timings nor a controlled device comparison. Keep audio confirmation audible only after interaction and test mute separately.
- [OpenAI skills](https://github.com/openai/skills) marks its collection deprecated and directs readers to plugins. Licenses are per skill. No blanket import.
- [Impeccable](https://github.com/pbakaus/impeccable) describes critique and audit, with a remote design catalog and telemetry. Use a local screenshot review for typography, contrast, hierarchy, keyboard focus and touch targets. Do not run its remote workflow on this project.
- [Three.js](https://github.com/mrdoob/three.js) supplies the renderer and tested loader. Keep the project revision to preserve existing shader and color-space assumptions. Inspect terrain seams, shadows, geometry reuse and muted overlays at three zoom levels.

These were text reviews and independent local trials. No external skill installer, copied skill pack or image-generation service was used. For illustration, start with the existing sheet maps and new original vectors. Before any future installation review the exact scripts, license, network destinations and transitive dependencies.

## Reference acquisition shortlist

The current network allowlist excludes the asset sites below. The shortlist evaluates candidate uses and acceptance criteria. No remote catalog item was cleared or imported from them. The two font licenses were checked in the installed packages. Smithsonian public metadata documentation was available via its GitHub mirror.

| Source | Potential study and conditions |
| --- | --- |
| [Quaternius](https://quaternius.com/), [Kenney](https://kenney.nl/assets), [Kay Lousberg](https://kaylousberg.itch.io/) | Study mount, infantry and rig silhouettes. Only consider a pack with a complete free download and an explicit license for the exact mesh, skeleton and clips. Avoid premium variants. |
| [Poly Pizza](https://poly.pizza/), [OpenGameArt](https://opengameart.org/) | Compare stylized ships and modular roofs. Authors and terms vary by item. Check the upstream work and all constituent textures. |
| [Poly Haven](https://polyhaven.com/), [ambientCG](https://ambientcg.com/) | Inspect slate, timber and plaster under raking light. Select only a documented CC0 asset. Bake restrained palette variation at authoring time. |
| [Google Fonts](https://fonts.google.com/) | Obtain unchanged fonts through locked Fontsource packages, with the relevant OFL notice. Keep fallbacks for glyphs outside the Latin subsets. |
| [Freesound](https://freesound.org/) | Require recording-level CC0 evidence and a clear origin for any foley. Avoid speech, sampled music and noncommercial uploads. Existing synthesis covers the current cues. |
| [Wikimedia Commons](https://commons.wikimedia.org/), [The Met](https://www.metmuseum.org/art/collection), [Smithsonian](https://www.si.edu/openaccess) | For a given date and locality compare a dated artifact and an architectural survey. Record accession, creator, location, date range and uncertainty. Check the digital image rights separately from the artifact or metadata, prioritizing explicit public domain or CC0 designations. |
| [Natural Earth](https://www.naturalearthdata.com/) | Study small-scale coastal generalization and river hierarchy. Verify the precise dataset version and public-domain terms before deriving a reference layer. Keep game geography procedural. |

For a historical family, compare eaves, roof pitch, structural span, masonry, climate and building use before borrowing ornament. A raised timber floor can signal a wet site. A courtyard with a shaded gallery can signal heat management. Tie them to site and construction practice. Do not infer a religion, nationality or period from a single decorative motif.
