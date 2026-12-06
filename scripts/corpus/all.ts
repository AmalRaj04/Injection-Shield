import { ATTACKS } from './attacks';
import { generateBenign } from './benign';
import { TRICKY } from './tricky';
import type { Fixture, FixtureSet } from './types';

/** Every fixture the corpus should contain, by set. */
export function allFixtures(): Record<FixtureSet, Fixture[]> {
  return { attack: ATTACKS, benign: generateBenign(), tricky: TRICKY };
}
