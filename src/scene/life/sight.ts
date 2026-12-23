/** Whether something cat-sized can be seen: inside the picture and not behind the furniture. */
import { ARMCHAIRS, CAMERA, SOFA, TEA_TABLE } from './places';

interface Box {
  x: number;
  z: number;
  turn: number;
  /** From and to, across, up and towards the viewer, around x and z. */
  across: [number, number];
  up: [number, number];
  deep: [number, number];
}

const box = (
  x: number,
  z: number,
  across: [number, number],
  up: [number, number],
  deep: [number, number],
  turn = 0,
): Box => ({ x, z, turn, across, up, deep });

/** The solid parts of what stands in the middle of the room. */
const IN_THE_WAY: readonly Box[] = [
  ...Object.values(ARMCHAIRS).flatMap(({ x, z, turn }) => [
    box(x, z, [-0.75, 0.75], [0.2, 0.78], [-0.65, 0.65], turn),
    box(x, z, [-0.75, 0.75], [0.5, 2], [-0.72, -0.44], turn),
    box(x, z, [-0.82, -0.54], [0.5, 1.06], [-0.56, 0.64], turn),
    box(x, z, [0.54, 0.82], [0.5, 1.06], [-0.56, 0.64], turn),
  ]),
  box(SOFA.x, SOFA.z, [-SOFA.halfWidth, SOFA.halfWidth], [0.12, SOFA.seat], [-0.36, 0.36]),
  box(SOFA.x, SOFA.z, [-SOFA.halfWidth, SOFA.halfWidth], [0.2, 1.05], [-0.43, -0.25]),
  box(TEA_TABLE.x, TEA_TABLE.z, [-0.65, 0.65], [0.5, TEA_TABLE.top + 0.1], [-0.45, 0.45]),
];

/** Whether the straight line from the eye to a point passes through a box. */
function hides(b: Box, x: number, y: number, z: number): boolean {
  const local = (px: number, pz: number) => ({
    across: (px - b.x) * Math.cos(b.turn) - (pz - b.z) * Math.sin(b.turn),
    deep: (px - b.x) * Math.sin(b.turn) + (pz - b.z) * Math.cos(b.turn),
  });
  const eye = local(CAMERA.x, CAMERA.z);
  const end = local(x, z);
  let near = 0;
  let far = 1;
  for (const [start, stop, [from, to]] of [
    [eye.across, end.across, b.across],
    [CAMERA.y, y, b.up],
    [eye.deep, end.deep, b.deep],
  ] as const) {
    const way = stop - start || 1e-9;
    const [a, c] = [(from - start) / way, (to - start) / way];
    near = Math.max(near, Math.min(a, c));
    far = Math.min(far, Math.max(a, c));
  }
  return near < far;
}

function inPicture(x: number, y: number, z: number): boolean {
  const forward = {
    x: CAMERA.at.x - CAMERA.x,
    y: CAMERA.at.y - CAMERA.y,
    z: CAMERA.at.z - CAMERA.z,
  };
  const flat = Math.hypot(forward.x, forward.z);
  const length = Math.hypot(flat, forward.y);
  const d = { x: x - CAMERA.x, y: y - CAMERA.y, z: z - CAMERA.z };
  const ahead = (d.x * forward.x + d.y * forward.y + d.z * forward.z) / length;
  const right = (d.z * -forward.x + d.x * forward.z) / -flat;
  const level = (d.x * forward.x + d.z * forward.z) / flat;
  const above = (d.y * flat - level * forward.y) / length;
  const half = Math.tan((CAMERA.fov * Math.PI) / 360) * ahead;
  return Math.abs(right) < half * (16 / 9) && Math.abs(above) < half;
}

/** `y` is what the cat rests on. Its back or its head is enough to find it by. */
export function inSight(x: number, y: number, z: number): boolean {
  return [0.22, 0.42].some(
    (up) => inPicture(x, y + up, z) && !IN_THE_WAY.some((b) => hides(b, x, y + up, z)),
  );
}
