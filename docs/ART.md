# Drawing the dragon

All the art is in [`src/art/dragon.js`](../src/art/dragon.js) as plain text. One letter is one pixel, and every finished frame is 24x24. You don't need an art program.

![Every pose](dragon-sheet.png)

Rows, top to bottom: egg, petted egg, hatching, hatch (played once, the moment it hatches, ending in a shell hat), idle, walking, happy, sad, hungry, petted.

## How a frame is put together

The dragon is stacked in layers: tail, wings, body, head, then a face. The head, body and wings are drawn as a left half and mirrored. A mood is mostly a different face on the same dragon, so fixing the head fixes every mood.

A pose is a list of frames, each with how long it stays on screen in milliseconds. Poses loop.

## Making a skin

A skin is just a new set of colours. Copy `moss` in `PALETTES`, give it a name, and change the hex values. Keep the outline dark so the dragon shows up on both light and dark pages.

There's no skin picker yet. That comes after v1, but you can send skins now.

## Checking your work

```
npm run sheet     # redraws docs/dragon-sheet.png
npm test          # checks frame sizes and that every letter has a colour
```

Please send only art you made yourself. No characters from games, films or shows.
