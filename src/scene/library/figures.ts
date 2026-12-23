import {
  CircleGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  type Scene,
} from 'three';
import type { Actor } from '../life/life';
import type { Pose, Prop } from '../life/activities';
import { Blocks } from './blocks';
import type { CatLook, PersonLook } from './characters';

/** Moves its parts to match what the actor is doing. `time` stands still when motion is reduced. */
export type Figure = (actor: Actor, time: number) => void;

const material = new MeshLambertMaterial({ vertexColors: true });
// A little of their own light keeps faces and clothes readable at night.
material.onBeforeCompile = (shader) => {
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <emissivemap_fragment>',
    'totalEmissiveRadiance += diffuseColor.rgb * 0.22;',
  );
};

const shadow = new MeshBasicMaterial({
  color: '#1a0c06',
  transparent: true,
  opacity: 0.38,
  depthWrite: false,
});

function shadowDisc(radius: number): Mesh {
  const disc = new Mesh(new CircleGeometry(radius, 10), shadow);
  disc.rotation.x = -Math.PI / 2;
  return disc;
}

/** A joint with the boxes that hang from it. */
function part(parent: Group, x: number, y: number, z: number, build?: (b: Blocks) => void): Group {
  const joint = new Group();
  joint.position.set(x, y, z);
  if (build) {
    const blocks = new Blocks();
    build(blocks);
    joint.add(blocks.mesh(material));
  }
  parent.add(joint);
  return joint;
}

const THIGH = 0.34;
const HIPS = 0.7;

export function person(scene: Scene, look: PersonLook): Figure {
  const root = new Group();
  scene.add(root);
  const floor = shadowDisc(0.34);
  scene.add(floor);
  const hips = part(root, 0, HIPS, 0, (b) => b.box(look.trousers, 0, -0.08, 0, 0.4, 0.16, 0.26));

  const legs = [-1, 1].map((side) => {
    const thigh = part(hips, side * 0.11, 0, 0, (b) =>
      b.box(look.trousers, 0, -THIGH, 0, 0.18, THIGH + 0.04, 0.2),
    );
    const shin = part(thigh, 0, -THIGH, 0, (b) =>
      b
        .box(look.trousers, 0, -THIGH + 0.08, 0, 0.16, THIGH - 0.06, 0.18)
        .box(look.shoes, 0, -HIPS + THIGH, 0.04, 0.19, 0.11, 0.28),
    );
    return { thigh, shin };
  });

  const torso = part(hips, 0, 0.04, 0, (b) => {
    b.box(look.top, 0, 0, 0, 0.44, 0.54, 0.28);
    b.box(look.skin, 0, 0.52, 0, 0.14, 0.07, 0.14);
  });
  const head = part(torso, 0, 0.58, 0, (b) => {
    b.box(look.skin, 0, 0, 0, 0.44, 0.42, 0.4);
    for (const x of [-0.095, 0.095]) b.box('#1c100c', x, 0.16, 0.2, 0.07, 0.095, 0.02);
    b.box('#d9776a', 0, 0.065, 0.2, 0.1, 0.03, 0.015);
    b.box(look.hair, 0, 0.34, -0.01, 0.5, 0.14, 0.46);
    b.box(look.hair, 0, 0.1, -0.2, 0.48, 0.3, 0.1);
    for (const x of [-0.24, 0.24]) b.box(look.hair, x, 0.18, -0.04, 0.06, 0.22, 0.34);
    if (look.hairStyle === 'long') {
      b.box(look.hair, 0, -0.26, -0.18, 0.5, 0.5, 0.12);
      for (const x of [-0.235, 0.235]) b.box(look.hair, x, -0.1, -0.03, 0.09, 0.36, 0.24);
    } else b.box(look.hair, 0.06, 0.46, 0.02, 0.32, 0.07, 0.36);
  });

  const arms = [-1, 1].map((side) => {
    const upper = part(torso, side * 0.29, 0.48, 0, (b) =>
      b.box(look.top, 0, -0.26, 0, 0.14, 0.3, 0.16),
    );
    const fore = part(upper, 0, -0.25, 0, (b) =>
      b.box(look.top, 0, -0.17, 0, 0.13, 0.19, 0.15).box(look.skin, 0, -0.3, 0, 0.13, 0.14, 0.14),
    );
    return { upper, fore };
  });
  const right = arms[1] as (typeof arms)[number];

  const openBook = part(torso, 0, 0.3, 0.44, (b) => {
    for (const s of [-1, 1]) {
      b.box('#b23b3b', s * 0.13, -0.02, -0.015, 0.27, 0.3, 0.035, -s * 0.3);
      b.box('#fff6de', s * 0.125, 0, 0.015, 0.23, 0.26, 0.035, -s * 0.3);
    }
  });
  const page = part(openBook, 0, 0, 0.05, (b) => b.box('#ffffff', 0.11, 0.01, 0, 0.2, 0.24, 0.02));
  const newspaper = part(torso, 0, 0.26, 0.46, (b) => {
    b.box('#e9e6dc', 0, 0, 0, 0.66, 0.42, 0.03);
    b.box('#4a4a52', 0, 0.33, 0.02, 0.56, 0.05, 0.01);
    for (const x of [-0.16, 0.16])
      for (const y of [0.08, 0.16, 0.24]) b.box('#9a9a9e', x, y, 0.02, 0.24, 0.025, 0.01);
  });
  const blanket = part(hips, 0, 0, 0, (b) => {
    b.box('#4f8fa8', 0, 0.05, 0.2, 0.56, 0.11, 0.42).box(
      '#4f8fa8',
      0,
      -0.25,
      0.42,
      0.56,
      0.32,
      0.08,
    );
    for (const x of [-0.14, 0.14]) b.box('#f1ead8', x, 0.161, 0.2, 0.06, 0.005, 0.42);
  });
  const inHand = (build: (b: Blocks) => void) => part(right.fore, 0, -0.27, 0, build);
  const cup = inHand((b) =>
    b
      .box('#e0483c', 0, -0.1, 0.1, 0.19, 0.19, 0.19)
      .box('#8a4a2a', 0, 0.07, 0.09, 0.12, 0.02, 0.12),
  );
  const closedBook = inHand((b) => b.box('#3f8a6a', 0, -0.14, 0.06, 0.12, 0.3, 0.24));
  const held: Partial<Record<Prop, Group>> = {
    book: openBook,
    aloud: openBook,
    show: openBook,
    closedBook,
    paper: newspaper,
    cup,
    give: cup,
    pot: inHand((b) =>
      b.box('#aab4c4', 0, -0.12, 0.1, 0.18, 0.22, 0.18).box('#2a1d18', 0, 0.1, 0.1, 0.1, 0.05, 0.1),
    ),
    pen: inHand((b) => b.box('#1d2230', 0, -0.1, 0.1, 0.05, 0.05, 0.24)),
    snack: inHand((b) => b.box('#d99a4e', 0, -0.06, 0.08, 0.14, 0.14, 0.06)),
    duster: inHand((b) =>
      b
        .box('#8a5a32', 0, -0.05, 0.14, 0.05, 0.05, 0.26)
        .box('#ffd9ec', 0, -0.1, 0.34, 0.17, 0.17, 0.17),
    ),
    toy: inHand((b) =>
      b
        .box('#d9a866', 0, -0.05, 0.3, 0.05, 0.05, 0.55)
        .box('#f4f4f4', 0, -0.32, 0.57, 0.02, 0.28, 0.02)
        .box('#ff5a7a', 0, -0.44, 0.57, 0.13, 0.13, 0.13),
    ),
    kettle: inHand((b) => kettle(b, 0, -0.34, 0.1)),
  };
  const holdable = [...new Set(Object.values(held))];
  const offset = look.hairStyle === 'long' ? 0 : 2.3;

  return (actor, time) => {
    const t = time + offset;
    const { pose, prop } = actor;
    // The inner side of a pair: which of one's own sides the other sits on.
    const side = actor.x < 0 ? 1 : -1;
    const inner = side > 0 ? 1 : 0;
    // Angles are forward swings: hip, knee bend, shoulder and elbow.
    let height = HIPS;
    let hip = [0, 0];
    let knee = [0, 0];
    const shoulder = [0.06, 0.06];
    const elbow = [0.1, 0.1];
    const spread = [0.06, 0.06];
    let lean = 0;
    let roll = 0;
    let nod = 0;
    let turn = 0;
    let forward = 0;
    let shift = 0;
    const arm = (i: number, up: number, bend: number, out = -0.02) => {
      shoulder[i] = up;
      elbow[i] = bend;
      spread[i] = out;
    };
    const both = (up: number, bend: number, out?: number) => {
      arm(0, up, bend, out);
      arm(1, up, bend, out);
    };

    if (pose === 'walk') {
      const swing = Math.sin(t * 6);
      hip = [swing * 0.5, -swing * 0.5];
      knee = [Math.max(0, -swing) * 0.6, Math.max(0, swing) * 0.6];
      both(-swing * 0.35, 0.1, 0.06);
      shoulder[1] = swing * 0.35;
      height = HIPS - 0.02 + Math.abs(swing) * 0.02;
      // A full cup is carried level.
      if (prop === 'cup' || prop === 'pot' || prop === 'kettle') arm(1, 0.35, 1.1);
    } else if (pose === 'sit') {
      height = actor.y + 0.07;
      hip = [1.5, 1.5];
      // Onto a low sofa the feet reach the floor; from a deep armchair they stick out.
      knee = actor.y > 0.6 ? [0.6, 0.6] : [1.45, 1.45];
      lean = -0.06;
    } else if (pose === 'kneel') {
      height = actor.y + 0.22;
      hip = [1.35, 1.35];
      knee = [2.9, 2.9];
    } else if (pose === 'crouch') {
      height = 0.42;
      hip = [1.3, 0.5];
      knee = [2.1, 1.9];
      lean = 0.45;
      both(0.9, 0.3);
    } else if (pose === 'reach') {
      arm(1, 2.75, 0.15);
      nod = -0.25;
    } else if (pose === 'stretch') {
      const sway = Math.sin(t * 0.9);
      both(3, 0.1, 0.3 + sway * 0.12);
      lean = -0.08;
      nod = -0.2;
    }

    if (pose !== 'walk') {
      // A sip or a bite now and then.
      const sip = t % 9 > 6.8 ? 1 : 0;
      const gesture = Math.sin(t * 2.4) * (t % 8 < 5 ? 1 : 0);
      if (prop === 'book' || prop === 'aloud') {
        both(0.5, 1.1);
        nod = 0.14;
        if (prop === 'aloud') {
          arm(inner, 0.5 + Math.max(0, gesture) * 0.4, 1.1, 0.1);
          nod = 0.1 + gesture * 0.07;
        }
      } else if (prop === 'show') {
        both(0.65, 0.9);
        turn = side * 0.5;
        roll = -side * 0.1;
      } else if (prop === 'paper') {
        both(0.6, 0.95, 0.06);
        turn = Math.sin(t * 0.3) * 0.12;
      } else if (prop === 'cup' || prop === 'snack') {
        arm(0, 0.25, 0.9);
        arm(1, 0.4 + sip * 0.7, 1.15 + sip * 0.95);
        nod = -sip * 0.15;
        turn = sip ? 0 : Math.sin(t * 0.25) * 0.35 * side;
      } else if (prop === 'give') {
        arm(1, 1.35, 0.15);
      } else if (prop === 'take') {
        arm(1, 1.2, 0.3);
        arm(0, 0.9, 0.7);
        turn = pose === 'sit' ? side * 0.4 : 0;
      } else if (prop === 'pot') {
        arm(1, 0.8, 0.8 + Math.sin(t * 1.5) * 0.12);
        arm(0, 0.6, 0.9);
        nod = 0.2;
      } else if (prop === 'pen' || prop === 'board') {
        const busy = Math.sin(t * (prop === 'pen' ? 5 : 1.3));
        const moving = t % 7 < (prop === 'pen' ? 4.5 : 2.5) ? busy : 0;
        both(0.55, 1);
        arm(1, 0.6 + Math.max(0, moving) * (prop === 'pen' ? 0.05 : 0.5), 1 + moving * 0.12);
        lean = 0.18;
        nod = 0.25;
      } else if (prop === 'duster') {
        arm(1, 2 + Math.sin(t * 2) * 0.35, 0.4);
        nod = -0.15;
      } else if (prop === 'turn') {
        arm(1, 1 + Math.sin(t * 1.2) * 0.15, 0.3);
        nod = 0.2;
      } else if (prop === 'talk') {
        turn = side * 0.55;
        nod = Math.max(0, gesture) * 0.1;
        arm(inner, 0.5 + Math.max(0, gesture) * 0.6, 1.2 + gesture * 0.3, 0.25);
      } else if (prop === 'listen') {
        turn = side * 0.55;
        roll = -side * 0.06;
        both(0.3, 0.9);
        nod = t % 6 < 0.7 ? 0.18 : 0;
      } else if (prop === 'lean') {
        roll = -side * 0.22;
        turn = side * 0.2;
        nod = 0.08;
        both(0.3, 0.9);
      } else if (prop === 'doze') {
        nod = 0.4 + Math.sin(t * 1.1) * 0.05;
        roll = -side * 0.14;
        both(0.25, 0.8);
      } else if (prop === 'stroke') {
        // Reaching across to the middle of the sofa.
        const move = Math.sin(t * 2);
        arm(inner, 0.75 + move * 0.1, 0.5 + move * 0.25, 0.55);
        nod = 0.2;
        turn = side * 0.45;
      } else if (prop === 'hug') {
        both(1.35, 0.55, -0.12);
        lean = 0.14;
        turn = 0.3;
        forward = 0.1;
      } else if (prop === 'dance') {
        arm(0, 1.3, 0.35, 0.1);
        arm(1, 1.1, 0.5, -0.1);
        // Both sway together, so no offset between the two here.
        shift = Math.sin(time * 1.4) * 0.14;
        roll = Math.sin(time * 1.4) * 0.06;
        height = HIPS - Math.abs(Math.cos(time * 1.4)) * 0.03;
        forward = 0.05;
      } else if (prop === 'toy') {
        arm(0, 0.2, 0.6);
        arm(1, 1 + Math.sin(t * 3) * 0.25, 0.5);
        nod = 0.15;
      }
    }

    root.position.set(
      actor.x + Math.sin(actor.face) * forward + shift,
      // Seated and kneeling figures are lifted by their hips instead.
      pose === 'sit' || pose === 'kneel' ? 0 : actor.y,
      actor.z + Math.cos(actor.face) * forward,
    );
    root.rotation.y = actor.face;
    floor.position.set(root.position.x, 0.15, root.position.z);
    floor.visible = actor.y === 0;
    hips.position.y = height;
    torso.rotation.set(lean, 0, roll);
    head.rotation.set(nod, turn, 0);
    legs.forEach((leg, i) => {
      leg.thigh.rotation.x = -(hip[i] as number);
      leg.shin.rotation.x = knee[i] as number;
    });
    arms.forEach((joint, i) => {
      joint.upper.rotation.set(-(shoulder[i] as number), 0, (i ? 1 : -1) * (spread[i] as number));
      joint.fore.rotation.x = -(elbow[i] as number);
    });
    for (const group of holdable) if (group) group.visible = group === held[prop];
    blanket.visible = actor.cover;
    const flip = ((t % 11) - 10.3) / 0.7;
    page.visible = flip > 0;
    page.rotation.y = -0.3 - flip * 2.5;
  };
}

/** A kettle, also used where it sits on its stand. */
export function kettle(b: Blocks, x: number, y: number, z: number): void {
  b.box('#c9573f', x, y, z, 0.3, 0.2, 0.3)
    .box('#a8432f', x, y + 0.2, z, 0.2, 0.05, 0.2)
    .box('#2a1d18', x, y + 0.25, z, 0.07, 0.06, 0.07)
    .box('#c9573f', x + 0.19, y + 0.1, z, 0.12, 0.06, 0.07)
    .box('#2a1d18', x - 0.02, y + 0.33, z, 0.3, 0.04, 0.05);
  for (const s of [-0.14, 0.1]) b.box('#2a1d18', x + s, y + 0.2, z, 0.04, 0.14, 0.05);
}

export function cat(scene: Scene, look: CatLook): Figure {
  const root = new Group();
  // A little larger than life, to be found at a glance.
  root.scale.setScalar(1.15);
  scene.add(root);
  const floor = shadowDisc(0.3);
  scene.add(floor);
  const body = part(root, 0, 0.26, 0, (b) => {
    b.box(look.fur, 0, -0.13, 0, 0.32, 0.28, 0.54);
    b.box(look.patches, 0.04, 0.04, -0.13, 0.27, 0.125, 0.25);
    b.box(look.patches, -0.11, 0, 0.14, 0.13, 0.165, 0.15);
    b.box(look.chest, 0, -0.12, 0.26, 0.2, 0.18, 0.03);
  });
  const head = part(body, 0, 0.14, 0.32, (b) => {
    b.box(look.fur, 0, -0.1, 0, 0.36, 0.28, 0.26);
    b.box(look.chest, 0, -0.1, 0.13, 0.18, 0.1, 0.03);
    b.box('#e0727a', 0, -0.035, 0.15, 0.05, 0.04, 0.01);
    b.box(look.patches, 0.1, 0.08, 0.01, 0.17, 0.11, 0.27);
    // Tall dark ears, so that the head reads as a cat's.
    for (const x of [-0.125, 0.125]) {
      b.box(look.patches, x, 0.18, -0.02, 0.11, 0.12, 0.08);
      b.box(look.patches, x, 0.3, -0.02, 0.055, 0.06, 0.06);
    }
  });
  const eyes = part(head, 0, 0, 0.14, (b) => {
    for (const x of [-0.09, 0.09]) b.box('#24140c', x, 0.02, 0, 0.065, 0.075, 0.02);
  });
  const tail = part(body, 0, 0.05, -0.26, (b) => b.box(look.patches, 0, 0, -0.12, 0.1, 0.1, 0.28));
  const tip = part(tail, 0, 0.045, -0.24, (b) => {
    b.box(look.patches, 0, -0.045, -0.1, 0.1, 0.1, 0.22);
  });
  const paws = [
    [-0.1, 0.18],
    [0.1, 0.18],
    [-0.1, -0.18],
    [0.1, -0.18],
  ].map(([x, z]) =>
    part(root, x as number, 0.16, z as number, (b) =>
      b
        .box(look.fur, 0, -0.16, 0, 0.1, 0.17, 0.11)
        .box(look.chest, 0, -0.16, 0.02, 0.11, 0.05, 0.13),
    ),
  );

  return (actor, time) => {
    const pose: Pose = actor.pose;
    let lift = 0.26;
    let pitch = 0;
    let headY = 0.14;
    let headZ = 0.32;
    let nod = 0;
    let legs = 1;
    let swing = [0, 0, 0, 0];
    let tailUp = 0.9;
    let curl = 0;
    let hop = 0;
    if (pose === 'walk') {
      const step = Math.sin(time * 9) * 0.5;
      swing = [step, -step, -step, step];
      tailUp = 1.2;
    } else if (pose === 'sleep') {
      lift = 0.14 + Math.sin(time * 1.6) * 0.008;
      headY = 0.04;
      headZ = 0.29;
      nod = 0.25;
      legs = 0;
      tailUp = 0;
      curl = 2.3;
    } else if (pose === 'loaf' || pose === 'stand') {
      // Sitting up: chest high, haunches down.
      lift = 0.25;
      pitch = -0.6;
      headY = 0.2;
      headZ = 0.24;
      nod = 0.6;
      tailUp = -0.5;
      curl = 1.4;
    } else if (pose === 'groom') {
      lift = 0.25;
      pitch = -0.6;
      headY = 0.13;
      headZ = 0.28;
      nod = 0.95 + Math.sin(time * 6) * 0.15;
      swing = [-1.1, 0, 0, 0];
      tailUp = -0.5;
      curl = 1.4;
    } else if (pose === 'pounce') {
      const jump = Math.max(0, Math.sin(time * 2.6));
      hop = jump * jump * 0.22;
      pitch = -jump * 0.45;
      nod = jump * 0.2;
      swing = [-jump, -jump, 0.2 * jump, 0.2 * jump];
      tailUp = 0.6 + Math.sin(time * 5) * 0.3;
    }

    const high = actor.y + hop;
    root.position.set(actor.x, high, actor.z);
    // Curled up or sitting, it turns side on so that its shape shows.
    root.rotation.y = actor.face + (pose === 'sleep' ? 1.3 : 0);
    floor.position.set(actor.x, 0.15, actor.z);
    floor.visible = actor.y === 0;
    body.position.y = lift;
    body.rotation.x = pitch;
    head.position.set(0, headY, headZ);
    head.rotation.x = nod;
    eyes.scale.y = pose === 'sleep' || time % 7 < 0.2 ? 0.25 : 1;
    tail.rotation.set(tailUp - pitch, curl, 0);
    tip.rotation.set(0, curl * 0.6, 0);
    paws.forEach((paw, i) => {
      paw.scale.y = legs || 0.3;
      paw.position.y = legs ? 0.16 : 0.05;
      paw.rotation.x = swing[i] as number;
    });
  };
}
