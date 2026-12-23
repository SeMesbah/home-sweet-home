// The light, kept apart from the drawing. Every room brings its own list of lights.
export const AMBIENT = [0.55, 0.45, 0.62];
/** A light may carry bloom: [radius, power], a coloured haze laid over the lit picture in the colour `glow`. */
export function applyLight(p, lights) {
  p.light(AMBIENT, lights);
  for (const l of lights) if (l.bloom) { const [r, power, ry = r] = l.bloom; p.bloom(l.x, l.y, r, ry, l.glow ?? l.color, power, r < 8 ? 3 : 5); }
}
