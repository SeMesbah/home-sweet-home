import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

test.each(['strings.ts', 'strings.patterns.ts'])('no text in %s uses the old name', (file) => {
  expect(readFileSync(new URL(file, import.meta.url), 'utf8')).not.toMatch(/\bnook\b/i);
});
