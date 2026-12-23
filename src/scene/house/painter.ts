/**
 * Draws the house for one frame into RGBA pixels, and afterwards only what has changed.
 * No browser code.
 */

import { drawCatPose } from '../figures/cat';
import { drawAlone, drawPose, drawPoseSteam, drawSteam, drawWisp } from '../figures/poses';
import { CAT_STAND_INS, PAIR_STAND_INS, PERSON_STAND_INS } from '../figures/stand-ins';
import { drawPerson, type PersonLook } from '../figures/walk';
import type { CupPicture, LifePicture, PersonPicture, Who } from '../life/picture';
import type { Flames } from '../life/rhythms';
import { develop } from '../pixels/light';
import { Picture, type Frame } from '../pixels/picture';
import { drawEmbers, drawFire } from './fireplace';
import { AMBIENT, drawHouse } from './house';
import { GROUPS, INDOORS, LightGroups, type Levels } from './lighting';
import { lampsFor, SOFA } from './map';
import { drawTableMugs } from './sofa';

export { Fade, lightFor } from './lighting';

/** Where the kettle's spout is, with room for its steam above. */
const KETTLE = { x: 82, y: 122 };

function steam(p: Picture, { x, y, heat }: CupPicture, loop: number): void {
  if (heat === 2) drawSteam(p, x, y, loop);
  else if (heat === 1) drawWisp(p, x, y, loop);
}

function drawTable(p: Picture, { cups, loop }: LifePicture): void {
  const standing = cups.filter((cup) => cup.where === 'table');
  const has = (who: Who) => standing.some((cup) => cup.who === who);
  drawTableMugs(p, { hers: has('her'), his: has('him') });
  for (const cup of standing) steam(p, cup, loop);
}

function drawTheCat(p: Picture, { cat }: LifePicture): void {
  const x = Math.round(cat.x);
  const y = Math.round(cat.feetY);
  drawCatPose(p, x, y, CAT_STAND_INS[cat.pose], {
    breath: cat.step === 1,
    tail: cat.step % 2 ? 1 : 0,
  });
}

function drawOne(p: Picture, who: Who, person: PersonPicture): void {
  const { pose, facing, step, hold, blink } = person;
  const standIn = PERSON_STAND_INS[pose];
  if (standIn === 'sofa') {
    drawAlone(p, SOFA.x, SOFA.seat, who, pose === 'sofaDrink', blink);
    return;
  }
  const drawn = (standIn ?? pose) as NonNullable<PersonLook['pose']>;
  const x = Math.round(person.x);
  drawPerson(p, who, x, Math.round(person.feetY), { pose: drawn, facing, step, hold, blink });
}

/** The two: as one picture on the sofa or as a pair, else each alone, the one further back first. */
function drawCouple(p: Picture, life: LifePicture): void {
  const { her, him, pair, sofa, cups } = life;
  if (sofa) {
    drawPose(p, SOFA.x, SOFA.seat, sofa.pose, sofa);
    return;
  }
  const standIn = pair && PAIR_STAND_INS[pair.pose];
  if (pair && standIn) {
    const holds = (who: Who) => cups.some((cup) => cup.who === who && cup.where === 'hand');
    (['her', 'him'] as const).forEach((who, i) => {
      const x = Math.round(pair.x) + (i ? standIn.apart : -standIn.apart);
      const hold = holds(who) ? 'mug' : 'nothing';
      drawPerson(p, who, x, pair.feetY, { facing: standIn.facing[i] ?? 'front', hold });
    });
    return;
  }
  const seated = ({ pose }: PersonPicture) => PERSON_STAND_INS[pose] === 'sofa';
  const depth = (person: PersonPicture) => (seated(person) ? 0 : person.feetY);
  const two = [
    ['her', her],
    ['him', him],
  ] as const;
  for (const [who, person] of [...two].sort((a, b) => depth(a[1]) - depth(b[1]))) {
    drawOne(p, who, person);
  }
}

/** Steam over the mugs that someone holds. */
function drawHeldSteam(p: Picture, { cups, sofa, loop }: LifePicture): void {
  for (const cup of cups) {
    if (cup.where === 'table' || !cup.heat) continue;
    // On the sofa only where the pose leaves room beside the faces.
    if (sofa) drawPoseSteam(p, SOFA.x, SOFA.seat, sofa.pose, cup.who, loop);
    else drawWisp(p, cup.x, cup.y, loop);
  }
}

/** Everything that can change: the fire, the mugs and their steam, the cat and the two. */
export function drawMoving(p: Picture, life: LifePicture, flames: Flames): void {
  if (flames.low) drawEmbers(p);
  else drawFire(p, flames.step);
  drawTable(p, life);
  drawTheCat(p, life);
  drawCouple(p, life);
  drawHeldSteam(p, life);
  if (life.kettle.boiling) drawSteam(p, KETTLE.x, KETTLE.y, life.loop);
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
  paint(life: LifePicture, flames: Flames, levels: Levels, out: Uint8ClampedArray): void {
    const before = this.moving;
    const next = this.spare;
    next.colour.fill(-1);
    next.glows.fill(0);
    drawMoving(next, life, flames);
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
