# The Observatory

Use Node 20.17 or newer. Run npm ci, npm test and npm run build here. Serve dist with an ordinary static server. The build copies the sibling AgentSSL and contrastive-discovery trees unchanged, plus redirects, robots and sitemap. For the isolated Sites preview these files are staged under public. Netlify uses the parent configuration. Run node check.mjs after building with a Playwright Chromium installation or set CHROME to the browser executable. Screenshots are written to /tmp.

## Adding a bay

Add an entry in catalog.ts with name, research title and center as a percentage of the room poster. A paper-only entry takes href. A playable entry also needs slug, question and a lazy React component accepting leave(). Supply the corresponding static route and poster in static.mjs. Keep the shell unaware of scientific rules. Store committed search parameters under the slug in sessionStorage and restore validated inputs on direct entry. Provide an accessible HTML control path, lightweight fallback and deterministic tests for each instrument. Update the room art and anchors together.

## Reproducibility

The source is illustrative simulation v1. Demo-01 maps to seed 1. Other run IDs are integer Park–Miller seeds 2 through 2147483646. Use light=explore or fresh, rule=agent, individual or by, whole percentage q=01,05,10, claim=001 through 300 and truth=0 or 1. For example /observatory/filter/?v=1&run=demo-01&light=fresh&rule=by&q=05&claim=009. Preserve science.ts and its fixtures when adding versions. The study table is a transcription of Table 16 from https://arxiv.org/html/2612.23740v1. No paper records are represented as individual claims.

## Assets

The supplied Maple Observatory PNG is used unchanged in public/maple.png. Backdrop.tsx frames its two views behind live text. The orange crank switches samples. layout.ts places claims on the screens in a 1122 × 700 coordinate system. three.ts renders the moving glass beads and Machine.tsx provides the SVG equivalent. System serif and sans fonts. React and Three.js use the MIT license. Lucide icons use ISC with MIT-derived Feather icons. Package versions and license identifiers are locked in package-lock.json. No Blender source or external model files are used in this prototype.
