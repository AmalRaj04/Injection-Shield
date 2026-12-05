import { describe, expect, it } from 'vitest';
import { ENGINE_VERSION, RULESET_VERSION } from './version';

describe('version', () => {
  it('exposes semver strings', () => {
    expect(ENGINE_VERSION).toMatch(/^\d{1,4}\.\d{1,4}\.\d{1,4}$/);
    expect(RULESET_VERSION).toMatch(/^\d{1,4}\.\d{1,4}\.\d{1,4}$/);
  });
});
