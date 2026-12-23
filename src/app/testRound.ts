/** The sound a focus round plays while a sound test runs. The user's own choice is not changed. */
import type { FocusPreset } from '../audio/mix';
import type { SoundTestRecord } from '../data/db';
import { nextOption } from '../insights/soundTest';

export interface TestRound {
  testId: string;
  preset: FocusPreset;
  rated: boolean;
}

export function testRound(test: SoundTestRecord | undefined): TestRound | null {
  if (!test) return null;
  const option = nextOption(test);
  if (option === null) return null;
  return { testId: test.id, preset: test.options[option], rated: false };
}
