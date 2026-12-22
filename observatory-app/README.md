# The Observatory

Use Node 20.17 or newer. Run npm ci, npm test and npm run build here. Serve dist with an ordinary static server. The build copies the sibling AgentSSL and contrastive-discovery trees unchanged, plus redirects, robots and sitemap. For the isolated Sites preview these files are staged under public. Netlify uses the parent configuration. Run node check.mjs after building with a Playwright Chromium installation or set CHROME to the browser executable. Screenshots are written to /tmp.

## Adding a bay

Add an entry in catalog.ts with name, research title and center as a percentage of the wide camera frame. A paper-only entry takes href. A playable entry also needs slug, question and a lazy React component accepting leave(). Supply the corresponding static route and poster in static.mjs. Keep the shell unaware of scientific rules. Store committed search parameters under the slug in sessionStorage and restore validated inputs on direct entry. Provide an accessible HTML control path, lightweight fallback and deterministic tests for each instrument. Model the instrument as a named group in model.ts and update the bay’s label anchor alongside its geometry.

## Reproducibility

The source is illustrative simulation v1. Demo-01 maps to seed 1. Other run IDs are integer Park–Miller seeds 2 through 2147483646. Use light=explore or fresh, rule=agent, individual or by, whole percentage q=01,05,10, claim=001 through 300 and truth=0 or 1. For example /observatory/filter/?v=1&run=demo-01&light=fresh&rule=by&q=05&claim=009. Preserve science.ts and its fixtures when adding versions. The study table is a transcription of Table 16 from https://arxiv.org/html/2612.23740v1. No paper records are represented as individual claims.

## Modeling and rendering

The reference PNG stays outside the app. The scene is generated locally in the browser using Three.js. Open /observatory/?view=model or choose the cube beside the index. Drag to orbit, pinch or scroll to zoom, use the arrow and +/− keys, and press Escape to return. The normal room links open the Filter or the existing paper.

- model.ts builds the maple platform, swept bentwood sections, inlay, twin hoop assembly, prism and ten Atlas contours. One scene unit represents 10 cm. Y points up. The platform measures 102.5 × 47.5 cm. All dimensions are estimates from the supplied art. Canvas textures supply wood grain, linen and contact shading. No external meshes, texture downloads or image-based room planes are needed.
- studio.ts keeps one renderer and scene across views. pose(0) is the gallery. pose(1) isolates the Filter by lowering the neighboring bays and bringing up the close-up wall. The wide view, camera flight, orbit controls and instrument share an orthographic camera. A resize observer and explicit changes drive rendering.
- buildModel returns handles for the room, wall, divider, board, channel, filter, prism and atlas. Transform filter.crank or filter.swivel about local X to move the handle or hoop carrier. Use filter.screens[0] for omissions and [1] for the report. atlas.layers holds independently transformable contour meshes from bottom to top. prism is a group containing the base, frosted pyramid and edge highlights. Attach future controls to these objects without putting scene state into scientific decisions.
- layout.ts supplies the same 1122 × 700 layout for both renderers. three.ts projects each resting slot onto a physical linen screen, stores its local coordinates and transforms the instanced glass spheres with the axle. Simulation inputs and decisions live in science.ts. Machine.tsx provides the SVG alternative.
- After model changes, run node posters.mjs with Playwright Chromium or set CHROME to a local Chromium executable. The script bundles studio.ts in memory and exports public/collection.webp and public/instrument.webp from the renderer. These are only used for pre-rendered pages, loading, social previews and lightweight fallback. Rebuild after exporting. Run node check.mjs to verify that the canvas responds to rotation, the crank changes evidence, and decisions work without WebGL.

## Assets

System serif and sans fonts. React and Three.js use the MIT license. Lucide icons use ISC with MIT-derived Feather icons. Package versions and license identifiers are locked in package-lock.json. No Blender source or external model files are used in this prototype.
