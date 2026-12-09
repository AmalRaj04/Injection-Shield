import { view } from '@forge/bridge';
import React from 'react';
import { token } from '@atlaskit/tokens';
import { createRoot } from 'react-dom/client';

/** Theme first, so design tokens resolve to Jira's light or dark values before the first paint. */
export async function start(app: React.JSX.Element): Promise<void> {
  await view.theme.enable();
  const root = document.getElementById('root');
  if (!root) return;
  // Custom UI pages start with browser defaults: set the ADS body font and colour once here.
  root.style.font = token('font.body');
  root.style.color = token('color.text');
  createRoot(root).render(<React.StrictMode>{app}</React.StrictMode>);
}
