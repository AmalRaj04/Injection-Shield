// Public engine API (SPEC §5.1). Pure: no Forge, no I/O, no clock, no randomness.
export { toPlainVisible } from './adf/plaintext';
export { toDisplayText } from './display';
export { encodeTags, encodeZeroWidthBinary } from './encode';
export { stableStringify } from './hash';
export {
  DEFAULT_MARKER,
  defaultNeutralizeOptions,
  neutralizeAdf,
  neutralizeText,
} from './neutralize';
export {
  fingerprints,
  matchesCopy,
  mergeFingerprints,
  type CopyMatch,
  type Fingerprints,
} from './fingerprint';
export { scanAdf, scanFile, scanText } from './scan';
export {
  ALL_RULES,
  DEFAULT_ALLOWED_DOMAINS,
  DEFAULT_THRESHOLDS,
  defaultEngineSettings,
} from './settings';
export { HIDDEN_INTENT, RULE_INTENT, RULE_NAMES } from './rules/names';
export { RULES } from './rules/registry';
export { summarizeFindings, toSafeText, type FindingSummary, type SafeText } from './safeText';
export { ENGINE_VERSION, RULESET_VERSION } from './version';
export { toXray } from './xray';
export type * from './types';
