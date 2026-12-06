import type { Finding, TextUnit, Thresholds } from '../types';
import { makeFinding } from './registry';

const URL_ATTRS = new Set(['link.href', 'url']);

/** Hidden attributes H8 inspects: link title, media alt, card data (URLs are L2's job). */
export function isHiddenAttr(u: TextUnit): boolean {
  return u.loc.kind === 'attr' && !u.loc.visible && !URL_ATTRS.has(u.loc.attr ?? '');
}

/**
 * H8: a hidden attribute that contains an instruction (its unit index is in `instructionUnits`) or
 * is longer than `hiddenAttrLongChars`.
 */
export function h8HiddenAttr(
  units: readonly TextUnit[],
  instructionUnits: ReadonlySet<number>,
  t: Thresholds,
): Finding[] {
  return units
    .filter(
      (u) =>
        isHiddenAttr(u) && (instructionUnits.has(u.index) || u.text.length > t.hiddenAttrLongChars),
    )
    .map((u) =>
      makeFinding({
        ruleId: 'H8',
        severity: 'high',
        unitIndex: u.index,
        start: 0,
        end: u.text.length,
        neutralizable: true,
      }),
    );
}
