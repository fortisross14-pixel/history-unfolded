# R9 art sheets: 184 pictures in 4 images

Written by `scripts/r9-art-plan.ts`; edit that file, not this one. Every picture already has its place
in the game and appears once its sheet is cut. Until then the game shows what it shows today.

## How to make them

1. Start a new Gemini chat and paste one prompt. One prompt makes one image.
2. Check it: the right number of columns and rows, no text, nothing touching its neighbour.
3. If something is off, ask in the same chat: "Same image, but keep exactly 8 columns and 6 rows" or
   "Same image, but replace row 3, picture 5 with …".
4. For sheet 2, attach the finished sheet 1 and add: "Match the attached style exactly."
5. Download at full size and keep the file name given. PNG or JPG both work.

If a full sheet keeps coming out wrong, ask for the top half and the bottom half as two images.

To cut a sheet: save it in `art/source/`, then `python3 tools/cut_icon_sheets.py --r9`.

## Sheet 1: Beliefs, policies, paths, traits and victories

File name: `r9-1-choices.jpg` · 8 × 6 = 48 pictures · Faith, Nation, Victory and ruler screens

```text
Create one image: a sprite sheet of exactly 48 separate pictures for a historical strategy game.

Layout: 4:3 landscape image, the highest resolution you can make. An invisible grid of 8 columns and 6 rows of equal square cells that fills the image. One picture per cell, centred, filling about 70% of the cell, with clear empty space on all four sides so that no picture touches or crosses into another cell. Do not draw grid lines, frames, circles or plaques.

Background: one flat, plain cream colour (#F3E9D2) everywhere, with no texture, shadow, gradient or vignette.

Style: hand-drawn emblems for a historical strategy game, dark sepia ink line work with flat light watercolour washes, like the symbols in the margin of an old atlas. One bold, simple symbol per cell with a clear silhouette, readable when shrunk to 32 pixels: no fine detail, no scenery. Same line weight, same light from the top left and same visual size in every cell. Limited palette: sepia ink #3b2716, ochre, fired-clay red #b34426, deep teal #143e47, olive green. Never paint a symbol in the cream of the background: pale parts are light ochre.

No text, letters, numbers, labels, signatures or watermarks anywhere.

Contents, in reading order (left to right, top to bottom). Follow this order exactly, one per cell, none skipped or repeated:
Row 1: 1) a wooden offering box with one coin above its slot; 2) a walking staff with a gourd and a scallop shell; 3) a pair of worn sandals beside a rolled scroll; 4) an upright sword with a sunburst behind the hilt; 5) a round loaf, a jug and a bunch of grapes; 6) an open book under a small temple roof; 7) two cupped hands holding a loaf of bread; 8) a mallet and a basket of fruit on a small altar.
Row 2: 1) a tall pointed window with coloured glass and rays of light; 2) a balance scale hanging from the crossguard of a sword; 3) a sheet of paper nailed to a plank door; 4) a small bell tower with a palm tree beside it; 5) a covered wagon; 6) a round hut with a fenced field; 7) an open hand letting one coin go; 8) a closed iron-bound chest with a heavy padlock.
Row 3: 1) three small towers side by side, each with its own pennant; 2) one tall tower under a gold crown; 3) a closed harbour gate with a chain across it; 4) an open harbour gate with a small sailing ship passing through; 5) a tall factory chimney with thick smoke; 6) a worker’s flat cap resting on a lunch basket; 7) a trading galley with a balance scale on its sail; 8) a gold crown on a red cushion.
Row 4: 1) a stack of scrolls with a large square seal stamp on top; 2) a crate and barrel tied with rope and a red wax seal; 3) a wooden signpost on a sandy shore with a rowing boat; 4) a candle rising from an open book; 5) a painter’s palette leaning on a purse of coins; 6) a banner planted on top of a globe; 7) a boot with a small wing; 8) a compass rose over a winding path.
Row 5: 1) two crossed swords behind a plumed helmet; 2) a marching drum with two sticks; 3) a round shield in front of a stone wall; 4) an anchor with a rope around it; 5) a pair of round spectacles on a closed book; 6) an old owl on a scroll; 7) a theatre mask and a lyre; 8) a wide-open eye above a rising sun.
Row 6: 1) a balance scale with coins on one side and cloth on the other; 2) a basket full of grain and fruit; 3) a set square and dividers over a half-built arch; 4) a broken sword lying under a tall victory banner; 5) a laurel wreath around a lyre; 6) a large pile of coins with a merchant ship on top; 7) two hands clasped in front of an olive branch; 8) a brass telescope pointing at a large star.
```

## Sheet 2: Crises, governors, characters, great works and tools

File name: `r9-2-realm.jpg` · 8 × 6 = 48 pictures · Crisis, city, peoples, culture, settings and military screens

```text
Create one image: a sprite sheet of exactly 48 separate pictures for a historical strategy game.

Layout: 4:3 landscape image, the highest resolution you can make. An invisible grid of 8 columns and 6 rows of equal square cells that fills the image. One picture per cell, centred, filling about 70% of the cell, with clear empty space on all four sides so that no picture touches or crosses into another cell. Do not draw grid lines, frames, circles or plaques.

Background: one flat, plain cream colour (#F3E9D2) everywhere, with no texture, shadow, gradient or vignette.

Style: hand-drawn emblems for a historical strategy game, dark sepia ink line work with flat light watercolour washes, like the symbols in the margin of an old atlas. One bold, simple symbol per cell with a clear silhouette, readable when shrunk to 32 pixels: no fine detail, no scenery. Same line weight, same light from the top left and same visual size in every cell. Limited palette: sepia ink #3b2716, ochre, fired-clay red #b34426, deep teal #143e47, olive green. Never paint a symbol in the cream of the background: pale parts are light ochre.

No text, letters, numbers, labels, signatures or watermarks anywhere.

Contents, in reading order (left to right, top to bottom). Follow this order exactly, one per cell, none skipped or repeated:
Row 1: 1) an empty bowl beside a broken stalk of wheat; 2) an empty chest with a long unrolled bill hanging out; 3) a leather mask with a long beak; 4) a temple roof split down the middle by a crack; 5) a raised fist in front of a stopped cog wheel; 6) a round granary with a sheaf of wheat; 7) an anvil with a hammer and sparks; 8) a domed academy with an open book in front.
Row 2: 1) a striped market stall with baskets; 2) a small columned temple with a flame inside; 3) a fierce crested helmet with an eagle feather; 4) a mason’s trowel on a stack of cut stones; 5) a fat coin purse with a ring; 6) a blazing torch held upright; 7) a sealed letter with an olive sprig; 8) a sly fox head with a coin in its mouth.
Row 3: 1) a half-built round observatory dome in scaffolding; 2) a huge glass lens in a brass ring; 3) a brass star globe on a star chart; 4) a big wooden reel of copper wire; 5) a telegraph pole beside a small brick station; 6) a brass telegraph key with a spark; 7) a small four-cylinder engine on a workbench; 8) the bare wooden frame of a biplane wing.
Row 4: 1) an early biplane in flight, seen from the front and side; 2) a large sun and crescent moon inside a ring of stars; 3) a sceptre crossed with a scroll under a crown; 4) a temple dome with bright rays; 5) a circle of five simple people holding hands, seen from above; 6) a thick open ledger with a gold coin on it; 7) a triumphal arch hung with two shields; 8) a full-rigged ship with a trident below it.
Row 5: 1) a lit oil lamp in front of a tall row of books; 2) a gold laurel wreath around a painter’s brush and a chisel; 3) a short stretch of sharpened timber stockade with a gate; 4) a rolled linen bandage and a green herb sprig, with no cross; 5) a thick closed book with a clasp; 6) an open wooden door in a stone arch; 7) a small shield sheltered under a much larger shield; 8) three spears tied together with one red banner.
Row 6: 1) a clipboard-like wax tablet with a coin and a circular arrow; 2) a hand bell with small ringing lines; 3) a lute; 4) a songbird on a leafy branch; 5) an unrolled map with a red path and a small flag at its end; 6) a large crane lifting a stone block with a gold star on it; 7) two crossed torches in front of a torn banner; 8) a brass speaking horn.
```

## Sheet 3: Event scenes

File name: `r9-3-scenes.jpg` · 8 × 6 = 48 pictures · The picture at the top of every event and story

```text
Create one image: a sprite sheet of exactly 48 separate pictures for a historical strategy game.

Layout: 4:3 landscape image, the highest resolution you can make. An invisible grid of 8 columns and 6 rows of equal square cells that fills the image. One picture per cell, centred, filling about 70% of the cell, with clear empty space on all four sides so that no picture touches or crosses into another cell. Do not draw grid lines, frames, circles or plaques.

Background: one flat, plain cream colour (#F3E9D2) everywhere, with no texture, shadow, gradient or vignette.

Style: small hand-painted vignettes for the event pages of a historical strategy game, sepia ink drawing with soft watercolour, like illustrations in an old travel book. Each cell is one little scene with one clear action and at most four people, seen from a slight height, readable when shrunk to 200 pixels wide. The scene has no border: its ground and sky fade softly into the plain background well before the cell edge. Same scale of people, same light from the top left and same palette in every cell: sepia, ochre, fired-clay red #b34426, deep teal #143e47, olive green. People and clothes belong to no single real nation. No blood, no wounds.

No text, letters, numbers, labels, signatures or watermarks anywhere.

Contents, in reading order (left to right, top to bottom). Follow this order exactly, one per cell, none skipped or repeated:
Row 1: 1) farmers loading high golden sheaves onto an ox cart; 2) villagers on a hill pointing at a bright comet in the night sky; 3) two wandering scholars with a donkey loaded with scrolls; 4) two miners holding lamps up to a gleaming vein in a rock wall; 5) people passing buckets toward a burning timber house; 6) three hooded bandits behind rocks watching a wagon on the road; 7) a young officer on horseback saluting before a row of spears; 8) a farmer kneeling on cracked earth beside withered crops.
Row 2: 1) people dancing around a tall fire with garlands and drums; 2) a line of loaded camels arriving at a town gate; 3) a couple joining hands under a flower arch before two families; 4) two patrols with banners facing each other across a boundary stone; 5) a tired family with bundles and a handcart at a town gate; 6) an envoy bowing and presenting a gift box in a pillared hall; 7) two nobles arguing across a long table while others look away; 8) two old leaders sharing bread under one tree.
Row 3: 1) an empty street with closed shutters and one doctor with a lantern; 2) a woman opening her shutters to morning sun, flowers on the sill; 3) a proud young noble kneeling to receive a ring from an elder; 4) diggers lifting a glowing golden casket out of the earth; 5) an inventor showing a wooden machine with wheels to a patron; 6) people on a roof and in a rowing boat among flooded houses; 7) an old singer with a harp by a campfire, children listening; 8) two people with torches at the carved door of a grassy burial mound.
Row 4: 1) a scribe frowning over dusty clay tablets and scrolls; 2) explorers with packs walking from a village toward far mountains; 3) a ragged traveller with a staff stumbling out of a forest; 4) strangers on a beach waving at an arriving ship; 5) a merchant receiving a sealed parchment from a ruler; 6) a busy market square before a grand guild hall; 7) big merchant ships at a quay with a warehouse and crates; 8) a preacher on a stone step speaking to seated people.
Row 5: 1) a man nailing a sheet of paper to a large temple door, people watching; 2) workers with shovels digging a long straight canal; 3) smoke over a small village at dusk, riders leaving in the distance; 4) a teacher and a circle of pupils in a courtyard; 5) robed students climbing the steps of a great university; 6) hunters with spears creeping toward a cave with glowing eyes; 7) a veteran training a row of recruits with wooden swords; 8) a cloaked figure opening a small wall gate at night with a lantern.
Row 6: 1) masons on scaffolding raising a stone wall with a wooden crane; 2) a traveller unrolling a map on a tavern table; 3) a banker counting coins across a table from a worried official; 4) settlers with a covered wagon looking over a green valley; 5) a poet reciting with raised hand before a small court; 6) a noble pleading before a ruler on a raised seat; 7) an armoured noble reaching for an empty throne in a dark hall; 8) the ribbed hull of a ship under construction on a slipway.
```

## Sheet 4: Crests of the noble houses

File name: `r9-4-crests.jpg` · 8 × 5 = 40 pictures · Dynasties screen

```text
Create one image: a sprite sheet of exactly 40 separate pictures for a historical strategy game.

Layout: 3:2 landscape image, the highest resolution you can make. An invisible grid of 8 columns and 5 rows of equal square cells that fills the image. One picture per cell, centred, filling about 70% of the cell, with clear empty space on all four sides so that no picture touches or crosses into another cell. Do not draw grid lines, frames, circles or plaques.

Background: one flat, plain cream colour (#F3E9D2) everywhere, with no texture, shadow, gradient or vignette.

Style: heraldic crests for noble houses in a historical strategy game, sepia ink outlines with flat watercolour colour. Each cell is one shield of exactly the same shape and size (a plain medieval heater shield), upright and facing the viewer, with one large, simple charge in light ochre or dark ink on a one- or two-colour field. Readable when shrunk to 40 pixels. Field colours taken in turn from: wine red, slate blue, forest green, ochre brown, deep violet, teal. No crowns, helmets, ribbons or mottoes around the shields. No real family, city or national coat of arms.

No text, letters, numbers, labels, signatures or watermarks anywhere.

Contents, in reading order (left to right, top to bottom). Follow this order exactly, one per cell, none skipped or repeated:
Row 1: 1) a rising sun; 2) a wolf head; 3) an ostrich feather; 4) an open hand; 5) a raven; 6) an axe; 7) a crescent moon; 8) a rose.
Row 2: 1) a thorn branch; 2) a willow tree; 3) a beaver; 4) a lighthouse; 5) a tower; 6) a wave; 7) a fox; 8) a boar head.
Row 3: 1) a stag head; 2) a bee; 3) a badger; 4) a star with eight points; 5) an alder leaf; 6) a bridge; 7) a well; 8) a key.
Row 4: 1) a salmon; 2) a falcon; 3) a mountain; 4) an evening star over a hill; 5) a swan; 6) a heron; 7) a lantern; 8) a lit candle.
Row 5: 1) a sea serpent; 2) a pine tree; 3) a bear paw; 4) a pelican; 5) a quill pen; 6) a horse head; 7) an hourglass; 8) an owl.
```
