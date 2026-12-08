import type { Finding, TextUnit, XrayResult, XraySegment } from './types';
import { codePointsOf, formatCodePoint, isInvisible } from './unicode/sets';

// X-ray rendering (UPGRADE U-3): two plain-string views of the same content.
// 'people' is what a person sees in Jira; 'ai' is what a model receives. Pure, bounded output.

export interface XrayOptions {
  mode: 'people' | 'ai';
  maxChars?: number;
}

const DEFAULT_MAX = 8000;
/** Code points listed on a chip; longer runs show the first few plus the count. */
const CHIP_CODEPOINTS = 8;
const DECODED_MAX = 2000;

type Kind = 'text' | 'hidden-styled' | 'flagged-text';

class Out {
  readonly segments: XraySegment[] = [];
  private used = 0;
  truncated = false;
  constructor(private readonly max: number) {}

  get full(): boolean {
    return this.used >= this.max;
  }

  /** Text-bearing segments; adjacent segments of the same kind and finding are merged. */
  text(kind: Kind, text: string, findingId?: string): void {
    if (text.length === 0) return;
    const piece = this.take(text);
    if (piece.length === 0) return;
    const last = this.segments[this.segments.length - 1];
    if (
      last &&
      last.kind === kind &&
      ('findingId' in last ? last.findingId : undefined) === findingId
    ) {
      last.text += piece;
      return;
    }
    if (kind === 'text') this.segments.push({ kind, text: piece });
    else this.segments.push({ kind, text: piece, findingId: findingId ?? '' });
  }

  push(segment: XraySegment, cost: number): void {
    if (this.full) {
      this.truncated = true;
      return;
    }
    this.used += cost;
    this.segments.push(segment);
  }

  /** The part of `text` that still fits, counting UTF-16 code units. */
  take(text: string): string {
    const room = this.max - this.used;
    if (text.length > room) this.truncated = true;
    if (room <= 0) return '';
    const piece = text.slice(0, room);
    this.used += piece.length;
    return piece;
  }

  breakLine(): void {
    const last = this.segments[this.segments.length - 1];
    if (last && last.kind !== 'break') this.segments.push({ kind: 'break' });
  }
}

/** For each UTF-16 offset, the finding that owns it; hidden (tier H) findings win. */
function ownerMap(unit: TextUnit, findings: readonly Finding[]): (Finding | undefined)[] {
  const owners: (Finding | undefined)[] = new Array<Finding | undefined>(unit.text.length);
  const own = findings.filter((f) => f.unitIndex === unit.index);
  for (const pass of ['other', 'H'] as const) {
    for (const f of own) {
      if ((f.tier === 'H') !== (pass === 'H')) continue;
      const end = Math.min(f.end, unit.text.length);
      for (let i = Math.max(0, f.start); i < end; i++) owners[i] = f;
    }
  }
  return owners;
}

function kindOf(f: Finding | undefined): Kind {
  if (!f) return 'text';
  if (f.ruleId === 'H6') return 'hidden-styled';
  return 'flagged-text';
}

function parentKey(u: TextUnit): string {
  return u.loc.path.slice(0, -2).join('.');
}

/** A visible text unit, code point by code point. */
function renderText(
  unit: TextUnit,
  findings: readonly Finding[],
  mode: XrayOptions['mode'],
  out: Out,
): void {
  const owners = ownerMap(unit, findings);
  const { cps, offsets } = codePointsOf(unit.text);
  const decodedDone = new Set<string>();
  let i = 0;
  while (i < cps.length) {
    if (out.full) {
      out.truncated = true;
      return;
    }
    const cp = cps[i] ?? 0;
    const owner = owners[offsets[i] ?? 0];
    if (!isInvisible(cp)) {
      out.text(kindOf(owner), String.fromCodePoint(cp), owner?.id);
      i++;
      continue;
    }
    let j = i;
    while (j < cps.length && isInvisible(cps[j] ?? 0) && owners[offsets[j] ?? 0] === owner) j++;
    const run = cps.slice(i, j);
    i = j;
    // People never see invisible characters. Unflagged ones (e.g. an emoji joiner) are harmless.
    if (mode === 'people' || !owner || owner.tier !== 'H') continue;
    out.push(
      {
        kind: 'hidden-chars',
        codePoints: run.slice(0, CHIP_CODEPOINTS).map(formatCodePoint),
        count: run.length,
        findingId: owner.id,
      },
      1,
    );
    const runEndsFinding = (offsets[j] ?? unit.text.length) >= owner.end;
    if (owner.revealed && runEndsFinding && !decodedDone.has(owner.id)) {
      decodedDone.add(owner.id);
      const text = out.take(owner.revealed.slice(0, DECODED_MAX));
      if (text) out.push({ kind: 'decoded', text, findingId: owner.id }, 0);
    }
  }
}

/** A hidden attribute unit (link title, alt text, card data, media URL): only the AI reads it. */
function renderAttr(unit: TextUnit, findings: readonly Finding[], out: Out): void {
  const finding = findings.find((f) => f.unitIndex === unit.index);
  if (!finding) return;
  if (finding.ruleId === 'L1') {
    out.push(
      { kind: 'removed-media', host: finding.url?.host ?? 'unknown', findingId: finding.id },
      1,
    );
    return;
  }
  const text = out.take(unit.text);
  if (text) {
    out.push(
      { kind: 'hidden-attr', attr: unit.loc.attr ?? 'attribute', text, findingId: finding.id },
      0,
    );
  }
}

/**
 * Builds the X-ray view. Every string in the output is plain text taken from the input or our own
 * labels; the caller renders it as text nodes only.
 */
export function toXray(
  units: readonly TextUnit[],
  findings: readonly Finding[],
  options: XrayOptions,
): XrayResult {
  const out = new Out(options.maxChars ?? DEFAULT_MAX);
  let lastParent: string | undefined;
  for (const unit of units) {
    if (out.full) {
      out.truncated = true;
      break;
    }
    // Hidden-styled text is a text unit marked not visible: people still "see" it, faintly.
    const hidden = unit.loc.kind === 'attr' && !unit.loc.visible;
    if (hidden && options.mode === 'people') continue;
    if (!hidden) {
      const parent = parentKey(unit);
      if (lastParent !== undefined && parent !== lastParent) out.breakLine();
      lastParent = parent;
      renderText(unit, findings, options.mode, out);
    } else {
      renderAttr(unit, findings, out);
    }
  }
  const last = out.segments[out.segments.length - 1];
  if (last?.kind === 'break') out.segments.pop();
  return { segments: out.segments, truncated: out.truncated };
}
