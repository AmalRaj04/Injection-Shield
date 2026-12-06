import type { AdfDoc, RuleId, ScanResult, Severity } from '../../src/engine/index';

export type FixtureSet = 'attack' | 'benign' | 'tricky';

export type FixtureInput =
  | { format: 'adf'; content: AdfDoc }
  | { format: 'text'; text: string }
  | { format: 'file'; path: string; kind: 'pdf' | 'docx' | 'html' };

export interface Expectation {
  verdictHint: ScanResult['verdictHint'];
  mustInclude: RuleId[];
  minSeverity: Severity;
}

/** SPEC §14.2 fixture. `expect` is required for attacks; `note` for tricky ones. */
export interface Fixture {
  id: string;
  set: FixtureSet;
  description: string;
  source: string;
  input: FixtureInput;
  expect?: Expectation;
  note?: string;
}

export const SET_DIRS: Record<FixtureSet, string> = {
  attack: 'attacks',
  benign: 'benign',
  tricky: 'tricky',
};
