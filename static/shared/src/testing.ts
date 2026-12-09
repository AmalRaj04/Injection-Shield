import { act } from '@testing-library/react';
import axe from 'axe-core';

// Test helpers for Custom UI component tests. Test-only.

/** Let resolver promises and the effects they trigger settle. */
export async function settle(times = 3): Promise<void> {
  for (let i = 0; i < times; i++) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  }
}

/** Serious or critical axe violations (contrast needs real CSS, so it is checked on the site). */
export async function serious(container: HTMLElement): Promise<string[]> {
  const result = await axe.run(container, {
    rules: { 'color-contrast': { enabled: false }, region: { enabled: false } },
  });
  return result.violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map((v) => v.id);
}
