# Loot & Betrayal — individual card art

All 168 catalogue identities have a distinct illustration: 152 new WebP files in `apps/web/src/art/loot-card-art/`, and 16 original paintings retained for their original cards. The URL key is `family-slug.webp` (family: `hand`, `monster`, `door` or `encounter`); slug lowercases English names, removes straight/curly apostrophes, replaces other non-ASCII-alphanumeric runs with hyphens, and trims hyphens. Encounter identity uses its stable ID, not its localized title. No mechanical or persisted state changes.

## Style reference

The exact original prompts live in [art-prompts.md](../previews/collection/art-prompts.md), sections **Loot & Betrayal · герои и противники** and **Loot & Betrayal · снаряжение**. New illustrations use the same style anchors: “Premium tabletop illustration, lively gouache brushwork, faceted strong shapes, vibrant saturated colors, golden rim light, luminous shadows.” Object subjects are large and centered, no clutter, whimsical warm humor, clean silhouette. Monsters are centered expressive comic-fantasy portraits. No photorealism, lettering, typography, logos or borders. Existing paintings in `loot-paintings/` and `dungeon-paintings/` are the reference images; original category art and SVG fallback remain available to old saves or failed image loads.

`dungeonCardArt.test.ts` checks that all 168 catalogue identities resolve to 168 distinct URLs, with exactly 152 new assets. The end-to-end dungeon flow verifies rendering on shared host and private phone hands.