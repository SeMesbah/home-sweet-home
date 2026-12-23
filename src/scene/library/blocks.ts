import {
  BoxGeometry,
  BufferAttribute,
  Color,
  Matrix4,
  Mesh,
  MeshLambertMaterial,
  type Material,
  type BufferGeometry,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Collects coloured boxes and joins them into one mesh, so thousands of blocks cost one draw call. */
export class Blocks {
  private readonly parts: BufferGeometry[] = [];
  private place = new Matrix4();

  /** x and z are the centre, y is the bottom. */
  box(
    color: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    turn = 0,
    tilt = 0,
  ): this {
    const geometry = new BoxGeometry(w, h, d);
    geometry.deleteAttribute('uv');
    const local = new Matrix4().makeRotationY(turn);
    if (tilt) local.multiply(new Matrix4().makeRotationX(tilt));
    local.setPosition(x, y + h / 2, z);
    geometry.applyMatrix4(local.premultiply(this.place));
    const { r, g, b } = new Color(color);
    const count = geometry.getAttribute('position').count;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) colors.set([r, g, b], i * 3);
    geometry.setAttribute('color', new BufferAttribute(colors, 3));
    this.parts.push(geometry);
    return this;
  }

  /** Everything built inside is moved to x, y, z and turned around the vertical axis. */
  at(x: number, y: number, z: number, turn: number, build: () => void): this {
    const before = this.place;
    this.place = before.clone().multiply(new Matrix4().makeRotationY(turn).setPosition(x, y, z));
    build();
    this.place = before;
    return this;
  }

  /** Pass a shared material for things that move: they cast no shadow, as shadows are drawn only once. */
  mesh(shared?: Material): Mesh {
    const joined = mergeGeometries(this.parts);
    for (const part of this.parts) part.dispose();
    this.parts.length = 0;
    const mesh = new Mesh(joined, shared ?? new MeshLambertMaterial({ vertexColors: true }));
    mesh.castShadow = !shared;
    mesh.receiveShadow = true;
    return mesh;
  }
}
