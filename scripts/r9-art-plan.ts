/**
 * The R9 art sheets: emblems for choices, symbols of the realm, event scenes and house crests.
 * Keys come from the game's own data, and every key is checked here, so a sheet can never ask for
 * a picture the game does not look up. Writes art/R9-SHEETS.md (prompts to paste) and
 * art/r9-sheets.json (what `tools/cut_icon_sheets.py --r9` cuts).
 * Run: node --no-warnings scripts/r9-art-plan.ts
 */
import { writeFileSync } from 'node:fs';
import { CITY_ROLES } from '../src/engine/game.ts';
import { PROJECT_STAGES } from '../src/engine/projects.ts';
import { VICTORIES } from '../src/engine/victory.ts';
import { CRISIS_MODS } from '../src/data/crisisMods.ts';
import { DOMAIN_LIST } from '../src/data/culture.ts';
import { HOUSE_NAMES } from '../src/data/dynasties.ts';
import { TENETS } from '../src/data/faiths.ts';
import { PERSONALITIES } from '../src/data/leaders.ts';
import { PATH_LIST } from '../src/data/paths.ts';
import { POLICY_LIST } from '../src/data/policies.ts';
import { TRAIT_LIST } from '../src/data/rulers.ts';
import { SCENE_KEYS } from '../src/ui/eventScenes.ts';

type Cell = [key: string, draw: string];
interface Sheet {
  file: string;
  title: string;
  use: string;
  cols: number;
  rows: number;
  ratio: string;
  height: number;
  look: string;
  cells: Cell[];
}

const EMBLEM =
  'Style: hand-drawn emblems for a historical strategy game, dark sepia ink line work with flat light watercolour washes, like the symbols in the margin of an old atlas. One bold, simple symbol per cell with a clear silhouette, readable when shrunk to 32 pixels: no fine detail, no scenery. Same line weight, same light from the top left and same visual size in every cell. Limited palette: sepia ink #3b2716, ochre, fired-clay red #b34426, deep teal #143e47, olive green. Never paint a symbol in the cream of the background: pale parts are light ochre.';
const SCENE =
  'Style: small hand-painted vignettes for the event pages of a historical strategy game, sepia ink drawing with soft watercolour, like illustrations in an old travel book. Each cell is one little scene with one clear action and at most four people, seen from a slight height, readable when shrunk to 200 pixels wide. The scene has no border: its ground and sky fade softly into the plain background well before the cell edge. Same scale of people, same light from the top left and same palette in every cell: sepia, ochre, fired-clay red #b34426, deep teal #143e47, olive green. People and clothes belong to no single real nation. No blood, no wounds.';
const CREST =
  'Style: heraldic crests for noble houses in a historical strategy game, sepia ink outlines with flat watercolour colour. Each cell is one shield of exactly the same shape and size (a plain medieval heater shield), upright and facing the viewer, with one large, simple charge in light ochre or dark ink on a one- or two-colour field. Readable when shrunk to 40 pixels. Field colours taken in turn from: wine red, slate blue, forest green, ochre brown, deep violet, teal. No crowns, helmets, ribbons or mottoes around the shields. No real family, city or national coat of arms.';

const sheets: Sheet[] = [
  {
    file: 'r9-1-choices.jpg',
    title: 'Beliefs, policies, paths, traits and victories',
    use: 'Faith, Nation, Victory and ruler screens',
    cols: 8,
    rows: 6,
    ratio: '4:3',
    height: 128,
    look: EMBLEM,
    cells: [
      ['tenet/tithes', 'a wooden offering box with one coin above its slot'],
      ['tenet/pilgrims', 'a walking staff with a gourd and a scallop shell'],
      ['tenet/missionaries', 'a pair of worn sandals beside a rolled scroll'],
      ['tenet/holy-warriors', 'an upright sword with a sunburst behind the hilt'],
      ['tenet/feasts', 'a round loaf, a jug and a bunch of grapes'],
      ['tenet/temple-schools', 'an open book under a small temple roof'],
      ['tenet/charity', 'two cupped hands holding a loaf of bread'],
      ['tenet/sacred-labour', 'a mallet and a basket of fruit on a small altar'],
      ['tenet/cathedral-light', 'a tall pointed window with coloured glass and rays of light'],
      ['tenet/just-war', 'a balance scale hanging from the crossguard of a sword'],
      ['tenet/reformed', 'a sheet of paper nailed to a plank door'],
      ['tenet/mission-orders', 'a small bell tower with a palm tree beside it'],
      ['policy/way-of-life-left', 'a covered wagon'],
      ['policy/way-of-life-right', 'a round hut with a fenced field'],
      ['policy/revenue-left', 'an open hand letting one coin go'],
      ['policy/revenue-right', 'a closed iron-bound chest with a heavy padlock'],
      ['policy/feudal-balance-left', 'three small towers side by side, each with its own pennant'],
      ['policy/feudal-balance-right', 'one tall tower under a gold crown'],
      ['policy/trade-policy-left', 'a closed harbour gate with a chain across it'],
      [
        'policy/trade-policy-right',
        'an open harbour gate with a small sailing ship passing through',
      ],
      ['policy/labour-left', 'a tall factory chimney with thick smoke'],
      ['policy/labour-right', 'a worker’s flat cap resting on a lunch basket'],
      ['path/republic', 'a trading galley with a balance scale on its sail'],
      ['path/monarchy', 'a gold crown on a red cushion'],
      ['path/bureaucracy', 'a stack of scrolls with a large square seal stamp on top'],
      ['path/companies', 'a crate and barrel tied with rope and a red wax seal'],
      ['path/colonial', 'a wooden signpost on a sandy shore with a rowing boat'],
      ['path/reform', 'a candle rising from an open book'],
      ['path/commercial-renaissance', 'a painter’s palette leaning on a purse of coins'],
      ['path/age-of-conquest', 'a banner planted on top of a globe'],
      ['trait/swift', 'a boot with a small wing'],
      ['trait/pathfinder', 'a compass rose over a winding path'],
      ['trait/warlord', 'two crossed swords behind a plumed helmet'],
      ['trait/drillmaster', 'a marching drum with two sticks'],
      ['trait/defender', 'a round shield in front of a stone wall'],
      ['trait/admiral', 'an anchor with a rope around it'],
      ['trait/scholar', 'a pair of round spectacles on a closed book'],
      ['trait/sage', 'an old owl on a scroll'],
      ['trait/patron', 'a theatre mask and a lyre'],
      ['trait/visionary', 'a wide-open eye above a rising sun'],
      ['trait/merchant', 'a balance scale with coins on one side and cloth on the other'],
      ['trait/farmer', 'a basket full of grain and fruit'],
      ['trait/builder', 'a set square and dividers over a half-built arch'],
      ['victory/conquest', 'a broken sword lying under a tall victory banner'],
      ['victory/cultural', 'a laurel wreath around a lyre'],
      ['victory/economic', 'a large pile of coins with a merchant ship on top'],
      ['victory/diplomatic', 'two hands clasped in front of an olive branch'],
      ['victory/scientific', 'a brass telescope pointing at a large star'],
    ],
  },
  {
    file: 'r9-2-realm.jpg',
    title: 'Crises, governors, characters, great works and tools',
    use: 'Crisis, city, peoples, culture, settings and military screens',
    cols: 8,
    rows: 6,
    ratio: '4:3',
    height: 128,
    look: EMBLEM,
    cells: [
      ['crisis/famine', 'an empty bowl beside a broken stalk of wheat'],
      ['crisis/debt', 'an empty chest with a long unrolled bill hanging out'],
      ['crisis/plague', 'a leather mask with a long beak'],
      ['crisis/schism', 'a temple roof split down the middle by a crack'],
      ['crisis/strikes', 'a raised fist in front of a stopped cog wheel'],
      ['role/food', 'a round granary with a sheaf of wheat'],
      ['role/industry', 'an anvil with a hammer and sparks'],
      ['role/research', 'a domed academy with an open book in front'],
      ['role/commerce', 'a striped market stall with baskets'],
      ['role/culture', 'a small columned temple with a flame inside'],
      ['personality/conqueror', 'a fierce crested helmet with an eagle feather'],
      ['personality/builder', 'a mason’s trowel on a stack of cut stones'],
      ['personality/merchant', 'a fat coin purse with a ring'],
      ['personality/zealot', 'a blazing torch held upright'],
      ['personality/diplomat', 'a sealed letter with an olive sprig'],
      ['personality/opportunist', 'a sly fox head with a coin in its mouth'],
      ['project/great-observatory-1', 'a half-built round observatory dome in scaffolding'],
      ['project/great-observatory-2', 'a huge glass lens in a brass ring'],
      ['project/great-observatory-3', 'a brass star globe on a star chart'],
      ['project/transcontinental-telegraph-1', 'a big wooden reel of copper wire'],
      ['project/transcontinental-telegraph-2', 'a telegraph pole beside a small brick station'],
      ['project/transcontinental-telegraph-3', 'a brass telegraph key with a spark'],
      ['project/powered-flight-1', 'a small four-cylinder engine on a workbench'],
      ['project/powered-flight-2', 'the bare wooden frame of a biplane wing'],
      ['project/powered-flight-3', 'an early biplane in flight, seen from the front and side'],
      ['major/cosmology', 'a large sun and crescent moon inside a ring of stars'],
      ['major/politics', 'a sceptre crossed with a scroll under a crown'],
      ['major/religion', 'a temple dome with bright rays'],
      ['major/society', 'a circle of five simple people holding hands, seen from above'],
      ['major/economy', 'a thick open ledger with a gold coin on it'],
      ['major/war', 'a triumphal arch hung with two shields'],
      ['major/seafaring', 'a full-rigged ship with a trident below it'],
      ['major/knowledge', 'a lit oil lamp in front of a tall row of books'],
      ['major/arts', 'a gold laurel wreath around a painter’s brush and a chisel'],
      ['building/palisade', 'a short stretch of sharpened timber stockade with a gate'],
      ['icon/plus', 'a rolled linen bandage and a green herb sprig, with no cross'],
      ['icon/book', 'a thick closed book with a clasp'],
      ['icon/door', 'an open wooden door in a stone arch'],
      ['icon/protectorate', 'a small shield sheltered under a much larger shield'],
      ['icon/army-group', 'three spears tied together with one red banner'],
      ['icon/trade-order', 'a clipboard-like wax tablet with a coin and a circular arrow'],
      ['icon/effects', 'a hand bell with small ringing lines'],
      ['icon/music', 'a lute'],
      ['icon/ambience', 'a songbird on a leafy branch'],
      ['icon/starter', 'an unrolled map with a red path and a small flag at its end'],
      ['icon/national-project', 'a large crane lifting a stone block with a gold star on it'],
      ['icon/revolt', 'two crossed torches in front of a torn banner'],
      ['icon/volume', 'a brass speaking horn'],
    ],
  },
  {
    file: 'r9-3-scenes.jpg',
    title: 'Event scenes',
    use: 'The picture at the top of every event and story',
    cols: 8,
    rows: 6,
    ratio: '4:3',
    height: 320,
    look: SCENE,
    cells: [
      ['scene/harvest', 'farmers loading high golden sheaves onto an ox cart'],
      ['scene/comet', 'villagers on a hill pointing at a bright comet in the night sky'],
      ['scene/scholars', 'two wandering scholars with a donkey loaded with scrolls'],
      ['scene/ore-vein', 'two miners holding lamps up to a gleaming vein in a rock wall'],
      ['scene/fire', 'people passing buckets toward a burning timber house'],
      ['scene/bandits', 'three hooded bandits behind rocks watching a wagon on the road'],
      ['scene/captain', 'a young officer on horseback saluting before a row of spears'],
      ['scene/drought', 'a farmer kneeling on cracked earth beside withered crops'],
      ['scene/festival', 'people dancing around a tall fire with garlands and drums'],
      ['scene/caravan', 'a line of loaded camels arriving at a town gate'],
      ['scene/wedding', 'a couple joining hands under a flower arch before two families'],
      [
        'scene/border-incident',
        'two patrols with banners facing each other across a boundary stone',
      ],
      ['scene/refugees', 'a tired family with bundles and a handcart at a town gate'],
      ['scene/envoy', 'an envoy bowing and presenting a gift box in a pillared hall'],
      ['scene/quarrel', 'two nobles arguing across a long table while others look away'],
      ['scene/friendship', 'two old leaders sharing bread under one tree'],
      ['scene/plague', 'an empty street with closed shutters and one doctor with a lantern'],
      ['scene/plague-over', 'a woman opening her shutters to morning sun, flowers on the sill'],
      ['scene/heir', 'a proud young noble kneeling to receive a ring from an elder'],
      ['scene/relic', 'diggers lifting a glowing golden casket out of the earth'],
      ['scene/inventor', 'an inventor showing a wooden machine with wheels to a patron'],
      ['scene/flood', 'people on a roof and in a rowing boat among flooded houses'],
      ['scene/campfire-song', 'an old singer with a harp by a campfire, children listening'],
      ['scene/tomb', 'two people with torches at the carved door of a grassy burial mound'],
      ['scene/old-records', 'a scribe frowning over dusty clay tablets and scrolls'],
      [
        'scene/expedition-leaves',
        'explorers with packs walking from a village toward far mountains',
      ],
      ['scene/survivor', 'a ragged traveller with a staff stumbling out of a forest'],
      ['scene/far-shore', 'strangers on a beach waving at an arriving ship'],
      ['scene/charter', 'a merchant receiving a sealed parchment from a ruler'],
      ['scene/guildhall', 'a busy market square before a grand guild hall'],
      ['scene/trading-company', 'big merchant ships at a quay with a warehouse and crates'],
      ['scene/preacher', 'a preacher on a stone step speaking to seated people'],
      ['scene/reform', 'a man nailing a sheet of paper to a large temple door, people watching'],
      ['scene/canal', 'workers with shovels digging a long straight canal'],
      [
        'scene/burning-village',
        'smoke over a small village at dusk, riders leaving in the distance',
      ],
      ['scene/school', 'a teacher and a circle of pupils in a courtyard'],
      ['scene/university', 'robed students climbing the steps of a great university'],
      ['scene/beast-hunt', 'hunters with spears creeping toward a cave with glowing eyes'],
      ['scene/drill', 'a veteran training a row of recruits with wooden swords'],
      ['scene/traitors', 'a cloaked figure opening a small wall gate at night with a lantern'],
      ['scene/builders', 'masons on scaffolding raising a stone wall with a wooden crane'],
      ['scene/travellers-map', 'a traveller unrolling a map on a tavern table'],
      ['scene/banker', 'a banker counting coins across a table from a worried official'],
      ['scene/pioneers', 'settlers with a covered wagon looking over a green valley'],
      ['scene/poets', 'a poet reciting with raised hand before a small court'],
      ['scene/court-audience', 'a noble pleading before a ruler on a raised seat'],
      ['scene/throne', 'an armoured noble reaching for an empty throne in a dark hall'],
      ['scene/shipyard', 'the ribbed hull of a ship under construction on a slipway'],
    ],
  },
  {
    file: 'r9-4-crests.jpg',
    title: 'Crests of the noble houses',
    use: 'Dynasties screen',
    cols: 8,
    rows: 5,
    ratio: '3:2',
    height: 128,
    look: CREST,
    cells: HOUSE_NAMES.map((n, i): Cell => [
      `crest/${n.toLowerCase()}`,
      [
        'a rising sun',
        'a wolf head',
        'an ostrich feather',
        'an open hand',
        'a raven',
        'an axe',
        'a crescent moon',
        'a rose',
        'a thorn branch',
        'a willow tree',
        'a beaver',
        'a lighthouse',
        'a tower',
        'a wave',
        'a fox',
        'a boar head',
        'a stag head',
        'a bee',
        'a badger',
        'a star with eight points',
        'an alder leaf',
        'a bridge',
        'a well',
        'a key',
        'a salmon',
        'a falcon',
        'a mountain',
        'an evening star over a hill',
        'a swan',
        'a heron',
        'a lantern',
        'a lit candle',
        'a sea serpent',
        'a pine tree',
        'a bear paw',
        'a pelican',
        'a quill pen',
        'a horse head',
        'an hourglass',
        'an owl',
      ][i],
    ]),
  },
];

// every key the game looks up is on a sheet, once, and nothing else is
const want = [
  ...Object.keys(TENETS).map(k => `tenet/${k}`),
  ...POLICY_LIST.flatMap(p => [`policy/${p.id}-left`, `policy/${p.id}-right`]),
  ...PATH_LIST.map(p => `path/${p.id}`),
  ...TRAIT_LIST.map(t => `trait/${t.id}`),
  ...VICTORIES.map(v => `victory/${v.id}`),
  ...Object.keys(CRISIS_MODS).map(k => `crisis/${k}`),
  ...Object.keys(CITY_ROLES).map(k => `role/${k}`),
  ...Object.keys(PERSONALITIES).map(k => `personality/${k}`),
  ...Object.entries(PROJECT_STAGES).flatMap(([id, st]) =>
    st.map((_, i) => `project/${id}-${i + 1}`),
  ),
  ...DOMAIN_LIST.map(d => `major/${d}`),
  ...SCENE_KEYS.map(k => `scene/${k}`),
  ...HOUSE_NAMES.map(n => `crest/${n.toLowerCase()}`),
];
const drawn = sheets.flatMap(s => s.cells.map(c => c[0]));
const extra = drawn.filter(k => !want.includes(k) && !/^(icon|building)\//.test(k));
const missing = want.filter(k => !drawn.includes(k));
if (extra.length || missing.length || new Set(drawn).size !== drawn.length)
  throw new Error(`plan and game disagree: extra ${extra}; missing ${missing}`);
for (const s of sheets)
  if (s.cells.length !== s.cols * s.rows || s.cells.some(c => !c[1]))
    throw new Error(`${s.file}: ${s.cells.length} cells for ${s.cols} x ${s.rows}`);

// a second drawing of sheet 2 came with these two done better; they win over the first
const BETTER = ['project/great-observatory-2', 'project/powered-flight-1'];

const prompt = (s: Sheet) =>
  `Create one image: a sprite sheet of exactly ${s.cells.length} separate pictures for a historical strategy game.

Layout: ${s.ratio} landscape image, the highest resolution you can make. An invisible grid of ${s.cols} columns and ${s.rows} rows of equal square cells that fills the image. One picture per cell, centred, filling about 70% of the cell, with clear empty space on all four sides so that no picture touches or crosses into another cell. Do not draw grid lines, frames, circles or plaques.

Background: one flat, plain cream colour (#F3E9D2) everywhere, with no texture, shadow, gradient or vignette.

${s.look}

No text, letters, numbers, labels, signatures or watermarks anywhere.

Contents, in reading order (left to right, top to bottom). Follow this order exactly, one per cell, none skipped or repeated:
${Array.from(
  { length: s.rows },
  (_, r) =>
    `Row ${r + 1}: ` +
    s.cells
      .slice(r * s.cols, (r + 1) * s.cols)
      .map((c, i) => `${i + 1}) ${c[1]}`)
      .join('; ') +
    '.',
).join('\n')}`;

writeFileSync(
  'art/r9-sheets.json',
  JSON.stringify(
    [
      ...sheets,
      {
        ...sheets[1],
        file: 'r9-2b-realm.jpg',
        cells: sheets[1].cells.map(c => (BETTER.includes(c[0]) ? c : [null, ''])),
      },
      // the wedding and the banker again, in older dress than the first sheet gave them
      {
        ...sheets[2],
        file: 'r9-3b-scenes.jpg',
        cols: 2,
        rows: 1,
        cells: sheets[2].cells.filter(c => c[0] === 'scene/wedding' || c[0] === 'scene/banker'),
      },
    ].map(s => ({
      file: s.file,
      cols: s.cols,
      rows: s.rows,
      style: 'emblem',
      // scenes fade into the page; emblems keep their pale paint
      lift: s.look === SCENE ? 'soft' : 'solid',
      height: s.height,
      cells: s.cells.map(c => c[0]),
    })),
    null,
    1,
  ) + '\n',
);
writeFileSync(
  'art/R9-SHEETS.md',
  `# R9 art sheets: ${drawn.length} pictures in ${sheets.length} images

Written by \`scripts/r9-art-plan.ts\`; edit that file, not this one. Every picture already has its place
in the game and appears once its sheet is cut. Until then the game shows what it shows today.

## How to make them

1. Start a new Gemini chat and paste one prompt. One prompt makes one image.
2. Check it: the right number of columns and rows, no text, nothing touching its neighbour.
3. If something is off, ask in the same chat: "Same image, but keep exactly 8 columns and 6 rows" or
   "Same image, but replace row 3, picture 5 with …".
4. For sheet 2, attach the finished sheet 1 and add: "Match the attached style exactly."
5. Download at full size and keep the file name given. PNG or JPG both work.

If a full sheet keeps coming out wrong, ask for the top half and the bottom half as two images.

To cut a sheet: save it in \`art/source/\`, then \`python3 tools/cut_icon_sheets.py --r9\`.
${sheets
  .map(
    (s, i) => `
## Sheet ${i + 1}: ${s.title}

File name: \`${s.file}\` · ${s.cols} × ${s.rows} = ${s.cells.length} pictures · ${s.use}

\`\`\`text
${prompt(s)}
\`\`\`
`,
  )
  .join('')}`,
);
console.log(sheets.map(s => `${s.file}: ${s.cells.length}`).join('\n'));
