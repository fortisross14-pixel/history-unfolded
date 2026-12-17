# History Unfolded • The living atlas

A player opens a sea chart, finds a settlement in a painted landscape, then writes its history. The same parchment, mineral pigments and silhouettes connect those three scales. The defining image is a recognisable home port seen twice, first under sail and later under iron roofs.

## Colour and material

| Use | Pigment | Treatment |
| --- | --- | --- |
| Navigation and selected controls | Deep teal #143e47 | Ivory lettering, single brass keyline, visible keyboard focus |
| Paper and annotations | Rag paper #f3e9d2, ink #3b2716 | Light grain away from text, crisp printed rules |
| Accents | Foil #e7c17b, fired clay #b34426 | Sparing highlights, roof planes, seals |
| Landscape | Moss, ochre, chalk, blue slate | Facets share edge colours, warm lit planes and cool recesses |
| Heraldry | Actual faction colour | Enamel outlines and standards, always accompanied by labels or shapes |

Reserve saturated vermilion for danger, contested actions and loss. Use a dark keyline and gold for selection. Never rely on hue alone. Avoid luminous outlines, uniformly bevelled controls and decorative shading under small type.

## Pages and controls

Use Cinzel at 600 for the title and short headings. Keep sentence case in EB Garamond for stories. Use clear system figures for dense counters. Aim for 16–19 px reading text, compact 13–15 px labels and 24 px section titles at normal scale. Use 4 px increments, 12 px panel gutters, one inset rule per hierarchy level. Maintain at least 4.5:1 body contrast and 3:1 for large type. Prefer 44 px touch targets for frequent actions. Keep the player’s next action, its cost and its disabled reason together. Constrain scrolling to the reading surface and keep exits visible.

Use filled silhouettes inside the six map cartouches. At 16 px a tool, resource or order must read by outline. Use one pictogram plus text for an unfamiliar action. Research uses blue, culture plum, dynasty madder, accounts green. A ledger must still scan in monochrome. Hero art belongs to the frontispiece, portraits to decisions and dense figures to ledgers.

## The miniature world

At distance preserve geography, political lines, settlements and routes. Close in, show wind-swept crowns, rough ridges, distinct deposits and architecture. Avoid identical spacing. Seed variation by location so panning never changes the landscape. Keep river mouths continuous, shelves lighter than deep sea and ice cooler than desert chalk. Obscure remembered tiles without exposing unseen orders. At the map edge show a quiet compass on paper.

Use one hex radius as a world unit. Keep a roof within its plot and give the main hall the strongest vertical. A settlement is a cluster with lanes, gardens and a visible centre. Reserve the tallest shapes for wonders and spires. Choose forms from climate, local belief, age, civic paths and real construction. Courtyards, porticoes, steep timber roofs, layered eaves, domed halls, stepped platforms and earthen towers are flexible traditions. Do not equate a name, leader or skin tone with a building type. Document place and date before attributing a particular historical form.

Soldiers are oversized pawns with clear gaps, large hands and shields, strong headgear and legible weapon angles. Read the lance, bow, gun or mount before ornament. Keep the banner upright and the base quieter than its wearer. Read vessels by hull profile, sail plan and deck fittings. A fleet and its base must leave the adjoining coast visible.

## Light, story and time

A shared directional key shapes ridges and architecture. Hemisphere fill protects dark heraldry. Aim for warm founding light, golden classical masonry, softer medieval skies, clear Renaissance stone and cooler industrial slate. Limit atmosphere to painted colour and restrained glints. No continuous GPU work solely for idle shimmer.

Frame portraits at eye level, facing decisions. Use a painted silhouette against receding engraved hills. Banner and caption identify the place. Treat a major discovery like an illuminated initial, with one emblem, one headline and a short cadence. Chronicle entries should scan by turn and read as prose. Reserve full dialogs for choices.

Use approximately 120 ms for press feedback, 180–300 ms for an important reveal and a single brief flourish for a milestone. Keep outcomes synchronous with the rules. Respect reduced motion, animation speed, mute and master volume. Short wood taps, filtered footsteps and plucked intervals belong near the player. Avoid loops competing with text. Never encode essential information only in sound.

## Review budgets

Targets for new work, measured on the same browser and machine:

- No additional idle frames for decoration. Investigate over 10% regression in warmed p95 draw time. Target 16.7 ms desktop and 33 ms mobile frame intervals on real hardware. CPU draw samples alone cannot certify frame rate.
- Keep a new repeated prop below 300 triangles unless measurements justify more. Batch by terrain chunk, skip close details at atlas scale, share materials and dispose replaced buffers.
- Keep new compressed fonts below 150 KB total and review any new individual illustration above 250 KB. Never load Blender or a remote asset service in the client.
- Reject clipped costs, hidden controls, lost selection, frame-dependent random changes or broken fallback rendering even when screenshot thresholds pass.
