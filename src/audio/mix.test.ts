import { describe, expect, it } from 'vitest';
import { FOCUS_PRESETS, LAYERS, layerGains, mixOf, REST_PRESETS } from './mix';
import { pulseShape } from './music/pulse';

const power = (gains: ReturnType<typeof layerGains>) =>
  LAYERS.reduce((sum, id) => sum + gains[id] ** 2, 0);

describe('mix', () => {
  it('gives every preset the same total power, but for silence and the quiet snow', () => {
    const quiet: Record<string, number> = { silence: 0, quietSnow: 0.75 ** 4 };
    for (const [name, mix] of Object.entries(FOCUS_PRESETS))
      expect(power(layerGains(mix, 'focus'))).toBeCloseTo(quiet[name] ?? 1, 6);
    for (const [name, mix] of Object.entries(REST_PRESETS))
      expect(power(layerGains(mix, 'rest'))).toBeCloseTo(quiet[name] ?? 1, 6);
  });

  it('never gets louder than one layer, and a low mix stays low', () => {
    const everything = mixOf({ noise: 1, rain: 1, fire: 1, stream: 1, birds: 1, music: 1 });
    expect(power(layerGains(everything, 'focus'))).toBeCloseTo(1, 6);
    expect(layerGains(mixOf({ rain: 0.5 }), 'focus').rainRoof).toBe(0.25);
  });

  it('plays the music that belongs to the mode, and the chosen noise', () => {
    const mix = mixOf({ music: 1, noise: 1 }, { noise: 'pink' });
    expect(layerGains(mix, 'focus').focusMusic).toBeGreaterThan(0);
    expect(layerGains(mix, 'focus').restMusic).toBe(0);
    expect(layerGains(mix, 'rest').restMusic).toBeGreaterThan(0);
    expect(layerGains(mix, 'rest').pink).toBeGreaterThan(0);
    expect(layerGains(mix, 'rest').brown).toBe(0);
    expect(power(layerGains(null, 'focus'))).toBe(0);
  });

  it('starts with the pulse off, and the pulse keeps the average power', () => {
    for (const mix of [...Object.values(FOCUS_PRESETS), ...Object.values(REST_PRESETS)])
      expect(mix.pulse).toBe(false);
    const { base, swing } = pulseShape(0.3);
    expect(base ** 2 + swing ** 2 / 2).toBeCloseTo(1, 6);
    expect((base - swing) / (base + swing)).toBeCloseTo(0.7, 6);
  });
});
