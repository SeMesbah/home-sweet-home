import {
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  DepthTexture,
  DirectionalLight,
  DoubleSide,
  HalfFloatType,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  NearestFilter,
  NoToneMapping,
  OrthographicCamera,
  PerspectiveCamera,
  PlaneGeometry,
  PointLight,
  Points,
  PointsMaterial,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import { seededRandom } from '../../core/random';
import { ACTORS, type Pose } from '../life/activities';
import { createLife } from '../life/life';
import { CAMERA } from '../life/places';
import { SCENE, type Mood, type SceneState } from '../mood';
import { Blocks } from './blocks';
import { CHANDELIERS, HALL, LAMP, WINDOWS, buildHall, candlesOf } from './build';
import { LOOKS } from './characters';
import { rain, things } from './effects';
import { cat, person } from './figures';
import { pixelFragment, pixelVertex } from './pixelShader';

/** Light for each part of the day: sky colours, sunlight, and how bright the hall is by itself. */
interface Daylight {
  sky: [string, string];
  sun: string;
  sunPower: number;
  ambient: number;
  beam: number;
  stars: boolean;
}

export function daylight(hour: number): Daylight {
  if (hour < 6 || hour >= 20) {
    return {
      sky: ['#10183a', '#2c3f78'],
      sun: '#7f9be0',
      sunPower: 0.7,
      ambient: 0.75,
      beam: 0.05,
      stars: true,
    };
  }
  if (hour < 8 || hour >= 17) {
    return {
      sky: ['#6a5a9a', '#ffb26b'],
      sun: '#ffb067',
      sunPower: 1.7,
      ambient: 0.95,
      beam: 0.1,
      stars: false,
    };
  }
  return {
    sky: ['#6fb0e6', '#dff1f0'],
    sun: '#ffe2ae',
    sunPower: 2.1,
    ambient: 1.25,
    beam: 0.085,
    stars: false,
  };
}

/** How strongly each light burns. Focus belongs to the reading lamp, rest to the fire. */
const GLOW: Record<Mood, { lamp: number; fire: number; candles: number }> = {
  idle: { lamp: 0.5, fire: 0.45, candles: 0.8 },
  focus: { lamp: 1, fire: 0.25, candles: 0.5 },
  rest: { lamp: 0.1, fire: 1, candles: 1 },
};

const FLAMES = 7;
const LIVELY: ReadonlySet<Pose> = new Set(['walk', 'pounce', 'stretch']);

export interface Library {
  canvas: HTMLCanvasElement;
  /** Returns true while something moves enough to need more pictures. */
  draw(state: SceneState, now: number, hour: number): boolean;
}

/** Builds the whole scene once. Throws when the browser has no WebGL. */
export function createLibrary(): Library {
  const canvas = document.createElement('canvas');
  const renderer = new WebGLRenderer({
    canvas,
    antialias: false,
    preserveDrawingBuffer: true,
    powerPreference: 'low-power',
  });
  renderer.setPixelRatio(1);
  renderer.setSize(SCENE.width, SCENE.height, false);
  renderer.toneMapping = NoToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;

  const scene = new Scene();
  const camera = new PerspectiveCamera(CAMERA.fov, SCENE.width / SCENE.height, 0.5, 40);
  camera.position.set(CAMERA.x, CAMERA.y, CAMERA.z);
  camera.lookAt(CAMERA.at.x, CAMERA.at.y, CAMERA.at.z);

  const blocks = new Blocks();
  buildHall(blocks, seededRandom(21));
  scene.add(blocks.mesh());

  const ambient = new HemisphereLight('#ffe9c9', '#5a3a2a', 1);
  const sun = new DirectionalLight('#ffffff', 1);
  sun.position.set(-3, 14, HALL.back - 9);
  sun.target.position.set(1, 0, 1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, {
    left: -11,
    right: 11,
    top: 11,
    bottom: -11,
    near: 1,
    far: 40,
  });
  sun.shadow.bias = -0.002;
  sun.shadow.normalBias = 0.04;
  scene.add(ambient, sun, sun.target);

  const lampLight = new PointLight('#ffc77a', 0, 9, 1.6);
  lampLight.position.set(LAMP.x + 0.5, LAMP.y + 0.1, LAMP.z + 0.9);
  const fireLight = new PointLight('#ff8a3c', 0, 14, 1.4);
  fireLight.position.set(0, 1.2, HALL.back + 2);
  const candleLights = CHANDELIERS.map((c) => {
    const light = new PointLight('#ffcf8a', 0, 13, 1.5);
    light.position.set(c.x, c.y - 0.6, c.z + 0.4);
    return light;
  });
  scene.add(lampLight, fireLight, ...candleLights);

  const glowing = (
    color: string,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
  ) => {
    const mesh = new Mesh(new BoxGeometry(w, h, d), new MeshBasicMaterial({ color }));
    mesh.position.set(x, y, z);
    scene.add(mesh);
    return mesh;
  };
  // A stepped lampshade: narrow at the top, wide at the bottom.
  const shade = [0.42, 0.56, 0.7].map((w, i) =>
    glowing('#ffffff', w, 0.2, w, LAMP.x, LAMP.y + 0.2 - i * 0.2, LAMP.z),
  );
  for (const c of CHANDELIERS) {
    for (const flame of candlesOf(c))
      glowing('#ffe9a8', 0.13, 0.22, 0.13, flame.x, flame.y + 0.31, flame.z);
  }
  const flames = Array.from({ length: FLAMES }, (_, i) => {
    const x = (i - (FLAMES - 1) / 2) * 0.22;
    return {
      outer: glowing('#e8541c', 0.22, 1, 0.2, x, 0, HALL.back + 0.5),
      inner: glowing('#ffb52e', 0.2, 1, 0.22, x, 0, HALL.back + 0.53),
      x,
    };
  });

  // Sky behind the windows, painted on a tiny picture so that it is pixelated as well.
  const skyCanvas = document.createElement('canvas');
  skyCanvas.width = 80;
  skyCanvas.height = 48;
  const skyTexture = new CanvasTexture(skyCanvas);
  skyTexture.magFilter = NearestFilter;
  skyTexture.minFilter = NearestFilter;
  skyTexture.colorSpace = SRGBColorSpace;
  const sky = new Mesh(new PlaneGeometry(10, 6), new MeshBasicMaterial({ map: skyTexture }));
  sky.position.set(0, 7.2, HALL.back - 0.45);
  scene.add(sky);

  const beams = WINDOWS.map((w) => {
    const top = w.straightTop + w.halfWidth * 0.6;
    const lean = { x: 0.24, z: 0.72 };
    const corner = (x: number, y: number, floor: boolean) =>
      floor ? [w.x + x + lean.x * y, 0.02, HALL.back + lean.z * y] : [w.x + x, y, HALL.back];
    const points: number[] = [];
    for (const x of [-0.75, -0.25, 0.25, 0.75].map((n) => n * w.halfWidth)) {
      const [a, b, c, d] = [
        corner(x, top, false),
        corner(x, w.sill, false),
        corner(x, w.sill, true),
        corner(x, top, true),
      ];
      for (const p of [a, b, c, a, c, d]) points.push(...(p as number[]));
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(points), 3));
    const mesh = new Mesh(
      geometry,
      new MeshBasicMaterial({
        transparent: true,
        blending: AdditiveBlending,
        depthWrite: false,
        side: DoubleSide,
      }),
    );
    scene.add(mesh);
    return mesh;
  });

  // Dust in the light, drifting slowly.
  const random = seededRandom(5);
  const dust = Array.from({ length: 36 }, () => ({
    x: random() * 7 - 2.5,
    y: random() * 6 + 0.5,
    z: random() * 6 - 6,
    phase: random() * 100,
  }));
  const dustPositions = new BufferAttribute(new Float32Array(dust.length * 3), 3);
  const dustGeometry = new BufferGeometry();
  dustGeometry.setAttribute('position', dustPositions);
  const dustPoints = new Points(
    dustGeometry,
    new PointsMaterial({
      color: '#ffe3ae',
      size: 1,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
    }),
  );
  dustPoints.frustumCulled = false;
  scene.add(dustPoints);

  const life = createLife(Date.now());
  const figures = {
    personA: person(scene, LOOKS.personA),
    personB: person(scene, LOOKS.personB),
    cat: cat(scene, LOOKS.cat),
  };
  const drawRain = rain(scene);
  const drawThings = things(scene);

  // Second pass: outlines, fewer colours and a fine dot pattern.
  const target = new WebGLRenderTarget(SCENE.width, SCENE.height, {
    type: HalfFloatType,
    minFilter: NearestFilter,
    magFilter: NearestFilter,
  });
  target.depthTexture = new DepthTexture(SCENE.width, SCENE.height);
  const pixelScene = new Scene();
  const flat = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  pixelScene.add(
    new Mesh(
      new PlaneGeometry(2, 2),
      new ShaderMaterial({
        vertexShader: pixelVertex,
        fragmentShader: pixelFragment,
        depthTest: false,
        uniforms: {
          picture: { value: target.texture },
          depth: { value: target.depthTexture },
          size: { value: [SCENE.width, SCENE.height] },
          near: { value: camera.near },
          far: { value: camera.far },
        },
      }),
    ),
  );

  function paintSky(hour: number) {
    const g = skyCanvas.getContext('2d');
    if (!g) return;
    const light = daylight(hour);
    const gradient = g.createLinearGradient(0, 0, 0, 48);
    gradient.addColorStop(0, light.sky[0]);
    gradient.addColorStop(1, light.sky[1]);
    g.fillStyle = gradient;
    g.fillRect(0, 0, 80, 48);
    if (light.stars) {
      const r = seededRandom(9);
      g.fillStyle = '#e8ecff';
      for (let i = 0; i < 46; i++) g.fillRect(Math.floor(r() * 80), Math.floor(r() * 40), 1, 1);
      g.fillStyle = '#fff3cf';
      g.fillRect(43, 12, 6, 6);
      g.fillRect(42, 13, 8, 4);
    } else {
      g.fillStyle = 'rgba(255, 255, 255, 0.55)';
      for (const [x, y, w] of [
        [28, 20, 14],
        [32, 17, 8],
        [44, 30, 12],
        [8, 14, 10],
        [64, 24, 11],
      ] as const)
        g.fillRect(x, y, w, 3);
    }
    skyTexture.needsUpdate = true;
    sun.color.set(light.sun);
    sun.intensity = light.sunPower;
    ambient.intensity = light.ambient;
    for (const beam of beams) {
      beam.material.color.set(light.sun);
      beam.material.opacity = light.beam;
    }
    renderer.shadowMap.needsUpdate = true;
  }

  let paintedHour = -1;
  let drawnAt: number | undefined;
  let glow: (typeof GLOW)[Mood] | undefined;

  // The graphics can be taken away, after sleep for one. Shadows and sky are then drawn anew.
  canvas.addEventListener('webglcontextrestored', () => (paintedHour = -1));

  return {
    canvas,
    draw({ mood, calm, endingSoon, raining, breath }, now, hour) {
      // Without motion, the clock of the picture stands still.
      const time = calm ? 0 : now / 1000;
      const frame = Math.floor(time * 12);
      life.update((now - (drawnAt ?? now)) / 1000, { mood, endingSoon, calm, hour });
      drawnAt = now;
      for (const id of ACTORS) figures[id](life.actors[id], time);
      drawRain(raining, time);
      // A rainy sky is duller and sends in no sunbeams.
      sky.material.color.setScalar(raining ? 0.45 : 1);
      for (const beam of beams) beam.visible = !raining;
      const all = Object.values(life.actors);
      drawThings(
        {
          kettle: life.kettle,
          brewing: all.some((a) => a.brewing),
          board: all.some((a) => a.prop === 'board'),
          openBook: life.actors.cat.activity.name === 'cat-on-book',
        },
        time,
      );

      if (hour !== paintedHour) {
        paintSky(hour);
        paintedHour = hour;
      }
      const goal = GLOW[mood];
      // Lights change over a few seconds, never suddenly.
      const ease = (from: number, to: number) =>
        Math.abs(to - from) < 0.01 ? to : from + (to - from) * 0.06;
      glow =
        glow && !calm
          ? {
              lamp: ease(glow.lamp, goal.lamp),
              fire: ease(glow.fire, goal.fire),
              candles: ease(glow.candles, goal.candles),
            }
          : { ...goal };

      // While breathing, the fire is the guide and the other lights step back.
      const fire = breath === undefined ? glow.fire : 0.1 + breath * 1.2;
      const dimmed = breath === undefined ? 1 : 0.45;

      const flicker = seededRandom(Math.floor(frame / 3));
      for (const flame of flames) {
        const height =
          (0.35 + fire * 1.25) * (1 - Math.abs(flame.x) / 1.05) * (0.7 + flicker() * 0.45);
        flame.outer.scale.y = height;
        flame.outer.position.y = 0.4 + height / 2;
        flame.inner.scale.y = height * 0.55;
        flame.inner.position.y = 0.4 + (height * 0.55) / 2;
      }
      fireLight.intensity = fire * (30 + flicker() * 5);
      lampLight.intensity = Math.max(0, glow.lamp - 0.15) * 34 * dimmed;
      const lit = glow.lamp;
      shade.forEach((part, i) =>
        part.material.color.setRGB(
          0.1 + lit * (0.95 + i * 0.25),
          0.05 + lit * (0.42 + i * 0.2),
          0.02 + lit * (0.1 + i * 0.09),
        ),
      );
      for (const light of candleLights) light.intensity = glow.candles * 26 * dimmed;

      dust.forEach((d, i) => {
        const t = (frame + d.phase * 12) / 12;
        dustPositions.setXYZ(
          i,
          d.x + Math.sin(t * 0.11 + d.phase) * 0.5,
          0.4 + ((d.y + t * 0.03) % 6.5),
          d.z,
        );
      });
      dustPositions.needsUpdate = true;

      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      renderer.render(pixelScene, flat);
      return all.some((a) => LIVELY.has(a.pose) || a.prop === 'dance');
    },
  };
}
