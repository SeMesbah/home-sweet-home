import { afterEach, expect, test, vi } from 'vitest';
import { z } from 'zod';
import { newId } from './id';

afterEach(() => vi.unstubAllGlobals());

test('makes a random UUID with and without the help of the browser', () => {
  const ids = [newId(), newId()];
  const { crypto } = globalThis;
  vi.stubGlobal('crypto', {
    getRandomValues: (bytes: Uint8Array<ArrayBuffer>) => crypto.getRandomValues(bytes),
  });
  for (let i = 0; i < 50; i++) ids.push(newId());
  for (const id of ids) expect(z.uuidv4().safeParse(id).success).toBe(true);
  expect(new Set(ids).size).toBe(ids.length);
});
