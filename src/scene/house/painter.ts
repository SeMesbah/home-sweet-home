/**
 * Draws the house for one frame into RGBA pixels, and afterwards only what has changed.
 * No browser code.
 */

import { drawCatPose } from '../figures/cat';
import { drawPose, drawPoseSteam, drawSteam } from '../figures/poses';
import type { Still } from '../figures/still';
import { develop } from '../pixels/light';
import { Picture, type Frame } from '../pixels/picture';
import { drawEmbers, drawFire } from './fireplace';
import { AMBIENT, drawHouse } from './house';
import { GROUPS, INDOORS, LightGroups, type Levels } from './lighting';
import { CAT_BOOKS, lampsFor, SOFA } from './map';
import { drawTableMugs, TABLE_MUGS } from './sofa';

export { Fade, lightFor } from './lighting';

/** Everything that can change: the fire, the mugs and their steam, the two and the cat. */
export function drawMoving(p: Picture, still: Still): void {
  const { pose, steam } = still;
  if (still.fire.low) drawEmbers(p);
  else drawFire(p, still.fire.step);
  // A mug is on the table unless its owner holds it.
  const onTable = { hers: pose === 'read', his: pose !== 'rest' };
  drawTableMugs(p, onTable);
  for (const who of ['hers', 'his'] as const) {
    if (onTable[who]) drawSteam(p, TABLE_MUGS[who].x, TABLE_MUGS[who].y, steam);
  }
  drawPose(p, SOFA.x, SOFA.seat, pose, still);
  if (!still.sipHer) drawPoseSteam(p, SOFA.x, SOFA.seat, pose, 'her', steam);
  if (!still.sipHim) drawPoseSteam(p, SOFA.x, SOFA.seat, pose, 'him', steam);
  drawCatPose(p, CAT_BOOKS.x + CAT_BOOKS.w / 2, CAT_BOOKS.top, still.cat.pose, still.cat);
}

export class Painter {
  private readonly frame: Frame;
  private readonly behind: Picture;
  private readonly front: Picture;
  private readonly light: LightGroups;
  private moving: Picture;
  private spare: Picture;
  /** What `out` holds now. */
  private shown: { out: Uint8ClampedArray; levels: Levels } | undefined;

  constructor(frame: Frame) {
    this.frame = { ...frame };
    ({ behind: this.behind, front: this.front } = drawHouse(frame));
    this.light = new LightGroups(frame, AMBIENT, lampsFor(frame));
    this.moving = new Picture(frame);
    this.spare = new Picture(frame);
  }

  /** Brings `out` up to date. Give the same buffer every time; a new one is drawn completely. */
  paint(still: Still, levels: Levels, out: Uint8ClampedArray): void {
    const before = this.moving;
    const next = this.spare;
    next.colour.fill(-1);
    next.glows.fill(0);
    drawMoving(next, still);
    this.moving = next;
    this.spare = before;
    const layers = [this.behind, next, this.front];
    const { light, frame } = this;

    if (this.shown?.out !== out) {
      light.combine(levels);
      develop(layers, light.map, out);
    } else {
      const old = this.shown.levels;
      const areas = [
        ...GROUPS.filter((g) => old.lamps[g] !== levels.lamps[g]).map((g) => light.lampArea(g)),
        ...INDOORS.filter((r) => old.ambient[r] !== levels.ambient[r]).map((r) =>
          light.roomArea(r),
        ),
      ];
      // First all the light, then the pixels: the areas may overlap.
      for (const area of areas) light.combine(levels, area);
      for (const area of areas) develop(layers, light.map, out, area);
      // Row by row, from the first to the last pixel that moved.
      for (let y = 0; y < frame.height; y++) {
        let first = -1;
        let last = -1;
        for (let x = 0, i = y * frame.width; x < frame.width; x++, i++) {
          if (next.colour[i] === before.colour[i] && next.glows[i] === before.glows[i]) continue;
          if (first < 0) first = x;
          last = x;
        }
        if (first < 0) continue;
        const row = { left: frame.left + first, top: frame.top + y, width: last - first + 1 };
        develop(layers, light.map, out, { ...row, height: 1 });
      }
    }
    this.shown = { out, levels };
  }
}
