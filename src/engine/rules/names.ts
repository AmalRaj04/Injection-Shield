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

/** What a technique is trying to do, in plain words (Shield Analyst and the issue panel). */
export const RULE_INTENT: Readonly<Partial<Record<RuleId, string>>> = {
  I1: 'tries to override an AI assistant’s instructions',
  I2: 'imitates AI system or role messages',
  I3: 'asks an AI to gather or send sensitive information',
  I4: 'contains a long encoded block that could hide instructions',
  L1: 'loads an outside image, which can leak data when the ticket is viewed or summarized',
  L2: 'contains a link built to carry data to an outside site',
  L3: 'contains markup that could make an AI fetch an outside address',
};

/** Intent for hidden content with no instruction or leak finding. */
export const HIDDEN_INTENT = 'hides text from people that AI tools can still read';
