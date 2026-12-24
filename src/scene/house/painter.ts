/**
 * Draws the house for one frame into RGBA pixels, and afterwards only what has changed.
 * No browser code.
 */

import { drawSnore } from '../figures/cat';
import { drawCat } from '../figures/cat/draw';
import { HER, HIM } from '../figures/people';
import { drawPose } from '../figures/poses';
import { drawOnSofa } from '../figures/sofa-one';
import { drawPair } from '../figures/together';
import { drawPerson, type PersonLook } from '../figures/walk';
import type { CupPicture, LifePicture, PersonPicture, Who } from '../life/picture';
import type { Flames } from '../life/rhythms';
import { develop } from '../pixels/light';
import type { Outside } from '../mood';
import { GLOW, Picture, type Frame } from '../pixels/picture';
import { drawCatCorner, drawFishSign } from './cat-corner';
import { drawBiscuitTray, drawBoardGame, drawCatCushion, drawTableMugs } from './coffee-table';
import { drawEmbers, drawFire } from './fireplace';
import { Falling } from './falling';
import { HOLES } from './frame';
import { AMBIENT, drawHouse } from './house';
import { GROUPS, INDOORS, LightGroups, type Levels } from './lighting';
import { CLEAR_NIGHT, lookFor, type Look } from './look';
import { lampsFor, SOFA } from './map';
import { drawHotSteam, STEAM_AT, steamInHand } from './steam';
import { drawClouds } from './wide/open-sky';
import { drawKettle, drawNotes, drawRecord, drawScreen, drawShootingStar } from './things';

export { Fade, lightFor } from './lighting';

type Place = { x: number; y: number; lean: number };

/** Skin, blush, eyes and mouth of the two. */
const FACE = new Set(
  [HER, HIM].flatMap(({ palette }) => [...'lsSbmegwa'].flatMap((key) => palette[key] ?? [])),
);

/**
 * Whatever `draw` paints within reach of a mug goes behind faces. A place for steam is safe for the
 * one who holds the mug, but the other one may stand right beside it.
 */
function behindFaces(p: Picture, { x, y }: Place, draw: () => void): void {
  const { left, top, width, height } = p.frame;
  const kept: [number, number, number][] = [];
  for (let j = Math.max(top, y - 16); j < Math.min(top + height, y); j++) {
    for (let i = Math.max(left, x - 12); i < Math.min(left + width, x + 12); i++) {
      const at = (j - top) * width + i - left;
      const colour = p.colour[at] ?? -1;
      if (FACE.has(colour)) kept.push([at, colour, p.glows[at] ?? 0]);
    }
  }
  draw();
  for (const [at, colour, glows] of kept) {
    p.colour[at] = colour;
    p.glows[at] = glows;
  }
}

/** Steam over one mug, if it is still warm enough to have any. */
function steam(p: Picture, cup: CupPicture | undefined, at: Place, loop: number): void {
  const heat = cup?.heat;
  if (heat) behindFaces(p, at, () => drawHotSteam(p, at.x, at.y, loop, heat, at.lean));
}

const cupOf = ({ cups }: LifePicture, who: Who, where: CupPicture['where']) =>
  cups.find((cup) => cup.who === who && cup.where === where);

/** The kettle, the record and the old computer. */
function drawThings(p: Picture, { kettle, music, screen, loop }: LifePicture): void {
  drawFishSign(p);
  drawKettle(p, { ...kettle, step: loop });
  drawRecord(p, music ? loop : 0);
  if (music) drawNotes(p, loop);
  // only the game moves; the cursor of the picture in focus stays as it is
  drawScreen(p, screen, screen === 'game' ? loop : 0);
}

/**
 * What is on the coffee table behind the walkers: a game or biscuits, or the mugs with their steam.
 * The cat's cushion makes room for the game.
 */
function drawTable(p: Picture, life: LifePicture): void {
  const { table } = life;
  if (table?.what === 'game') drawBoardGame(p, table.step);
  else drawCatCushion(p);
  if (table?.what === 'biscuits') drawBiscuitTray(p);
  const hers = cupOf(life, 'her', 'table');
  const his = cupOf(life, 'him', 'table');
  drawTableMugs(p, { hers: !!hers, his: !!his });
  steam(p, hers, STEAM_AT.tableHers, life.loop);
  steam(p, his, STEAM_AT.tableHis, life.loop);
}

/** A climber this far beside an opening cannot reach its floor. */
const NEAR = 30;

/**
 * Whoever climbs through a floor is behind it: above it they are seen whole, at its height only in
 * the opening, and whole again below.
 */
function throughFloor(p: Picture, x: number, draw: () => void): void {
  const hole = HOLES.find(({ left, right }) => Math.abs(x - (left + right) / 2) < NEAR);
  if (!hole) {
    draw();
    return;
  }
  const { left, right, top, bottom } = hole;
  p.clipped({ bottom: top }, draw);
  p.clipped({ left, right, top, bottom }, draw);
  p.clipped({ top: bottom }, draw);
}

/** The cat, and its bowls in front of it: their rims hide its chin. */
function drawTheCat(p: Picture, { cat, catFood }: LifePicture): void {
  const x = Math.round(cat.x);
  const y = Math.round(cat.feetY);
  const climbs = cat.pose === 'climb' || cat.pose === 'climbOver';
  const draw = () => drawCat(p, x, y, cat);
  p.glowing(() => (climbs ? throughFloor(p, x, draw) : draw()), 'figure');
  if (cat.pose === 'sleep') drawSnore(p, x, y);
  drawCatCorner(p, { food: catFood });
}

/** Where the tea runs into the mug: its steam leans aside, so that one sees the tea. */
const POURING = { x: 76, y: 129, lean: -4 };

/** The "z" over the head of a sleeper, as x and y for drawSnore. Never over a face. */
const SNORE_AT = {
  her: { x: SOFA.x - 19, y: SOFA.seat - 5 },
  him: { x: SOFA.x + 15, y: SOFA.seat - 5 },
};
const snore = (p: Picture, who: Who) => drawSnore(p, SNORE_AT[who].x, SNORE_AT[who].y);

/** Someone who is not on the sofa, and the steam of the mug they hold or pour into. */
function drawStanding(p: Picture, life: LifePicture, who: Who, person: PersonPicture): void {
  const { pose, facing, hold } = person;
  const x = Math.round(person.x);
  const feetY = Math.round(person.feetY);
  // those on the sofa never come here
  const look = person as PersonPicture & PersonLook;
  const draw = () => drawPerson(p, who, x, feetY, look);
  if (pose === 'climb') {
    throughFloor(p, x, draw);
    return;
  }
  draw();
  if (pose === 'pour' && hold === 'teapot') {
    drawHotSteam(p, POURING.x, POURING.y, life.loop, 1, POURING.lean);
  }
  // from behind, the body hides the mug
  if (hold !== 'mug' || facing === 'back') return;
  steam(p, cupOf(life, who, 'hand'), steamInHand(who, facing, x, feetY), life.loop);
}

function drawOne(p: Picture, life: LifePicture, who: Who, person: PersonPicture): void {
  const { pose, blink, turn, sip, asleep } = person;
  if (pose !== 'sofaRead' && pose !== 'sofaDrink') {
    drawStanding(p, life, who, person);
    return;
  }
  drawOnSofa(p, who, Math.round(person.x), SOFA.seat, {
    pose,
    blink: blink || asleep === true,
    turn: turn ?? 0,
    sip: sip ?? false,
  });
  if (asleep) snore(p, who);
  // alone, the mug is held where the two hold theirs
  const at = who === 'her' ? STEAM_AT.idleHer : STEAM_AT.restHis;
  steam(p, cupOf(life, who, 'sofa'), at, life.loop);
}

/** The two on the sofa, with the steam of the mugs they hold. */
function drawSofaScene(p: Picture, life: LifePicture, sofa: NonNullable<LifePicture['sofa']>) {
  drawPose(p, SOFA.x, SOFA.seat, sofa.pose, sofa);
  if (sofa.asleepHer) snore(p, 'her');
  if (sofa.asleepHim) snore(p, 'him');
  if (sofa.pose === 'idle') steam(p, cupOf(life, 'her', 'sofa'), STEAM_AT.idleHer, life.loop);
  if (sofa.pose === 'rest') {
    steam(p, cupOf(life, 'her', 'sofa'), STEAM_AT.restHer, life.loop);
    steam(p, cupOf(life, 'him', 'sofa'), STEAM_AT.restHis, life.loop);
  }
}

/** The mug that changes hands is held this far above the floor. */
const HANDED = 17;

/** The two: as one picture on the sofa or as a pair, else each alone, the one further back first. */
function drawCouple(p: Picture, life: LifePicture): void {
  const { her, him, pair, sofa } = life;
  if (sofa) {
    drawSofaScene(p, life, sofa);
    return;
  }
  if (pair) {
    drawPair(p, Math.round(pair.x), Math.round(pair.feetY), pair);
    if (pair.pose === 'handOver') {
      const at = { x: Math.round(pair.x), y: Math.round(pair.feetY) - HANDED, lean: 0 };
      for (const who of ['her', 'him'] as const) steam(p, cupOf(life, who, 'hand'), at, life.loop);
    }
    return;
  }
  const seated = ({ pose }: PersonPicture) => pose === 'sofaRead' || pose === 'sofaDrink';
  const depth = (person: PersonPicture) => (seated(person) ? 0 : person.feetY);
  const two = [
    ['her', her],
    ['him', him],
  ] as const;
  for (const [who, person] of [...two].sort((a, b) => depth(a[1]) - depth(b[1]))) {
    drawOne(p, life, who, person);
  }
}

/** Everything that can change, back to front. */
export function drawMoving(p: Picture, life: LifePicture, flames: Flames): void {
  if (flames.low) drawEmbers(p);
  else drawFire(p, flames.step);
  if (life.star !== undefined) drawShootingStar(p, life.star);
  drawThings(p, life);
  drawTable(p, life);
  drawTheCat(p, life);
  p.glowing(() => drawCouple(p, life), 'figure');
}

export class Painter {
  private readonly frame: Frame;
  private readonly behind: Picture;
  private readonly front: Picture;
  private readonly light: LightGroups;
  private readonly look: Look;
  private readonly falling: Falling | undefined;
  /** The clouds in the open sky, and where they were before. */
  private clouds: Picture;
  private sparePlane: Picture;
  private drift: number | undefined;
  private moving: Picture;
  private spare: Picture;
  /** What `out` holds now. */
  private shown: { out: Uint8ClampedArray; levels: Levels } | undefined;

  constructor(frame: Frame, outside: Outside = CLEAR_NIGHT) {
    this.frame = { ...frame };
    const look = lookFor(outside);
    this.look = look;
    ({ behind: this.behind, front: this.front } = drawHouse(frame, { outside }));
    const { light } = look;
    const lamps = lampsFor(frame, look);
    this.light = new LightGroups(
      frame,
      look.night ? AMBIENT : light.house,
      lamps,
      look.night ? { outdoors: AMBIENT, earth: AMBIENT } : light,
    );
    this.clouds = new Picture(frame);
    this.sparePlane = new Picture(frame);
    if (outside.weather !== 'clear') {
      this.falling = new Falling(frame, outside, this.behind, this.front);
    }
    this.moving = new Picture(frame);
    this.spare = new Picture(frame);
  }

  /** Rain or snow over a finished picture of this painter. `out` is not the buffer of `paint`. */
  fall(out: Uint8ClampedArray, fallen: number, count: number, share: number): void {
    this.falling?.draw(out, this.moving, fallen, count, share);
  }

  /** Moves the clouds to `drift`; says whether they have moved. */
  private moveClouds(drift: number): boolean {
    if (!this.look.clouds || this.drift === drift) return false;
    this.drift = drift;
    const next = this.sparePlane;
    next.colour.fill(-1);
    next.glowing(() => drawClouds(next, this.look, drift), 'sky');
    const { glows } = this.behind;
    for (let i = 0; i < glows.length; i++) if (glows[i] !== GLOW.sky) next.colour[i] = -1;
    this.sparePlane = this.clouds;
    this.clouds = next;
    return true;
  }

  /**
   * Brings `out` up to date. Give the same buffer every time; a new one is drawn completely.
   * `drift`: how many pixels the clouds have moved.
   */
  paint(
    life: LifePicture,
    flames: Flames,
    levels: Levels,
    out: Uint8ClampedArray,
    drift = 0,
  ): void {
    const before = this.moving;
    const next = this.spare;
    next.colour.fill(-1);
    next.glows.fill(0);
    drawMoving(next, life, flames);
    this.moving = next;
    this.spare = before;
    const cloudsMoved = this.moveClouds(drift);
    const layers = this.look.clouds
      ? [this.behind, this.clouds, next, this.front]
      : [this.behind, next, this.front];
    const { light, frame } = this;

    if (this.shown?.out !== out) {
      light.combine(levels);
      develop(layers, light.map, out);
    } else {
      const old = this.shown.levels;
      const some = [
        ...GROUPS.filter((g) => old.lamps[g] !== levels.lamps[g]).map((g) => light.lampArea(g)),
        ...INDOORS.filter((r) => old.ambient[r] !== levels.ambient[r]).map((r) =>
          light.roomArea(r),
        ),
      ];
      // when it gets late the whole house changes
      const areas = old.late === levels.late ? some : [frame];
      // First all the light, then the pixels: the areas may overlap.
      for (const area of areas) light.combine(levels, area);
      for (const area of areas) develop(layers, light.map, out, area);
      if (cloudsMoved) this.developClouds(layers, out);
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

  /** Every stretch of a row where the clouds are not what they were. */
  private developClouds(layers: readonly Picture[], out: Uint8ClampedArray): void {
    const { frame, light, clouds, sparePlane } = this;
    const { left, top, width, height } = frame;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const row = y * width;
        if (clouds.colour[row + x] === sparePlane.colour[row + x]) continue;
        const from = x;
        while (x < width && clouds.colour[row + x] !== sparePlane.colour[row + x]) x++;
        develop(layers, light.map, out, {
          ...{ left: left + from, top: top + y },
          ...{ width: x - from, height: 1 },
        });
      }
    }
  }
}
