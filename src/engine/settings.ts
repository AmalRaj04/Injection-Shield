import type { EngineSettings, RuleId, Thresholds } from './types';

export const ALL_RULES: readonly RuleId[] = [
  'H1',
  'H2',
  'H3',
  'H4',
  'H5',
  'H6',
  'H8',
  'L1',
  'L2',
  'L3',
  'I1',
  'I2',
  'I3',
  'I4',
];

export const DEFAULT_THRESHOLDS: Thresholds = {
  zeroWidthRunMin: 2,
  zeroWidthCountHigh: 4,
  fillerRunMin: 2,
  brailleBlankRunMin: 3,
  softHyphenRunMin: 2,
  queryStringLongChars: 100,
  base64ParamMinChars: 32,
  hiddenAttrLongChars: 200,
  base64BlobMinChars: 200,
  nearWhiteLuminance: 0.92,
  tinyFontPt: 2,
};

export const DEFAULT_ALLOWED_DOMAINS: readonly string[] = [
  'atlassian.net',
  'atlassian.com',
  'jira.com',
  'atl-paas.net',
  'atlassian-dev.net',
  // Outlook rewrites links in emailed tickets to this host (Phase 3 decision).
  'safelinks.protection.outlook.com',
];

export function defaultEngineSettings(): EngineSettings {
  const enabledRules = Object.fromEntries(ALL_RULES.map((id) => [id, true])) as Record<
    RuleId,
    boolean
  >;
  return {
    enabledRules,
    allowedDomains: [...DEFAULT_ALLOWED_DOMAINS],
    thresholds: { ...DEFAULT_THRESHOLDS },
  };
}
