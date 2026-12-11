import type { AdfMark } from './adf/types';

export type { AdfDoc, AdfMark, AdfNode } from './adf/types';

export type Tier = 'H' | 'L' | 'I';
export type Severity = 'critical' | 'high' | 'medium' | 'low' | 'info';
export type RuleId =
  'H1' | 'H2' | 'H3' | 'H4' | 'H5' | 'H6' | 'H8' | 'L1' | 'L2' | 'L3' | 'I1' | 'I2' | 'I3' | 'I4';

export type SourceType = 'summary' | 'description' | 'customfield' | 'comment' | 'attachment';
export type Verdict = 'pending' | 'clean' | 'flagged' | 'cleaned' | 'restored' | 'error';
export type Action = 'none' | 'cleaned' | 'flagged' | 'restored' | 'confirmed' | 'skipped';
export type AuthorTrust = 'untrusted' | 'trusted' | 'demo';

export interface UnitLocation {
  kind: 'text' | 'attr' | 'file';
  /** JSON path into the ADF doc, e.g. ['content', 0, 'content', 2]. */
  path: (string | number)[];
  /** For kind 'attr': 'link.href' | 'link.title' | 'alt' | 'url' | 'data' | 'text' | 'shortName' | 'title'. */
  attr?: string;
  /** False for link title, media alt, card data and hidden-styled text. */
  visible: boolean;
  page?: number;
}

export interface TextUnit {
  index: number;
  text: string;
  loc: UnitLocation;
  marks?: AdfMark[];
}

export interface Finding {
  /** `${ruleId}:${unitIndex}:${start}:${end}`, stable. */
  id: string;
  ruleId: RuleId;
  tier: Tier;
  severity: Severity;
  unitIndex: number;
  /** UTF-16 offsets within the unit text. */
  start: number;
  end: number;
  codePoints?: string[];
  /** H7 decoded hidden payload (max 2,000 chars). */
  revealed?: string;
  /** For I rules: normalized excerpt (max 200 chars). */
  matchedText?: string;
  url?: { host: string; reason: string };
  explanation: string;
  neutralizable: boolean;
}

export interface Thresholds {
  zeroWidthRunMin: number;
  zeroWidthCountHigh: number;
  fillerRunMin: number;
  brailleBlankRunMin: number;
  softHyphenRunMin: number;
  queryStringLongChars: number;
  base64ParamMinChars: number;
  hiddenAttrLongChars: number;
  base64BlobMinChars: number;
  nearWhiteLuminance: number;
  tinyFontPt: number;
}

export interface EngineSettings {
  enabledRules: Record<RuleId, boolean>;
  /** Lower-case hostnames; subdomains allowed. */
  allowedDomains: string[];
  thresholds: Thresholds;
}

export interface ScanContext {
  sourceType: SourceType;
  format: 'adf' | 'text' | 'file';
  fileKind?: 'pdf' | 'docx' | 'html' | 'text' | 'eml';
  settings: EngineSettings;
}

export interface ScanResult {
  units: TextUnit[];
  findings: Finding[];
  maxSeverity: Severity | null;
  tiers: Tier[];
  ruleIds: RuleId[];
  verdictHint: 'clean' | 'suspicious' | 'neutralizable';
  /** True when the walker hit its depth or unit cap and stopped early. */
  truncated: boolean;
  engineVersion: string;
  rulesetVersion: string;
}

export interface Change {
  findingId: string;
  kind:
    'remove-chars' | 'replace-text' | 'remove-attr' | 'replace-node' | 'unlink' | 'append-marker';
  description: string;
}

export interface NeutralizeResult<T> {
  output: T;
  changes: Change[];
  changed: boolean;
}

export interface NeutralizeOptions {
  markerText: string;
  severities: Severity[];
}

export interface DisplaySegment {
  text: string;
  kind: 'normal' | 'hidden' | 'flagged';
}

/** X-ray view segment (UPGRADE U-3). All strings are plain text; render as text nodes only. */
export type XraySegment =
  | { kind: 'text'; text: string }
  | { kind: 'hidden-chars'; codePoints: string[]; count: number; findingId: string }
  | { kind: 'decoded'; text: string; findingId: string }
  | { kind: 'hidden-styled'; text: string; findingId: string }
  | { kind: 'hidden-attr'; attr: string; text: string; findingId: string }
  | { kind: 'removed-media'; host: string; findingId: string }
  | { kind: 'flagged-text'; text: string; findingId: string }
  | { kind: 'break' };

export interface XrayResult {
  segments: XraySegment[];
  truncated: boolean;
}

// ---------- Attachment extraction output (SPEC §6), consumed by scanFile ----------

export type HiddenReason =
  | 'pdf-render-invisible'
  | 'pdf-near-white'
  | 'pdf-tiny-font'
  | 'pdf-off-page'
  | 'docx-vanish'
  | 'docx-near-white'
  | 'docx-tiny-font'
  | 'docx-same-as-shading'
  | 'docx-properties'
  | 'html-display-none'
  | 'html-visibility-hidden'
  | 'html-zero-size'
  | 'html-near-white'
  | 'html-comment'
  | 'html-non-rendered';

export interface HiddenSpan {
  start: number;
  end: number;
  reason: HiddenReason;
  page?: number;
}

export interface ExtractedFile {
  kind: 'pdf' | 'docx' | 'html' | 'text' | 'eml';
  text: string;
  hiddenSpans: HiddenSpan[];
  pages?: number;
  truncated: boolean;
  warnings: string[];
}
