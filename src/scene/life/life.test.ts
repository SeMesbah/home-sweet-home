import { describe, expect, it } from 'vitest';
import { LINKS, linkPoints, PLACES, WALKS, type FloorId } from '../house/map';
import { TIMES, WEATHERS, type Mood, type Outside } from '../mood';
import { ACTIVITIES, allows, named } from './activities';
import { SPREAD } from '../figures/together';
import { createLife, TRIP_EVERY, type Life, type LifeInputs } from './life';
import type { LifePicture, PersonPicture } from './picture';
import { WAIT_ASIDE } from './ways';

const WHO = ['her', 'him'] as const;

/** 25 minutes of focus, 5 of rest, a long rest after every fourth round, pauses now and then. */
function day(hours: number): { mood: Mood; seconds: number }[] {
  const phases: { mood: Mood; seconds: number }[] = [{ mood: 'idle', seconds: 400 }];
  for (let round = 1, total = 400; total < hours * 3600; round++) {
    const rest = round % 4 ? 300 : 900;
    phases.push({ mood: 'focus', seconds: 1500 }, { mood: 'rest', seconds: rest });
    if (round % 3 === 0) phases.push({ mood: 'idle', seconds: 600 });
    total += 1500 + rest;
  }
  return phases;
}

/** Every time with every weather, in an order that differs from seed to seed; clear ones twice. */
const SKIES: Outside[] = TIMES.flatMap((time) =>
  [...WEATHERS, 'clear' as const].map((weather) => ({ time, weather })),
);
const skyAt = (seed: number, now: number): Outside =>
  SKIES[(seed * 5 + Math.floor(now / 1700) * 7) % SKIES.length] as Outside;
/** Whoever is out when it begins to rain or snow has this long to come in. */
const COME_IN = 75;

/** Where someone may stand still: at a named place, in a pair, or waiting beside a link. */
const stops = new Set<string>();
for (const { floor, x } of Object.values(PLACES)) {
  const apart = Object.values(SPREAD).flatMap(({ her, him }) => [her, him]);
  for (const dx of [0, ...apart]) stops.add(`${floor} ${x + dx}`);
}
for (const { lower, upper, footX, topX } of Object.values(LINKS)) {
  for (const dx of [0, -WAIT_ASIDE, WAIT_ASIDE]) {
    stops.add(`${lower} ${footX + dx}`);
    stops.add(`${upper} ${topX + dx}`);
  }
}

const floorAt = (feetY: number) =>
  (Object.keys(WALKS) as FloorId[]).find(
    (f) => WALKS[f].feetY === feetY && (f !== 'balcony' || feetY === 147),
  );

const linkAt = ({ feetY, x }: PersonPicture) =>
  Object.entries(LINKS).find(([, link]) =>
    linkPoints(link).some((to, i, points) => {
      const from = points[i - 1];
      if (!from || from.y === to.y) return false;
      const share = (from.y - feetY) / (from.y - to.y);
      return share > -0.01 && share < 1.01 && Math.abs(from.x + (to.x - from.x) * share - x) < 1;
    }),
  )?.[0];

/** What must hold in every picture, whatever happens. */
function faults({ her, him, cups, pair }: LifePicture): string[] {
  const found: string[] = [];
  for (const one of [her, him]) {
    if (one.pose === 'climb') {
      if (!linkAt(one)) found.push(`climbs in the air at ${one.x},${one.feetY}`);
      continue;
    }
    const seated = one.pose === 'sofaRead' || one.pose === 'sofaDrink';
    // Passing each other, the one behind is drawn 3 pixels higher.
    const behind = one.pose === 'walk' && !floorAt(one.feetY) ? 3 : 0;
    const floor = floorAt(seated ? 208 : one.feetY + behind);
    if (!floor) {
      found.push(`${one.pose} on no floor at ${one.x},${one.feetY}`);
      continue;
    }
    const { x0, x1 } = WALKS[floor];
    if (one.x < x0 || one.x > x1) found.push(`${one.pose} outside ${floor} at ${one.x}`);
    if (one.pose !== 'walk' && !stops.has(`${floor} ${one.x}`))
      found.push(`${one.pose} stops at ${floor} ${one.x}`);
  }
  if (her.pose === 'climb' && him.pose === 'climb' && linkAt(her) === linkAt(him))
    found.push(`two on the ${linkAt(her)}`);
  // one chair, one player: nobody else stands at the desk, though someone may walk past
  const player = [her, him].find((one) => one.pose === 'type');
  const other = player === her ? him : her;
  if (player && !['walk', 'climb'].includes(other.pose) && other.feetY === player.feetY)
    if (Math.abs(other.x - player.x) < 30) found.push(`${other.pose} beside the one who plays`);
  // nobody waits for a turn at the telescope
  const gazer = [her, him].find((one) => one.pose === 'telescope');
  const idler = gazer === her ? him : her;
  if (gazer && !['walk', 'climb'].includes(idler.pose) && idler.feetY === gazer.feetY)
    if (Math.abs(idler.x - gazer.x) < 40) found.push(`${idler.pose} beside the telescope`);
  if (new Set(cups.map((c) => c.who)).size !== cups.length) found.push('two cups in one hand');
  for (const cup of cups) {
    if (cup.where === 'hand' && !pair && (cup.who === 'her' ? her : him).hold !== 'mug')
      found.push(`${cup.who}: a floating cup`);
  }
  return found;
}

interface Seen {
  faults: string[];
  activities: Set<string>;
  /** How often the cat ate and went out, by mode. */
  eats: Record<Mood, number>;
  outings: Record<Mood, number>;
}

function simulate(seed: number, startHour: number, late = false, hours = 8): Seen {
  const life = createLife(seed);
  let sky = skyAt(seed, 0);
  let skySince = 0;
  const seen: Seen = {
    faults: [],
    activities: new Set(),
    eats: { focus: 0, rest: 0, idle: 0 },
    outings: { focus: 0, rest: 0, idle: 0 },
  };
  let now = 0;
  let wasEating = false;
  let wasOut = false;
  for (const { mood, seconds } of day(hours)) {
    const inHall = { her: false, him: false, cat: false };
    const lastTrip = { people: 0, cat: 0 };
    let same = { doing: '', since: 0 };
    const walking = { her: 0, him: 0, cat: 0 };
    for (let t = 1; t <= seconds; t++) {
      now++;
      const hour = Math.floor(startHour + now / 3600) % 24;
      const endingSoon = mood === 'focus' && seconds - t <= 60;
      const music = Math.floor(now / 1800) % 2 === 1;
      const outside = skyAt(seed, now);
      if (outside !== sky) skySince = now;
      sky = outside;
      // the sounds for a late night come and go
      const lateNight = late && Math.floor(now / 2300) % 3 > 0;
      life.update(1, { mood, endingSoon, calm: false, hour, music, outside, lateNight });
      const { picture, doing } = life;
      const say = (text: string) =>
        seen.faults.push(`seed ${seed} ${mood} ${now} s (+${t}): ${text}`);
      faults(picture).forEach(say);
      const wet = outside.weather !== 'clear';
      if (wet && now - skySince > COME_IN) {
        for (const id of WHO) {
          const { x, feetY, pose } = picture[id];
          if (pose === 'water' || (feetY <= 150 && x > 356))
            say(`${id} is out in the ${outside.weather}`);
        }
        const { x, feetY } = picture.cat;
        if (x < 44 || (feetY <= 147 && x > 356) || (feetY < 90 && x < 130))
          say(`the cat is out in the ${outside.weather}`);
      }
      if (picture.star !== undefined && (wet || outside.time !== 'night')) say('a star falls');

      for (const id of [...WHO, 'cat'] as const) {
        const name = doing[id];
        seen.activities.add(name);
        if (name !== 'home' && name !== 'kettle') {
          if (!named(name).modes.includes(mood)) say(`${name} during ${mood}`);
          if (!allows(outside, named(name), lateNight))
            say(`${name}: ${outside.time}, ${outside.weather}`);
        }
        const { x, feetY, pose } = picture[id];
        walking[id] = pose === 'walk' || pose === 'climb' ? walking[id] + 1 : 0;
        if (walking[id] === 90) say(`${id} walks for ever`);

        const here =
          (feetY === 208 || feetY === 205 || feetY === PLACES.sofaHer.seat) && x >= 131 && x < 349;
        // The cat on the table or the keyboard is still where it was.
        const hall = id === 'cat' ? here || (x >= 131 && x < 349 && feetY > 150) : here;
        if (mood === 'focus' && inHall[id] && !hall && pose !== 'jump' && name !== 'kettle') {
          const kind = id === 'cat' ? 'cat' : 'people';
          if (t - lastTrip[kind] < TRIP_EVERY) say(`${id} leaves the hall again for ${name}`);
          lastTrip[kind] = t;
        }
        inHall[id] = hall;
      }

      const { cat } = picture;
      if (mood === 'focus' && t === 45) {
        if (picture.sofa?.pose !== 'read')
          say(`not settled: ${picture.her.pose} ${picture.him.pose}`);
        if (cat.pose === 'walk' || cat.pose === 'climb') say('the cat is still on its way');
      }
      if (mood === 'rest' && t === 45 && doing.her !== doing.him) say('they have not met');
      const all = `${doing.her} ${doing.him}`;
      if (all !== same.doing) same = { doing: all, since: t };
      if (mood !== 'focus' && t - same.since === 420) say(`nothing new for 7 minutes: ${all}`);

      const eating = cat.pose === 'eat';
      const out = cat.pose === 'gaze' && (cat.x < 80 || cat.feetY < 140);
      if (eating && !wasEating) seen.eats[mood]++;
      if (out && !wasOut) seen.outings[mood]++;
      wasEating = eating;
      wasOut = out;
    }
  }
  seen.faults = seen.faults.slice(0, 8);
  return seen;
}

describe('a day in the house', () => {
  const runs: Seen[] = [];

  it.each(Array.from({ length: 20 }, (_, i) => [i + 1, (i * 7 + 8) % 24]))(
    'goes by without trouble (seed %i, from %i:00)',
    (seed, hour) => {
      const seen = simulate(seed, hour);
      runs.push(seen);
      expect(seen.faults).toEqual([]);
    },
    30_000,
  );

  it.each([31, 32, 33, 34, 35, 36])(
    'goes by without trouble while late nights come and go (seed %i)',
    (seed) => {
      const seen = simulate(seed, seed % 24, true);
      runs.push(seen);
      expect(seen.faults).toEqual([]);
    },
    30_000,
  );

  it('gets round to every activity', () => {
    const all = new Set(runs.flatMap((r) => [...r.activities]));
    expect(ACTIVITIES.map((a) => a.name).filter((n) => !all.has(n))).toEqual([]);
  });

  it('has the cat eat and go out in every mode', () => {
    for (const mood of ['focus', 'rest', 'idle'] as const) {
      const total = (count: 'eats' | 'outings') => runs.reduce((sum, r) => sum + r[count][mood], 0);
      expect(total('eats'), `eats in ${mood}`).toBeGreaterThan(5);
      expect(total('outings'), `goes out in ${mood}`).toBeGreaterThan(5);
    }
  });
});

const INPUTS: LifeInputs = { mood: 'rest', endingSoon: false, calm: false, hour: 20 };

/** Runs until the picture shows what is asked for, and says after how long. */
function runUntil(life: Life, inputs: LifeInputs, wanted: (p: LifePicture) => boolean) {
  for (let steps = 0; steps < 200_000; steps++) {
    life.update(0.2, inputs);
    if (wanted(life.picture)) return steps;
  }
  throw new Error('it never happened');
}

/** The bell: nobody jumps, nothing floats, and 45 seconds later both sit and read. */
function ringAndCheck(life: Life) {
  let before = life.picture;
  for (let step = 1; step <= 225; step++) {
    life.update(0.2, { ...INPUTS, mood: 'focus' });
    const after = life.picture;
    expect(faults(after)).toEqual([]);
    expect(after.pair).toBeUndefined();
    for (const id of WHO) {
      // Sitting down and getting up are the only jumps.
      if (after[id].pose.startsWith('sofa') || before[id].pose.startsWith('sofa')) continue;
      const moved = Math.hypot(after[id].x - before[id].x, after[id].feetY - before[id].feetY);
      expect(moved).toBeLessThanOrEqual(18 * 0.2 + 3.01);
    }
    before = after;
  }
  expect(before.sofa?.pose).toBe('read');
}

describe('a change of mode', () => {
  it('finds someone halfway up a ladder and brings them home', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const life = createLife(seed);
      runUntil(life, INPUTS, (p) =>
        WHO.some((id) => p[id].pose === 'climb' && p[id].feetY > 165 && p[id].feetY < 190),
      );
      ringAndCheck(life);
    }
  });

  it('brings everyone in on their feet when it begins to snow', () => {
    const wet: LifeInputs = { ...INPUTS, outside: { time: 'night', weather: 'snow' } };
    const cases: ((p: LifePicture) => boolean)[] = [
      (p) => WHO.every((id) => p[id].feetY === 147 && p[id].x > 356),
      (p) => p.cat.feetY < 90 && p.cat.x < 80,
      (p) => p.cat.pose === 'gaze' && p.cat.x < 44,
    ];
    for (const out of cases) {
      const life = createLife(3);
      runUntil(life, INPUTS, out);
      let before = life.picture;
      for (let step = 0; step < COME_IN * 5; step++) {
        life.update(0.2, wet);
        const after = life.picture;
        expect(faults(after)).toEqual([]);
        for (const id of [...WHO, 'cat'] as const) {
          if (/^sofa|jump/.test(after[id].pose + before[id].pose)) continue;
          const moved = Math.hypot(after[id].x - before[id].x, after[id].feetY - before[id].feetY);
          if (id !== 'cat') expect(moved).toBeLessThanOrEqual(18 * 0.2 + 3.01);
          else expect(moved).toBeLessThan(16);
        }
        before = after;
      }
      expect(out(before)).toBe(false);
    }
  });

  it.each(['handOver', 'dance'] as const)(
    'leaves two whole people at every moment of a %s',
    (pose) => {
      // The seed that gets there first, so that replaying it stays quick.
      const first = [1, 2, 3, 4, 5, 6, 7, 8]
        .map((seed) => ({
          seed,
          at: runUntil(createLife(seed), INPUTS, (p) => p.pair?.pose === pose),
        }))
        .reduce((a, b) => (b.at < a.at ? b : a));
      const probe = createLife(first.seed);
      for (let i = 0; i <= first.at; i++) probe.update(0.2, INPUTS);
      let lasts = 1;
      while (probe.picture.pair?.pose === pose) {
        probe.update(0.2, INPUTS);
        lasts++;
      }
      expect(lasts).toBeGreaterThan(5);
      // Every 0.2 s of a handover; a dance is long and alike, so its start and every second.
      for (let k = 0; k <= lasts; k += k < 20 ? 1 : 5) {
        const life = createLife(first.seed);
        for (let i = 0; i <= first.at + k; i++) life.update(0.2, INPUTS);
        ringAndCheck(life);
      }
    },
  );
});

describe('the rest of life', () => {
  it('places everyone at once after a long pause', () => {
    const life = createLife(5);
    runUntil(life, INPUTS, (p) => p.her.pose === 'climb' || p.him.pose === 'climb');
    life.update(3600, { ...INPUTS, mood: 'focus' });
    expect(life.picture.sofa?.pose).toBe('read');
    expect(life.picture.cat.pose).toBe('sleep');
    life.update(60, INPUTS);
    expect(life.picture.sofa?.pose).toBe('rest');
  });

  it('shows one fixed picture with less movement', () => {
    const life = createLife(5);
    for (const [mood, pose] of [
      ['focus', 'read'],
      ['rest', 'rest'],
      ['idle', 'idle'],
    ] as const) {
      life.update(1, { ...INPUTS, mood, calm: true });
      const before = life.picture;
      expect(before.sofa?.pose).toBe(pose);
      expect(before.holdMs).toBe(Infinity);
      for (let i = 0; i < 100; i++) life.update(3, { ...INPUTS, mood, calm: true });
      expect(life.picture).toEqual(before);
    }
    life.update(1, { ...INPUTS, mood: 'focus', endingSoon: true, calm: true });
    expect(life.picture.kettle.boiling).toBe(true);
    expect(life.picture.lit.kitchen).toBe(true);
  });

  it('lets stars fall and the record turn, but not in focus', () => {
    const seen = (inputs: LifeInputs) => {
      const life = createLife(2);
      let stars = 0;
      let music = 0;
      for (let t = 0; t < 1200; t += 0.25) {
        life.update(0.25, { ...inputs, music: true });
        if (life.picture.star !== undefined) stars++;
        if (life.picture.music) music++;
      }
      return { stars: stars > 0, music: music > 0 };
    };
    expect(seen(INPUTS)).toEqual({ stars: true, music: true });
    expect(seen({ ...INPUTS, mood: 'idle' })).toEqual({ stars: true, music: true });
    expect(seen({ ...INPUTS, mood: 'focus' })).toEqual({ stars: false, music: false });
    expect(seen({ ...INPUTS, calm: true }).stars).toBe(false);
  });

  it('puts the kettle on before the bell', () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const life = createLife(seed);
      for (let t = 0; t < 1500; t += 0.5) {
        life.update(0.5, { ...INPUTS, mood: 'focus', endingSoon: t >= 1440 });
      }
      expect(life.picture.kettle.boiling, `seed ${seed}`).toBe(true);
    }
  });

  it('gives hot coffee that cools down', () => {
    const life = createLife(5);
    const focus = { ...INPUTS, mood: 'focus' } as const;
    // Placed in a break: both have just filled their mugs, and stay on the sofa at the bell.
    life.update(0.2, INPUTS);
    const heats = () => life.picture.cups.map((c) => c.heat);
    expect(heats()).toEqual([2, 2]);
    const wait = (seconds: number) => {
      for (let t = 0; t < seconds; t++) life.update(1, focus);
    };
    wait(121);
    expect(heats().every((h) => h <= 2)).toBe(true);
    wait(200);
    expect(heats().every((h) => h === 0 || h === 2)).toBe(true);
  });

  it('gives the same life for the same seed, and another for another', () => {
    const trace = (seed: number) => {
      const life = createLife(seed);
      const lines: string[] = [];
      for (let i = 0; i < 1800; i++) {
        life.update(1, INPUTS);
        lines.push(JSON.stringify(life.picture));
      }
      return lines.join();
    };
    expect(trace(3)).toBe(trace(3));
    expect(trace(3)).not.toBe(trace(4));
  });
});

/** Which of the four that must be seen are to be seen now. */
const shown = ({ her, him, pair }: LifePicture): string[] => {
  const one = (test: (p: PersonPicture) => boolean) => !pair && (test(her) || test(him));
  return [
    ...(pair?.pose === 'handOver' || one((p) => p.pose === 'pour' && p.hold === 'teapot')
      ? ['tea']
      : []),
    ...(pair?.pose === 'dance' ? ['dance'] : []),
    ...(one((p) => p.pose === 'type') ? ['computer'] : []),
    ...(one((p) => p.pose === 'telescope') ? ['telescope'] : []),
  ];
};

describe('a late night', () => {
  /** Lives through this and counts the seconds with a sleeper. */
  function night(seed: number, mood: Mood, seconds: number) {
    const life = createLife(seed);
    const inputs: LifeInputs = { ...INPUTS, mood, hour: 23, lateNight: true };
    const seen = { her: 0, him: 0, both: 0, sofa: 0, cat: 0 };
    const poses = new Set<string | undefined>();
    for (let t = 0; t < seconds; t++) {
      life.update(1, inputs);
      const { her, him, cat, pair, sofa, cups } = life.picture;
      const sleeps = [sofa?.asleepHer ?? her.asleep, sofa?.asleepHim ?? him.asleep];
      if (sleeps[0]) seen.her++;
      if (sleeps[1]) seen.him++;
      if (sleeps[0] && sleeps[1]) seen.both++;
      if (cat.pose === 'sleep') seen.cat++;
      if (sofa) seen.sofa++;
      poses.add(sofa?.pose);
      for (const pose of [her.pose, him.pose, cat.pose, pair?.pose])
        expect(['type', 'dance', 'play']).not.toContain(pose);
      // a sleeper holds no mug
      for (const cup of cups) {
        const asleep = cup.who === 'her' ? sofa?.asleepHer : sofa?.asleepHim;
        if (asleep) expect(cup.where).toBe('table');
      }
    }
    return { ...seen, poses: [...poses].filter(Boolean) };
  }

  it('has one after the other nod off over the book in focus, never both', () => {
    for (const seed of [1, 2, 3]) {
      const { her, him, both, poses } = night(seed, 'focus', 1500);
      expect(her).toBeGreaterThan(120);
      expect(him).toBeGreaterThan(120);
      expect(both).toBe(0);
      expect(poses).toEqual(['read']);
    }
  });

  it('has both asleep under one blanket for much of a break', () => {
    for (const seed of [1, 2, 3, 4]) {
      const { both, poses } = night(seed, 'rest', 900);
      expect(both, `seed ${seed}`).toBeGreaterThan(300);
      expect(poses).toEqual(['rest']);
    }
  });

  it('lets the cat sleep more', () => {
    const asleep = (lateNight: boolean) => {
      let sum = 0;
      for (const seed of [1, 2, 3, 4, 5]) {
        const life = createLife(seed);
        for (let t = 0; t < 3000; t++) {
          life.update(1, { ...INPUTS, lateNight });
          if (life.picture.cat.pose === 'sleep') sum++;
        }
      }
      return sum;
    };
    expect(asleep(true)).toBeGreaterThan(asleep(false) * 1.3);
  });
});

describe('what must be seen', () => {
  it.each([1, 2, 3, 4, 5, 6])(
    'shows one in the first minute of every break, all four in four breaks (seed %i)',
    (seed) => {
      const life = createLife(seed);
      const hour = seed * 4 - 3;
      // each seed under another sky, three of them wet
      const outside = SKIES[(seed * 5) % SKIES.length] as Outside;
      const run = (seconds: number, mood: Mood) => {
        const seen = new Set<string>();
        for (let t = 0; t < seconds; t += 0.5) {
          life.update(0.5, { ...INPUTS, mood, hour, outside, endingSoon: false });
          if (t < 60) for (const name of shown(life.picture)) seen.add(name);
        }
        return seen;
      };
      run(30, 'idle');
      const breaks = Array.from({ length: 8 }, () => {
        run(1500, 'focus');
        return run(300, 'rest');
      });
      expect(breaks.map((seen) => seen.size > 0)).toEqual(breaks.map(() => true));
      for (let from = 0; from + 4 <= breaks.length; from++) {
        const four = breaks.slice(from, from + 4).flatMap((seen) => [...seen]);
        expect([...new Set(four)].sort()).toEqual(['computer', 'dance', 'tea', 'telescope']);
      }
    },
  );

  it('comes round to all of them in a long time without the timer', () => {
    for (const seed of [1, 2, 3]) {
      const life = createLife(seed);
      const seen = new Set<string>();
      for (let t = 0; t < 3600; t++) {
        life.update(1, { ...INPUTS, mood: 'idle', hour: 12 });
        for (const name of shown(life.picture)) seen.add(name);
      }
      expect([...seen].sort(), `seed ${seed}`).toEqual(['computer', 'dance', 'tea', 'telescope']);
    }
  });
});
