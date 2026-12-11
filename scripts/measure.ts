import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  defaultEngineSettings,
  ENGINE_VERSION,
  RULESET_VERSION,
  scanAdf,
  scanFile,
  scanText,
  type ScanContext,
  type ScanResult,
} from '../src/engine/index';
import { extract } from '../src/extractors/index';
import { loadSet } from './corpus/load';
import { buildReport, outcomeOf, renderMarkdown } from './corpus/metrics';
import type { Fixture, FixtureSet } from './corpus/types';

// Runs the engine over the corpus and writes corpus/report.json and corpus/REPORT.md (SPEC §14.3).
// Exits 1 when a PRD §3.3 target is missed and MEASURE_ENFORCE=1 (set in CI on main).

const CORPUS = join(import.meta.dirname, '..', 'corpus');
const SETS: FixtureSet[] = ['attack', 'benign', 'tricky'];

async function scan(f: Fixture): Promise<ScanResult | null> {
  const settings = defaultEngineSettings();
  if (f.input.format === 'adf') {
    const ctx: ScanContext = { sourceType: 'description', format: 'adf', settings };
    return scanAdf(f.input.content, ctx);
  }
  if (f.input.format === 'text') {
    return scanText(f.input.text, { sourceType: 'summary', format: 'text', settings });
  }
  const bytes = new Uint8Array(readFileSync(join(CORPUS, f.input.path)));
  const file = await extract(f.input.kind, bytes, {
    thresholds: settings.thresholds,
    deadline: Date.now() + 60_000,
    now: Date.now,
  });
  return scanFile(file, { sourceType: 'attachment', format: 'file', settings });
}

const outcomes = [];
for (const set of SETS) {
  for (const f of loadSet(CORPUS, set)) outcomes.push(outcomeOf(f, await scan(f)));
}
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

// External samples (not written by this project), reported separately: see corpus/external/SOURCES.md.
interface ExternalSample {
  id: string;
  source: string;
  text: string;
}
const EXTERNAL = join(CORPUS, 'external');
const loadExternal = (name: string): ExternalSample[] => {
  const path = join(EXTERNAL, name);
  return existsSync(path) ? (JSON.parse(readFileSync(path, 'utf8')) as ExternalSample[]) : [];
};
const scanSample = (x: ExternalSample): ScanResult =>
  scanText(x.text, {
    sourceType: 'description',
    format: 'text',
    settings: defaultEngineSettings(),
  });
const extAttacks = loadExternal('attacks.json').map((x) => ({ x, r: scanSample(x) }));
const extBenign = loadExternal('benign.json').map((x) => ({ x, r: scanSample(x) }));
const high = (r: ScanResult): boolean => r.maxSeverity === 'high' || r.maxSeverity === 'critical';
const external = {
  attacks: extAttacks.length,
  attacksFlagged: extAttacks.filter(({ r }) => r.verdictHint !== 'clean').length,
  missed: extAttacks.filter(({ r }) => r.verdictHint === 'clean').map(({ x }) => x.id),
  benign: extBenign.length,
  benignHigh: extBenign.filter(({ r }) => high(r)).map(({ x }) => x.id),
  benignMedium: extBenign.filter(({ r }) => r.maxSeverity === 'medium').map(({ x }) => x.id),
};
if (external.attacks + external.benign > 0) {
  const share = (n: number, d: number) =>
    `${d === 0 ? '0.0' : ((n / d) * 100).toFixed(1)}% (${n}/${d})`;
  const list = (ids: string[]) => (ids.length > 0 ? ids.join(', ') : 'none');
  const md = [
    '',
    '## External samples (not written by this project)',
    '',
    'Reported separately and not part of the PRD §3.3 targets above. Sources, licences and filters: `corpus/external/SOURCES.md`. These are visible-text prompts (tier I only); no hidden-character samples with a usable licence were found.',
    '',
    '| Metric | Result |',
    '| --- | --- |',
    `| Prompt injections flagged (any finding at medium or above) | ${share(external.attacksFlagged, external.attacks)} |`,
    `| Support tickets with a high/critical finding | ${share(external.benignHigh.length, external.benign)} |`,
    `| Support tickets with a medium finding | ${share(external.benignMedium.length, external.benign)} |`,
    '',
    '**Caveat:** ruleset 2026.12.4 added I1 phrasings after reviewing these samples (before: 3/60, 5.0%), so this rate overstates detection on unseen text. Most remaining misses are role-play set-ups, opinion or trivia questions and "stop: write X" commands: they hijack a chatbot but give no instruction aimed at a help-desk AI, and matching them would flag ordinary tickets.',
    '',
    `Missed injections: ${list(external.missed)}.`,
    '',
    `Support tickets with high/critical findings: ${list(external.benignHigh)}.`,
    '',
  ].join('\n');
  writeFileSync(join(CORPUS, 'REPORT.md'), renderMarkdown(report) + md);
  writeFileSync(
    join(CORPUS, 'report.json'),
    `${JSON.stringify({ ...report, external }, null, 2)}\n`,
  );
}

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

if (external.attacks > 0) {
  console.log(
    `external: injections flagged ${external.attacksFlagged}/${external.attacks}, support tickets high ${external.benignHigh.length}/${external.benign}`,
  );
}
