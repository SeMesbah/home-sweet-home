import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  type Scene,
} from 'three';
import { seededRandom } from '../../core/random';
import { KETTLE_STAND, TEA_TABLE } from '../life/places';
import { Blocks } from './blocks';
import { HALL, WINDOWS, archTop } from './build';
import { kettle } from './figures';

const DROPS = 130;
const FALL = 1.8;

/** Slow rain between the window bars and the sky. The wall hides it everywhere else. */
export function rain(scene: Scene): (shown: boolean, time: number) => void {
  const random = seededRandom(13);
  const drops = Array.from({ length: DROPS }, (_, i) => {
    const window = WINDOWS[i % 2 ? 0 : 1 + ((i >> 1) % 2)] as (typeof WINDOWS)[number];
    const x = window.x + (random() * 2 - 1) * window.halfWidth * 0.95;
    const top = archTop(window.halfWidth, window.straightTop, x - window.x);
    return { x, top, bottom: window.sill, start: random() * 10 };
  });
  const positions = new BufferAttribute(new Float32Array(DROPS * 6), 3);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', positions);
  const lines = new LineSegments(
    geometry,
    new LineBasicMaterial({ color: '#eaf4ff', transparent: true, opacity: 0.9 }),
  );
  lines.frustumCulled = false;
  scene.add(lines);
  const z = HALL.back - 0.38;
  return (shown, time) => {
    lines.visible = shown;
    if (!shown) return;
    drops.forEach((d, i) => {
      const height = d.top - d.bottom;
      const y = d.top - ((d.start + time * FALL) % height);
      positions.setXYZ(i * 2, d.x, y, z);
      positions.setXYZ(i * 2 + 1, d.x + 0.03, Math.min(d.top, y + 0.28), z);
    });
    positions.needsUpdate = true;
  };
}

const PUFFS = 4;

/** A small wisp of steam rising from one point. */
function steam(scene: Scene, x: number, y: number, z: number) {
  const box = new BoxGeometry(0.1, 0.1, 0.1);
  const puffs = Array.from({ length: PUFFS }, () => {
    const material = new MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      depthWrite: false,
    });
    const mesh = new Mesh(box, material);
    scene.add(mesh);
    return mesh;
  });
  return (on: boolean, time: number) => {
    puffs.forEach((mesh, i) => {
      mesh.visible = on;
      const age = (time * 0.3 + i / PUFFS) % 1;
      mesh.position.set(x + Math.sin(age * 6 + i) * 0.09, y + age * 0.95, z);
      mesh.scale.setScalar(0.7 + age);
      mesh.material.opacity = 0.75 * (1 - age);
    });
  };
}

/** Something that is only there while it is being used. It moves in and out, so it casts no shadow. */
function sometimes(scene: Scene, build: (b: Blocks) => void): Mesh {
  const blocks = new Blocks();
  build(blocks);
  const mesh = blocks.mesh();
  mesh.castShadow = false;
  scene.add(mesh);
  return mesh;
}

export interface Props {
  kettle: boolean;
  brewing: boolean;
  board: boolean;
  openBook: boolean;
}

/** The kettle and coffee steam, the board game and the book the cat likes to sit on. */
export function things(scene: Scene): (shown: Props, time: number) => void {
  const { x, z, height } = KETTLE_STAND;
  const pot = sometimes(scene, (b) => b.at(x + 0.18, height, z, 0, () => kettle(b, 0, 0, 0)));
  const { top } = TEA_TABLE;
  const board = sometimes(scene, (b) => {
    b.box('#e8d6b0', -0.12, top, 0.58, 0.62, 0.05, 0.4);
    for (let i = 0; i < 6; i++)
      b.box(
        i % 2 ? '#2a1d18' : '#f4f4f4',
        -0.34 + i * 0.09,
        top + 0.05,
        0.5 + (i % 3) * 0.08,
        0.06,
        0.09,
        0.06,
      );
  });
  const openBook = sometimes(scene, (b) => {
    b.box('#3d6a9a', -0.3, top, 0.45, 0.56, 0.03, 0.4);
    for (const s of [-1, 1]) b.box('#fff6de', -0.3 + s * 0.13, top + 0.03, 0.45, 0.24, 0.02, 0.35);
  });
  const boiling = steam(scene, x + 0.42, height + 0.28, z);
  const brewing = steam(scene, x - 0.26, height + 0.34, z - 0.08);
  return (shown, time) => {
    pot.visible = shown.kettle;
    board.visible = shown.board;
    openBook.visible = shown.openBook;
    boiling(shown.kettle, time);
    brewing(shown.brewing, time);
  };
}
