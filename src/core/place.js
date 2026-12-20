// Where the dragon and its card go on the page.
// The dragon's spot is saved as fractions of the free space (0..1), so it
// stays in "the bottom right" whatever size the window is.

export const MARGIN = 12;

const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

// spot {x, y} -> pixels from the top left of the viewport
export function toPixels(spot, view, size) {
  const free = (length) => Math.max(0, length - size - MARGIN * 2);
  return {
    left: Math.round(MARGIN + clamp(spot.x, 0, 1) * free(view.width)),
    top: Math.round(MARGIN + clamp(spot.y, 0, 1) * free(view.height)),
  };
}

// pixels -> spot
export function toSpot(px, view, size) {
  const part = (at, length) => {
    const free = length - size - MARGIN * 2;
    return free > 0 ? clamp((at - MARGIN) / free, 0, 1) : 0;
  };
  return { x: part(px.left, view.width), y: part(px.top, view.height) };
}

// The card goes above the dragon, or below when there's no room above,
// and always stays inside the window.
export function placeCard(pet, size, card, view) {
  const gap = 8;
  const above = pet.top - gap - card.height;
  const top = above >= MARGIN ? above : pet.top + size + gap;
  return {
    left: Math.round(clamp(pet.left + size / 2 - card.width / 2, MARGIN, Math.max(MARGIN, view.width - card.width - MARGIN))),
    top: Math.round(clamp(top, MARGIN, Math.max(MARGIN, view.height - card.height - MARGIN))),
  };
}
