// Both in one picture: drawPair from the contract. x is the middle between them; SPREAD says where each stands, so nobody jumps.
import { drawPerson as drawMoving } from './people-move.mjs';
import { ARMS, BODIES, HEADS, LEGS, WALK_LEGS } from './people-parts.mjs';
import { MUG, part } from './doing-parts.mjs';
import { SIDE, face, layer, put, slide, upper } from './people-doing.mjs';
import { AROUND, DANCE, GIVE, HUG, LEAN_ON } from './together-parts.mjs';

export const SPREAD = {
  dance: { her: -8, him: 8 }, handOver: { her: -11, him: 11 }, hug: { her: -6, him: 6 },
  stargaze: { her: -8, him: 7 }, playGame: { her: -10, him: 10 },
};
const all = (p, who, x, feetY, layers, left = false) => { for (const each of layers) if (each) put(p, who, x, feetY, each, left); };

/** Four pictures of a slow sway: together, to his side, together, to her side. */
function dance(p, x, feetY, step) {
  const s = step % 4, sway = [0, 1, 0, -1][s], up = s % 2 ? -1 : 0, shut = s !== 0;
  const legs = (who, n) => layer(s % 2 ? WALK_LEGS[who][n] : LEGS[who].right, 'flat');
  const [a, b] = [x + SPREAD.dance.her, x + SPREAD.dance.him];
  const hair = slide(HEADS.her.right, (j) => (j < 12 ? 0 : -sway * (j < 17 ? 1 : 2)) * (s % 2));
  all(p, 'him', b, feetY, [legs('him', s === 1 ? 1 : 3), upper('him', -sway, up, 10), layer(HEADS.him.right, 'head', -sway, up), shut && face('him', -sway, up, true)[1]], true);
  all(p, 'her', a, feetY, [
    legs('her', s === 1 ? 3 : 1), layer(slide(BODIES.her.right, (j) => (j > 7 ? -sway : 0)), 'body', sway, up),
    layer(hair, 'head', sway, up), shut && face('her', sway, up, true)[1], layer(DANCE.her.far, 'body', sway, up),
  ]);
  all(p, 'him', b, feetY, [layer(DANCE.him.far, 'flat', -sway, up), layer(DANCE.him.near, 'body', -sway, up)], true);
  all(p, 'her', a, feetY, [layer(DANCE.her.near, 'body', sway, up)]);
}

/** 0: he holds it out, she reaches for it. 1: both hold it, she closes her eyes and smells the tea. */
function handOver(p, x, feetY, step) {
  const near = step % 2, side = (who, shut, dx) => [layer(LEGS[who].right, 'flat'), upper(who, 0, 0, 10), ...face(who, 0, 0, shut), layer(GIVE[who], 'body', dx)];
  all(p, 'him', x + SPREAD.handOver.him, feetY, side('him', false, 0), true);
  all(p, 'her', x + SPREAD.handOver.her, feetY, [layer(part([18, 19], MUG.her), 'thing'), ...side('her', near, near ? 0 : -2)]);
}

/** She is seen from behind, he looks over her shoulder, his arms are on her back. 1: breathed in. */
function hug(p, x, feetY, step) {
  const up = -(step % 2), [a, b] = [x + SPREAD.hug.her, x + SPREAD.hug.him];
  all(p, 'him', b, feetY, [
    layer(LEGS.him.front, 'flat'), layer(BODIES.him.front, 'flat'), layer(BODIES.him.front, 'flat', 0, up), layer(part([15, 19], ['kkko', 'kkko', 'kkxo']), 'flat', 0, up),
    layer(HEADS.him.front, 'flat', 0, up), layer(part([5, 11], ['.ss....ss.', 'ess....sse', '.ee....ee.']), 'flat', 0, up),
  ]);
  all(p, 'her', a, feetY, [
    layer(LEGS.her.back, 'flat'), layer(BODIES.her.back, 'flat'), layer(BODIES.her.back, 'flat', 0, up), layer(part([2, 18], ['.oo', 'oYy', 'oYy', 'oYy', 'oYy', 'oo.']), 'flat', 0, up),
    layer(slide(HEADS.her.back, (j) => (j < 8 ? 1 : 0)), 'flat', 0, up),
  ]);
  all(p, 'him', b, feetY, [layer(HUG.under, 'flat', 0, up), layer(HUG.over, 'flat', 0, up)]);
}

/** Seen from behind: her head on his shoulder, his arm around her. */
function stargaze(p, x, feetY) {
  const [a, b] = [x + SPREAD.stargaze.her, x + SPREAD.stargaze.him];
  drawMoving(p, 'him', b, feetY, { facing: 'back' });
  all(p, 'her', a, feetY, [
    layer(LEGS.her.back, 'flat'), layer(BODIES.her.back, 'flat'), layer(ARMS.her.backLeft, 'flat'), layer(ARMS.her.backRight, 'flat'),
    layer(slide(HEADS.her.back, (j) => Math.max(0, 3 - Math.floor(j / 5))), 'flat', 0, 2),
  ]);
  all(p, 'him', b, feetY, [layer(AROUND, 'flat')]);
}

/** He sits at the keyboard, she bends towards the screen with a hand on his shoulder. */
function playGame(p, x, feetY, step) {
  const s = step % 2, a = x + SPREAD.playGame.her;
  all(p, 'him', x + SPREAD.playGame.him, feetY, SIDE.type({ who: 'him', step, blink: false }));
  all(p, 'her', a, feetY, [
    layer(LEGS.her.right, 'flat'), layer(slide(BODIES.her.right, (j) => Math.max(0, 3 - Math.floor(j / 3))), 'body', 0, 2),
    ...face('her', 4, 3 + s, false), layer(LEAN_ON.her, 'body', 0, 2),
  ]);
}

const PAIRS = { dance, handOver, hug, stargaze, playGame };
export function drawPair(p, x, feetY, { pose, step = 0 }) {
  PAIRS[pose](p, x, feetY, step);
}
