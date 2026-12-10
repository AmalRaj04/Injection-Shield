import type { RuleId } from '../types';

/** Short rule names shown to people and in AI-facing summaries. */
export const RULE_NAMES: Readonly<Record<RuleId, string>> = {
  H1: 'Hidden tag characters',
  H2: 'Hidden variation selectors',
  H3: 'Zero-width characters',
  H4: 'Text direction overrides',
  H5: 'Other invisible characters',
  H6: 'Text formatted to be invisible',
  H8: 'Hidden link title, alt text or card data',
  L1: 'External image',
  L2: 'Suspicious link',
  L3: 'Image or link markup',
  I1: 'Instruction to an AI',
  I2: 'Fake system or role text',
  I3: 'Request to send or reveal data',
  I4: 'Instruction aimed at an AI assistant',
};
