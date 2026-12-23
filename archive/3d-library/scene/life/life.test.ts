import { describe, expect, it } from 'vitest';
import type { Mood } from '../mood';
import { ACTORS, CATALOGUE, dayPart, type Activity, type ActorId } from './activities';
import { BODY, MAX_STEP, PATIENCE, WALK_SPEED, createLife, nearest, type Life } from './life';
import { SPOTS, type Spot } from './places';
import { inSight } from './sight';
import { blocked, findRoute } from './routes';

const DT = 0.2;

/** A real day: 25 minutes of focus, 5 of rest, a long rest after every fourth round, pauses now and then. */
function day(hours: number): { mood: Mood; seconds: number }[] {
  const phases: { mood: Mood; seconds: number }[] = [{ mood: 'idle', seconds: 120 }];
  for (let round = 1, total = 120; total < hours * 3600; round++) {
    const rest = round % 4 ? 300 : 900;
    phases.push({ mood: 'focus', seconds: 1500 }, { mood: 'rest', seconds: rest });
    if (round % 3 === 0) phases.push({ mood: 'idle', seconds: 200 });
    total += 1500 + rest;
  }
  return phases;
}

const SEATS: Spot[] = Object.values(SPOTS).filter(
  (s: Spot) => s.y > 0 || s.from.x !== s.x || s.from.z !== s.z,
);

/** Positions are free floor unless someone is on a seat or stepping on or off one. */
const onFurniture = (life: Life, id: ActorId) => {
  const { x, z } = life.actors[id];
  return SEATS.some((s) => {
    const dx = s.x - s.from.x;
    const dz = s.z - s.from.z;
    const along = ((x - s.from.x) * dx + (z - s.from.z) * dz) / (dx * dx + dz * dz || 1);
    const t = Math.max(0, Math.min(1, along));
    return Math.hypot(x - s.from.x - dx * t, z - s.from.z - dz * t) < 0.01;
  });
};

const shared = (activity: Activity) => activity.roles.filter((r) => r.who === 'person').length > 1;

function simulate(seed: number, hours: number, startHour: number) {
  const life = createLife(seed);
  const problems: string[] = [];
  const trace: string[] = [];
  const kettles: number[] = [];
  const seen = new Set<string>();
  let changes = 0;
  let steps = 0;
  let catSeen = 0;
  let now = 0;
  for (const { mood, seconds } of day(hours)) {
    let previous = ACTORS.map((id) => life.actors[id].activity);
    let lastChange: number | undefined;
    let busyFor = 0;
    let kettleAt: number | undefined;
    let arrivedAt: number | undefined;
    for (let t = DT; t <= seconds; t += DT) {
      now += DT;
      const hour = Math.floor(startHour + now / 3600) % 24;
      const endingSoon = mood === 'focus' && seconds - t <= 60;
      const before = ACTORS.map((id) => ({ x: life.actors[id].x, z: life.actors[id].z }));
      life.update(DT, { mood, endingSoon, calm: false, hour });
      const report = (text: string) =>
        problems.push(`seed ${seed} ${mood} at ${now.toFixed(1)}: ${text}`);

      const changed = ACTORS.filter((id, i) => life.actors[id].activity !== previous[i]);
      previous = ACTORS.map((id) => life.actors[id].activity);
      if (changed.length) {
        const started = [...new Set(changed.map((id) => life.actors[id].activity))];
        for (const activity of started) {
          seen.add(activity.name);
          if (activity.name !== 'kettle' && activity.rest !== (mood === 'rest'))
            report(`${activity.name} does not fit the mood`);
          if (activity.parts && !activity.parts.includes(dayPart(hour)))
            report(`${activity.name} does not fit ${dayPart(hour)}`);
          // Partners arrive in an activity together.
          const members = ACTORS.filter((id) => life.actors[id].activity === activity);
          if (shared(activity) && members.filter((id) => id !== 'cat').length !== 2)
            report(`${activity.name} has ${members.join()}`);
        }
        if (mood !== 'rest' && t > DT * 1.5) {
          if (started.length > 1)
            report(`${started.map((a) => a.name).join(' and ')} started together`);
          changes++;
          if (mood === 'focus' && lastChange !== undefined) {
            const gap = t - lastChange;
            if (gap < 39.9 || (!endingSoon && gap > 150))
              report(`${gap.toFixed(1)} s between changes`);
          }
        }
        lastChange = t;
      }

      ACTORS.forEach((id, i) => {
        const actor = life.actors[id];
        const speed =
          Math.hypot(
            actor.x - (before[i] as { x: number; z: number }).x,
            actor.z - (before[i] as { x: number; z: number }).z,
          ) / DT;
        if (now > DT && speed > WALK_SPEED + 1e-6) report(`${id} moved at ${speed.toFixed(2)}`);
        if (actor.pose === 'walk' && !onFurniture(life, id)) {
          if (blocked(actor.x, actor.z, BODY[id] - 0.06)) report(`${id} walks into furniture`);
        }
        for (const other of ACTORS.slice(i + 1)) {
          const o = life.actors[other];
          const d = Math.hypot(actor.x - o.x, actor.z - o.z);
          // The cat may climb onto someone's lap.
          const onLap = other === 'cat' && o.y > 0.2 && actor.y > 0;
          if (d < nearest(id, other) - 0.03 && !onLap)
            report(
              `${id} inside ${other}: ${d.toFixed(2)} ${actor.activity.name} ${actor.pose} ${actor.x.toFixed(2)},${actor.z.toFixed(2)},${actor.y.toFixed(2)} / ${o.activity.name} ${o.pose} ${o.x.toFixed(2)},${o.z.toFixed(2)},${o.y.toFixed(2)}`,
            );
        }
      });
      const { cat } = life.actors;
      steps++;
      if (inSight(cat.x, cat.y, cat.z)) catSeen++;
      const laps = [life.actors.personA, life.actors.personB];
      if (cat.y > 0.7 && !cat.busy && !laps.some((p) => Math.hypot(p.x - cat.x, p.z - cat.z) < 0.5))
        problems.push(`seed ${seed} at ${now.toFixed(1)}: the cat sits on nobody's lap`);
      if (!ACTORS.some((id) => life.actors[id].busy)) arrivedAt ??= t;
      busyFor = ACTORS.some((id) => life.actors[id].busy) ? busyFor + DT : 0;
      if (busyFor > PATIENCE * 2.5) {
        report(`stuck: ${ACTORS.map((id) => life.actors[id].activity.name).join()}`);
        busyFor = 0;
      }
      if (endingSoon && life.kettle) kettleAt ??= 60 - (seconds - t);
      if (t % 20 < DT) trace.push(ACTORS.map((id) => life.actors[id].x.toFixed(3)).join());
    }
    // Everyone has arrived soon after the mood changed.
    if ((arrivedAt ?? Infinity) > 21)
      problems.push(`seed ${seed} ${mood} until ${now.toFixed(0)}: settled after ${arrivedAt} s`);
    if (mood === 'focus') kettles.push(kettleAt ?? Infinity);
  }
  return {
    problems: problems.slice(0, 8),
    trace: trace.join(),
    changes,
    kettles,
    seen,
    catSeen: catSeen / steps,
  };
}

describe('life in the library', () => {
  const seenAnywhere = new Set<string>();

  it.each([
    [1, 8],
    [7, 9],
    [42, 16],
    [1234, 21],
  ])(
    'lives through 8 hours without trouble (seed %i, from %i:00)',
    (seed, hour) => {
      const { problems, changes, kettles, seen, catSeen } = simulate(seed, 8, hour);
      expect(catSeen).toBeGreaterThan(0.8);
      seen.forEach((name) => seenAnywhere.add(name));
      expect(problems).toEqual([]);
      expect(changes).toBeGreaterThan(200);
      expect(Math.max(...kettles)).toBeLessThan(58);
      expect(seen.size).toBeGreaterThanOrEqual(8);
    },
    60_000,
  );

  it('gets round to every activity', () => {
    expect(CATALOGUE.map((a) => a.name).filter((n) => !seenAnywhere.has(n))).toEqual([]);
  });

  it('gives the same life for the same seed, and another for another', () => {
    expect(simulate(3, 1, 9).trace).toBe(simulate(3, 1, 9).trace);
    expect(simulate(3, 1, 9).trace).not.toBe(simulate(4, 1, 9).trace);
  });

  const inputs = { mood: 'focus', endingSoon: false, calm: false, hour: 10 } as const;

  it('does not jump after a long pause', () => {
    const life = createLife(5);
    life.update(DT, inputs);
    life.update(DT, { ...inputs, mood: 'rest' });
    const before = ACTORS.map((id) => ({ x: life.actors[id].x, z: life.actors[id].z }));
    life.update(3600, { ...inputs, mood: 'rest' });
    ACTORS.forEach((id, i) => {
      const moved = Math.hypot(
        life.actors[id].x - (before[i] as { x: number; z: number }).x,
        life.actors[id].z - (before[i] as { x: number; z: number }).z,
      );
      expect(moved).toBeLessThanOrEqual(WALK_SPEED * MAX_STEP + 1e-6);
    });
  });

  it('places everyone at once when motion is reduced', () => {
    const life = createLife(5);
    life.update(DT, { ...inputs, calm: true });
    expect(life.actors.personA.pose).toBe('sit');
    life.update(DT, { ...inputs, calm: true, mood: 'rest' });
    for (const id of ACTORS) expect(life.actors[id].activity.rest).toBe(true);
    expect([life.actors.personA.x, life.actors.personB.x].sort((a, b) => a - b)).toEqual([
      SPOTS.sofaLeft.x,
      SPOTS.sofaRight.x,
    ]);
    expect(ACTORS.some((id) => life.actors[id].busy)).toBe(false);
    life.update(DT, { ...inputs, calm: true, endingSoon: true });
    expect(life.kettle).toBe(true);
  });

  it('keeps every place of the cat in plain sight, except the ways out', () => {
    const places = CATALOGUE.flatMap((a) => a.roles.filter((r) => r.who === 'cat'))
      .map((r) => (r.steps[r.steps.length - 1] as { at: keyof typeof SPOTS }).at)
      .filter((at) => !at.startsWith('out'));
    const hidden = [...new Set(places)].filter((at) => {
      const { x, y, z } = SPOTS[at] as Spot;
      return !inSight(x, y, z);
    });
    expect(hidden).toEqual([]);
  });

  it('can walk from every spot to every other', () => {
    for (const [a, from] of Object.entries(SPOTS)) {
      for (const [b, to] of Object.entries(SPOTS)) {
        expect(findRoute(from.from, to.from, BODY.personA), `${a} to ${b}`).toBeDefined();
      }
    }
  });
});
