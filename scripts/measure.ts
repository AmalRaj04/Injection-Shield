import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  defaultEngineSettings,
  ENGINE_VERSION,
  RULESET_VERSION,
  scanAdf,
  scanText,
  type ScanContext,
  type ScanResult,
} from '../src/engine/index';
import { loadSet } from './corpus/load';
import { buildReport, outcomeOf, renderMarkdown } from './corpus/metrics';
import type { Fixture, FixtureSet } from './corpus/types';

// Runs the engine over the corpus and writes corpus/report.json and corpus/REPORT.md (SPEC §14.3).
// Exits 1 when a PRD §3.3 target is missed and MEASURE_ENFORCE=1 (set in CI on main).

const CORPUS = join(import.meta.dirname, '..', 'corpus');
const SETS: FixtureSet[] = ['attack', 'benign', 'tricky'];

function scan(f: Fixture): ScanResult | null {
  const settings = defaultEngineSettings();
  if (f.input.format === 'adf') {
    const ctx: ScanContext = { sourceType: 'description', format: 'adf', settings };
    return scanAdf(f.input.content, ctx);
  }
  if (f.input.format === 'text') {
    return scanText(f.input.text, { sourceType: 'summary', format: 'text', settings });
  }
  return null;
}

const outcomes = SETS.flatMap((set) => loadSet(CORPUS, set).map((f) => outcomeOf(f, scan(f))));
const report = buildReport(outcomes, {
  engineVersion: ENGINE_VERSION,
  rulesetVersion: RULESET_VERSION,
});
writeFileSync(join(CORPUS, 'report.json'), `${JSON.stringify(report, null, 2)}\n`);
writeFileSync(join(CORPUS, 'REPORT.md'), renderMarkdown(report));
// Small numbers-only summary bundled into the admin page ("How detection works").
const summary = {
  engineVersion: report.engineVersion,
  rulesetVersion: report.rulesetVersion,
  attacks: report.detection.overall.total,
  attackRate: report.detection.overall.rate,
  hiddenRate: report.detection.hidden.rate,
  instructionRate: report.detection.byTier.I.rate,
  benign: report.benign.highFp.total,
  benignHighFpRate: report.benign.highFp.rate,
  benignMediumFpRate: report.benign.mediumFp.rate,
  tricky: report.tricky.highFp.total,
  trickyHighFpRate: report.tricky.highFp.rate,
};
writeFileSync(join(CORPUS, 'summary.json'), `${JSON.stringify(summary, null, 2)}\n`);

const pct = (r: number): string => `${(r * 100).toFixed(1)}%`;
console.log(`hidden detection ${pct(report.detection.hidden.rate)} (target ≥ 95%)`);
console.log(`visible-instruction detection ${pct(report.detection.byTier.I.rate)}`);
console.log(
  `benign high FP ${pct(report.benign.highFp.rate)} (≤ 1%), medium ${pct(report.benign.mediumFp.rate)}`,
);
console.log(`tricky high FP ${pct(report.tricky.highFp.rate)} (≤ 5%)`);
console.log(
  report.ok ? 'All PRD §3.3 targets met.' : 'PRD §3.3 targets NOT met — see corpus/REPORT.md',
);

if (!report.ok) {
  if (process.env.MEASURE_ENFORCE === '1') process.exit(1);
  console.warn('Warning only (MEASURE_ENFORCE is not 1).');
}
