import { token } from '@atlaskit/tokens';
import type React from 'react';

// Design tokens only (U-2): no hex colours, no raw spacing.

export const stack = (gap: Parameters<typeof token>[0] = 'space.150'): React.CSSProperties => ({
  display: 'flex',
  flexDirection: 'column',
  gap: token(gap),
});

export const row: React.CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: token('space.100'),
};

export const card: React.CSSProperties = {
  ...stack('space.100'),
  padding: token('space.150'),
  borderRadius: token('radius.medium'),
  border: `${token('border.width')} solid ${token('color.border')}`,
  background: token('elevation.surface.raised'),
  boxShadow: token('elevation.shadow.raised'),
};

export const heading: React.CSSProperties = {
  font: token('font.heading.xsmall'),
  color: token('color.text'),
};

export const small: React.CSSProperties = {
  font: token('font.body.small'),
  color: token('color.text.subtle'),
};

export const body: React.CSSProperties = { font: token('font.body'), color: token('color.text') };

export const quote: React.CSSProperties = {
  margin: 0,
  padding: `${token('space.100')} ${token('space.150')}`,
  borderInlineStart: `${token('border.width.selected')} solid ${token('color.border.danger')}`,
  background: token('color.background.danger'),
  color: token('color.text'),
  font: token('font.code'),
  whiteSpace: 'pre-wrap',
  overflowWrap: 'anywhere',
};

export const pane: React.CSSProperties = {
  ...stack('space.050'),
  minWidth: 0,
  padding: token('space.100'),
  borderRadius: token('radius.small'),
  background: token('color.background.neutral.subtle'),
  border: `${token('border.width')} solid ${token('color.border')}`,
};

export const paneText: React.CSSProperties = {
  margin: 0,
  font: token('font.body'),
  color: token('color.text'),
  whiteSpace: 'pre-wrap',
  overflowWrap: 'anywhere',
  lineHeight: 1.6,
};

/** Two columns, stacking when the panel is narrower than about 400 px. */
export const split: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(min(180px, 100%), 1fr))',
  gap: token('space.100'),
};

export const skeleton = (height: string): React.CSSProperties => ({
  height,
  borderRadius: token('radius.small'),
  background: token('color.skeleton'),
});

export const table: React.CSSProperties = {
  width: '100%',
  borderCollapse: 'collapse',
  font: token('font.body'),
};

export const th: React.CSSProperties = {
  padding: `${token('space.075')} ${token('space.100')}`,
  borderBlockEnd: `${token('border.width.selected')} solid ${token('color.border')}`,
  textAlign: 'start',
  font: token('font.heading.xxsmall'),
  color: token('color.text.subtle'),
};

export const td: React.CSSProperties = {
  padding: `${token('space.075')} ${token('space.100')}`,
  borderBlockEnd: `${token('border.width')} solid ${token('color.border')}`,
  textAlign: 'start',
  verticalAlign: 'top',
};

export const input: React.CSSProperties = {
  font: token('font.body'),
  color: token('color.text'),
  background: token('color.background.input'),
  border: `${token('border.width')} solid ${token('color.border.input')}`,
  borderRadius: token('radius.small'),
  padding: `${token('space.050')} ${token('space.100')}`,
};

export const linkButton: React.CSSProperties = {
  font: token('font.body'),
  color: token('color.link'),
  background: 'none',
  border: 'none',
  padding: 0,
  cursor: 'pointer',
  textDecoration: 'underline',
};

export const page: React.CSSProperties = {
  ...stack('space.300'),
  padding: token('space.300'),
  maxWidth: '1200px',
  minWidth: '0',
};

export const grid = (min: string): React.CSSProperties => ({
  display: 'grid',
  gridTemplateColumns: `repeat(auto-fit, minmax(min(${min}, 100%), 1fr))`,
  gap: token('space.200'),
});
