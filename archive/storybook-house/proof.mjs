// Proof that people of 16 x 36 fit: plain silhouettes in every room, doorway, on every ladder, the stair and the balcony.
import { atticCeil, DOORS, LADDERS, ROOMS, STAIR } from './base.mjs';
import { stairX } from './stair.mjs';
export const PERSON = { w: 16, h: 36 };
const mid = (a, b) => Math.round((a + b) / 2);
export const STANDS = [
  ...[[56, 'kitchen'], [93, 'kitchen'], [56, 'music'], [88, 'music'], [160, 'hall'], [198, 'hall'], [232, 'hall'], [262, 'hall'], [310, 'hall'], [376, 'computer'], [404, 'computer'], [366, 'balcony'], [394, 'balcony'], [436, 'balcony'], [190, 'attic'], [215, 'attic'], [245, 'attic'], [270, 'attic']].map(([x, room]) => ({ x, y: ROOMS[room].feet, room, what: 'floor' })),
  ...DOORS.map((d) => ({ x: mid(d.x0, d.x1 - 1), y: d.feet, room: `${d.from} - ${d.to}`, what: 'doorway' })),
  ...Object.values(LADDERS).map((l) => ({ x: l.x + (l.w >> 1), y: mid(l.y0, l.y1), room: `${l.from} - ${l.to}`, what: 'ladder' })),
  { x: Math.round(stairX(mid(STAIR.y0, STAIR.y1))), y: mid(STAIR.y0, STAIR.y1), room: 'hall - attic', what: 'stair' },
  { x: Math.round(stairX(STAIR.y1)), y: STAIR.y1, room: 'hall - attic', what: 'top of the stair' },
];
/** Free height above the head of somebody who stands at x in this room. */
export function headroom(x, room) { let top = ROOMS[room].ceil; if (room === 'attic') for (let i = x - 8; i < x + 8; i++) top = Math.max(top, atticCeil(i)); return ROOMS[room].feet - top; }
export function drawProof(p) {
  const colours = ['#ff4fd8', '#4fffe0', '#fff04f'];
  p.glowing(() => STANDS.forEach(({ x, y, what }, i) => { const c = colours[what === 'floor' ? 0 : what === 'doorway' ? 1 : 2], l = x - PERSON.w / 2; p.rect(l, y - PERSON.h, PERSON.w, PERSON.h, c); p.frame(l, y - PERSON.h, PERSON.w, PERSON.h, '#101010'); }));
}
