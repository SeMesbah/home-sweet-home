// The world beyond today's picture. Call it BEFORE outside.drawBehind; the house then paints 0..480 x 0..270 over it.
import { deepLights, drawDeep } from './wide-deep.mjs';
import { drawEarth } from './wide-earth.mjs';
import { drawFinds } from './wide-finds.mjs';
import { drawForest } from './wide-forest.mjs';
import { drawSky } from './wide-sky.mjs';
import { inFrame } from './wide-tools.mjs';

/** frame: {left, top, width, height} in world pixels; p is a WidePicture made with the same frame. */
export function drawOutsideWide(p, frame) {
  p.glowing(() => { drawSky(p, frame); drawForest(p, frame); });
  drawEarth(p, frame); drawFinds(p, frame); drawDeep(p, frame);
}
/** Extra lights for applyLight; none unless the frame reaches the cave far below. */
export const wideLights = (f) => deepLights.filter((l) => inFrame(f, l.x - l.rx, l.y - l.ry, l.x + l.rx, l.y + l.ry));
