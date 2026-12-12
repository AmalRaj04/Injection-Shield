import { describe, expect, it } from 'vitest';
import { badge } from './coverage-badge';

describe('coverage badge', () => {
  it('rounds down and colours by threshold', () => {
    expect(badge(93.7)).toEqual({
      schemaVersion: 1,
      label: 'coverage',
      message: '93%',
      color: 'brightgreen',
    });
    expect(badge(85)).toMatchObject({ message: '85%', color: 'green' });
    expect(badge(72.2)).toMatchObject({ color: 'yellow' });
    expect(badge(10)).toMatchObject({ color: 'red' });
  });
});
