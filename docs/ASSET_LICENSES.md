# Art and software register

**Commercial clearance is incomplete for the inherited art.** The current changes use original procedural work, existing game artwork and the two font packages below. No new third-party model, illustration, stock texture, sound recording or commercial game asset was imported. A license on an editor does not grant rights to its example content.

## Files shipped with the game

[THIRD_PARTY_NOTICES.txt](../public/THIRD_PARTY_NOTICES.txt) contains the verbatim notices from the installed runtime packages, including both full font licenses. Keep it alongside the game in every release. Vite copies the public directory. Preserve notices in repackaged builds too.

| Package at this revision | Origin and terms | Use and obligations |
| --- | --- | --- |
| @fontsource-variable/cinzel 5.3.1 | [Cinzel Project Authors, 2020](https://github.com/NDISCOVER/Cinzel), SIL OFL 1.1 | Latin variable upright headings. Commercial bundling allowed. Keep copyright and OFL. |
| @fontsource-variable/eb-garamond 5.3.1 | [EB Garamond Project Authors, 2017](https://github.com/octaviopardo/EBGaramond12), SIL OFL 1.1 | Latin variable upright and italic body text. Same conditions. |
| react and react-dom 19.2.8, scheduler 0.27.0 | [Meta Platforms, Inc. and affiliates](https://github.com/facebook/react), MIT | UI and scheduling. Commercial use allowed with notice. All three installed licenses are byte-identical. |
| three 0.160.0 | [three.js authors, 2010–2023](https://github.com/mrdoob/three.js), MIT | Renderer and geometry. Commercial use allowed with notice. |

The fonts are prebuilt WOFF2 subsets from the packages, unchanged by this project. OFL forbids selling the font by itself, requires retaining the license on font derivatives and restricts use of any reserved names for modified fonts. It permits selling a game containing the fonts. Confirm a new subset or weight against the package license when adding it.

| Font file in the package's files directory | SHA-256 |
| --- | --- |
| cinzel-latin-wght-normal.woff2 | 09941fb1c169c38fd414536b37690057fc01b3117a5c63dd6571186540c8f370 |
| eb-garamond-latin-wght-normal.woff2 | 88603384163d301aebd5bd769832a8bfe3c9004ec24178417b9817f0ad32c63b |
| eb-garamond-latin-wght-italic.woff2 | c664773f7e1d42d36326aa457becf7674236168c74cf7d74e87e5778ef7640f9 |

## Artwork inventory at fee30be

| Location | Inventory and status |
| --- | --- |
| public/sprites/art | 886 images. 702 of them from earlier rounds; the 184 of round 9 have their own line below. Includes 111 culture images, 105 icons, 71 techs, 71 items, 58 buildings, 32 goods, 32 emblems, 32 troops, 27 deposits, 26 terrain images, 24 units, 20 leaders, 14 tags, 12 faces, 10 wonders, 9 banners, 9 domains, 8 cities, 8 ships, 7 UI pieces, 5 badges, 5 settlements, 5 eras and one district. Preserve the existing keys. |
| art/source, art/*.json, public/sprites/art-manifest.json | 22 source files and accompanying plans and indexes. [Art prompts](../art/PROMPTS.md) describe a generation and cutting workflow. A prompt alone cannot establish which inputs and terms applied to an individual sheet. Recover the original creation records and releases before commercial distribution. |
| public/sprites outside art | 43 terrain, 10 goods, 6 cities, 6 units, 5 ships, 1 ornament and parchment.jpg, plus the manifest. [Design decision 7](DESIGN.md) and [README](../README.md) describe reuse from Age of Sail. Confirm ownership or obtain the original grant for the reused files and derivatives. Replace any uncleared material before release. |
| art/source/app-icon.jpg, public/icons | One picture, cut to five sizes by tools/cut_home_art.py. Generated with Google Gemini by the project owner from a prompt written for this project and supplied on 21 Dec 2026. It replaces the four inherited icons. AI-generated: say so where a store asks. Before commercial release record the account type and the Gemini terms in force on that date. |
| art/source/home-valley.jpg, public/sprites/home | The title screen painting, wide and upright crops of one picture. Same origin, date and conditions as the app icon. |
| art/source/r9-3b-scenes.jpg, public/sprites/art/scene/wedding.webp and banker.webp | The two scenes redrawn in older dress. Same origin, date and conditions as the app icon. |
| src/render/kit.ts, troops.ts, city3d.ts, world3d.ts (round 9 models) | Original geometry written as code for this project on 21 Dec 2026: soldiers, animals, ships, homes, trades and terrain. No downloaded mesh, texture or scan. Rights evidence: the source files. |
| art/R9-SHEETS.md, art/r9-sheets.json | Prompts and cutting plan written for this project. |
| art/source/r9-1-choices.jpg, r9-2-realm.jpg, r9-2b-realm.jpg, r9-3-scenes.jpg, r9-4-crests.jpg; the tenet, policy, path, trait, victory, crisis, role, personality, project, major, scene and crest folders of public/sprites/art, building/palisade and 13 icons | 184 pictures. Generated with Google Gemini by the project owner from the prompts in art/R9-SHEETS.md and supplied on 21 Dec 2026, then cut here. AI-generated: say so where a store asks. Before commercial release record the account type and the Gemini terms in force on that date. |
| src/windrose.svg, new procedural geometry and synthesized cues, tools/blender/studio.py outputs | Created for this project from drawing commands, geometry and synthesis. No new third-party sample or base-mesh license. Existing illustrations composited into new layouts retain their prior status. |

There is no repository-wide license grant in this checkout. Keep project ownership separate from third-party permissions. Screenshots inherit the rights of visible art.

## Sound

All sound is synthesized at run time by `src/ui/sound.ts` with the Web Audio API: oscillators,
filtered noise and a generative score written for this game. No recording, sample library,
sound font or third-party composition is used or shipped, so there is nothing to license or
attribute. Added 21 Dec 2026; rights evidence: the source file itself.

## Development environment

The lockfile records exact package versions and transitive licenses. At this revision the direct development tools are TypeScript 7.0.2 and Playwright 1.63.0 (Apache-2.0), Vite 8.1.5, @vitejs/plugin-react 6.0.4, Prettier 3.9.10 and the Node, React, React DOM and Three.js type packages (MIT). These tools do not ship as executables with the game. Blender, Inkscape, GIMP, ImageMagick and Chromium are separate local tools. Do not bundle the tools or their sample assets without a separate review. See [studio research](STUDIO_RESEARCH.md).

## Adding or updating a dependency

1. Record the exact file path, origin URL, author, version or accession, download date, SHA-256, license version, modifications, credit line and retained evidence. Reject unclear commercial, modification or redistribution terms.
2. After a locked install, compare each installed LICENSE with the corresponding section in the public notices. Refresh the notices if they differ, including new runtime libraries. Verify any changed fonts with `sha256sum`.
3. Run `npm run build` and `cmp public/THIRD_PARTY_NOTICES.txt dist/THIRD_PARTY_NOTICES.txt`. Check the shipped assets against this register. Remove or replace assets whose rights cannot be established.
