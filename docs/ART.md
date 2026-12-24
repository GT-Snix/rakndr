# Drawing the creatures

Five creatures can hatch from the egg: a dragon, a duckling, a tadpole, a red panda cub and a caterpillar.

![All five](cast.png)

## Where they come from

Each one starts as a drawing in [`art/source/`](../art/source/): a big PNG of pixel art. These five were made with an AI image generator (GPT, by OpenAI), which is also why their "pixels" aren't on a clean grid. New drawings by people are very welcome. [`scripts/make-cast.mjs`](../scripts/make-cast.mjs) turns them into text, one letter per pixel, and writes [`src/art/cast.js`](../src/art/cast.js). It needs to know three things about each drawing:

- how many art pixels it is across, so it can find the grid,
- where the eyes are (boxes of `[x, y, width, height]` in the imported grid) and what colour the eyelids are,
- which way it faces, so it can be mirrored when it walks the other way.

```
node scripts/make-cast.mjs   # after changing a drawing or those settings
```

Big "pixel art" images are often not on a perfect grid, so look at the result before you commit it.

## Moods

Every creature has one drawing. The moods are made from it in [`src/art/pets.js`](../src/art/pets.js):

- idle: breathes (bobs a pixel) and blinks
- happy: eyes become little arcs, and it hops
- sad: eyelids droop and a tear falls
- hungry: eyelids droop, it fidgets and sweats
- petted: happy eyes and a heart
- walking: a bouncy step, mirrored to face where it goes

So fixing the eye boxes fixes every mood at once.

![Every pose of the dragon](sheet-dragon.png)

Rows, top to bottom: egg, petted egg, hatch (played once, the moment it hatches), idle, walking, happy, sad, hungry, petted. There's a sheet for each creature in this folder.

## The egg

The egg is still drawn by hand as text, in `EGG` in `src/art/pets.js`, at 24x24 and shown twice as big. The toolbar icons are made from it (`npm run icons`).

## Adding a creature

1. Put the drawing in `art/source/<name>.png`, with a transparent background.
2. Add it to `CAST` in `scripts/make-cast.mjs` and run it.
3. Add it to `SPECIES_INFO` in `src/core/species.js` (what to call it, and a name to suggest), and a couple of lines in `SPECIES_LINES` in `src/core/lines.js`.
4. `npm run sheet` and `npm test`.

Please send only art you have the right to share. No characters from games, films or shows.
