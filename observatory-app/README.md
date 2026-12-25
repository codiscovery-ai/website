# CoDiscovery.ai home page

React, Vite and Three.js. Needs Node 20.17 or newer.

```sh
npm ci
npm run dev
npm test
npm run build # writes dist/, with the paper pages from the parent folder
```

`node check.mjs` plays the built site in Chromium. Set `CHROME` to use your own browser.

## Add a project

Add an entry to `catalog.ts`. The first three stand in the 3D room, modelled in `model.ts`. Later ones appear as cards below it.

## Change the 3D model

`light.bin` holds baked light and must match `model.ts`. After changing the model, light or bake, run:

```sh
node bake.mjs    # light.bin, a few minutes
node posters.mjs # pictures for small screens and link previews
```

## The Iris

An illustrative simulation from one fixed seed in `science.ts`, with one lucky ball placed by hand. The numbers on the page are pinned by `science.test.ts`.
