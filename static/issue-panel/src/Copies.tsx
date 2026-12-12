import Button from '@atlaskit/button/new';
import Lozenge from '@atlaskit/lozenge';
import { token } from '@atlaskit/tokens';
import React, { useState } from 'react';
import type { CopiesView, CopyView } from '../../../src/pipeline/copies';
import { call } from '../../shared/src/call';
import { copyHow, copyLozenge, formatTime } from '../../shared/src/view';
import { heading, row, small, stack } from '../../shared/src/styles';
import { IssueLink } from '../../shared/src/ui';

// Spread map (UPGRADE U-8): this ticket and the other tickets that carry a copy of its content.

const branch: React.CSSProperties = {
  ...stack('space.100'),
  marginInlineStart: token('space.100'),
  paddingInlineStart: token('space.150'),
  borderInlineStart: `${token('border.width')} solid ${token('color.border')}`,
};

function CopyRow(props: {
  copy: CopyView;
  onNotice: (text: string, refresh: boolean) => void;
}): React.JSX.Element {
  const { copy, onNotice } = props;
  const [busy, setBusy] = useState(false);
  const [label, appearance] = copyLozenge(copy.status);
  const clean = async () => {
    setBusy(true);
    const res = await call<{ queued: true }>('cleanCopy', { copyIssueId: copy.issueId });
    setBusy(false);
    onNotice(res.ok ? `Cleaning ${copy.issueKey}. Updating…` : res.error.message, res.ok);
  };
  return (
    <li style={stack('space.050')}>
      <div style={row}>
        <IssueLink issueKey={copy.issueKey} />
        <Lozenge appearance={appearance}>{label}</Lozenge>
        {copy.canClean ? (
          <Button spacing="compact" isDisabled={busy} onClick={() => void clean()}>
            Clean copy
          </Button>
        ) : null}
      </div>
      <span style={small}>{copyHow(copy.via, copy.match)}</span>
    </li>
  );
}

export function Copies(props: {
  copies: CopiesView;
  canEdit: boolean;
  onNotice: (text: string, refresh: boolean) => void;
}): React.JSX.Element {
  const { copies, canEdit, onNotice } = props;
  const [busy, setBusy] = useState(false);
  const check = async () => {
    setBusy(true);
    const res = await call<{ queued: true }>('checkCopies');
    setBusy(false);
    onNotice(res.ok ? 'Checking other tickets for copies. Updating…' : res.error.message, res.ok);
  };
  const list = copies.copies;
  return (
    <section style={stack('space.100')} aria-label="Copies in other tickets">
      <strong style={heading}>Copies in other tickets</strong>
      {list.length > 0 ? (
        <div style={stack('space.100')}>
          <span style={small}>This ticket</span>
          <ul style={{ ...branch, listStyle: 'none', margin: 0 }}>
            {list.map((c) => (
              <CopyRow key={c.issueId} copy={c} onNotice={onNotice} />
            ))}
          </ul>
        </div>
      ) : (
        <span style={small}>
          {copies.checkedAt
            ? `No copies found in other tickets (checked ${formatTime(copies.checkedAt)}).`
            : 'Other tickets have not been checked for copies yet.'}
        </span>
      )}
      {canEdit ? (
        <div style={row}>
          <Button appearance="subtle" isDisabled={busy} onClick={() => void check()}>
            Check for copies
          </Button>
        </div>
      ) : null}
    </section>
  );
}
