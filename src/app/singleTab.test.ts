import { afterEach, expect, test, vi } from 'vitest';
import { claimTab, someTabRuns } from './singleTab';

afterEach(() => vi.unstubAllGlobals());

test('without locks this window is the only one, and stays it', async () => {
  vi.stubGlobal('navigator', {});
  const onChange = vi.fn<(isActiveTab: boolean) => void>();
  const tab = claimTab(onChange);
  // As with a lock, the answer comes later.
  expect(onChange).not.toHaveBeenCalled();
  await Promise.resolve();
  tab.takeOver();
  await Promise.resolve();
  expect(onChange.mock.calls).toEqual([[true]]);
  expect(await someTabRuns()).toBe(false);
});

test('with locks the first tab runs, and a taken one stops', async () => {
  let refuse = () => {};
  const request = vi.fn(
    (_: string, options: LockOptions, held: (lock: object | null) => unknown) => {
      held(options.steal ? {} : null);
      return new Promise((_, reject) => (refuse = () => reject(new Error('stolen'))));
    },
  );
  vi.stubGlobal('navigator', { locks: { request } });
  const onChange = vi.fn<(isActiveTab: boolean) => void>();
  claimTab(onChange).takeOver();
  refuse();
  await new Promise((done) => setTimeout(done));
  expect(onChange.mock.calls).toEqual([[false], [true], [false]]);
});
