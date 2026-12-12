import Button from '@atlaskit/button/new';
import SectionMessage from '@atlaskit/section-message';
import React, { useCallback, useEffect, useState } from 'react';
import type { IssueView, PanelResult } from '../../../src/pipeline/panel';
import { call } from '../../shared/src/call';
import { IssueLink } from '../../shared/src/ui';
import { cardsFor, formatTime, panelMode, TAGLINE, threatSource } from '../../shared/src/view';
import { row, skeleton, small, stack } from '../../shared/src/styles';
import { Actions } from './Actions';
import { Copies } from './Copies';
import { Details } from './Details';
import { HiddenList } from './HiddenList';
import { StatusCard } from './StatusCard';

// Issue context panel (UPGRADE U-3). The status lozenge stays native (dynamicProperties).

function Loading(): React.JSX.Element {
  return (
    <div style={stack('space.100')} aria-busy="true" aria-label="Loading Injection Shield">
      <div style={skeleton('56px')} />
      <div style={skeleton('16px')} />
      <div style={skeleton('120px')} />
    </div>
  );
}

export function App(props: { now?: () => number }): React.JSX.Element {
  const now = props.now ?? Date.now;
  const [result, setResult] = useState<PanelResult<IssueView> | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [revealed, setRevealed] = useState<ReadonlySet<string>>(new Set());
  const toggle = useCallback((key: string) => {
    setRevealed((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);

  const load = useCallback(() => {
    void call<IssueView>('getIssueView').then(setResult);
  }, []);
  useEffect(load, [load]);

  const onNotice = useCallback(
    (text: string, refresh: boolean) => {
      setNotice(text);
      if (refresh) setTimeout(load, 4000);
    },
    [load],
  );

  if (!result) return <Loading />;
  if (!result.ok) {
    return (
      <SectionMessage appearance={result.error.code === 'forbidden' ? 'warning' : 'error'}>
        {result.error.code === 'forbidden'
          ? 'You do not have access to Injection Shield details for this ticket.'
          : 'Injection Shield details are not available right now. Try again in a moment.'}
      </SectionMessage>
    );
  }
  const view = result.data;
  const refresh = (
    <Button appearance="subtle" onClick={load}>
      Refresh
    </Button>
  );
  const mode = panelMode(view);

  if (mode === 'not-protected') {
    return (
      <div style={stack()}>
        {view.copyOf ? (
          <SectionMessage appearance="warning" title="Copied hidden content found">
            <span>
              This ticket contains hidden content copied from <IssueLink issueKey={view.copyOf} />.
              Do not let AI tools read it until the copied text is removed.
            </span>
          </SectionMessage>
        ) : null}
        <SectionMessage appearance="information" title="This project is not protected">
          A Jira admin can turn on Injection Shield for this project in the app settings.
        </SectionMessage>
      </div>
    );
  }
  if (mode === 'not-scanned') {
    return (
      <div style={stack()}>
        <SectionMessage appearance="information">
          Injection Shield has not scanned this ticket yet. Scans usually finish within a minute of
          a change.
        </SectionMessage>
        {refresh}
      </div>
    );
  }
  if (mode === 'team-written') {
    return (
      <div style={stack()}>
        <SectionMessage appearance="information" title="Written by your team">
          This ticket has only content from agents or apps, which Injection Shield does not scan.
          Customer comments and attachments are scanned as they arrive.
        </SectionMessage>
        {refresh}
      </div>
    );
  }
  if (mode === 'clean') {
    return (
      <div style={stack()}>
        <SectionMessage appearance="success" title="No hidden or AI-directed content found">
          {TAGLINE}
        </SectionMessage>
        <div style={row}>
          <span style={small}>Last scan: {formatTime(view.lastScanAt)}</span>
          {refresh}
        </div>
      </div>
    );
  }

  const sources = cardsFor(view);
  const top = threatSource(view);
  return (
    <div style={stack('space.200')}>
      {top ? <StatusCard source={top} now={now()} copies={view.copies.copies.length} /> : null}
      {notice ? (
        <SectionMessage appearance="information" title="Update">
          {notice}
        </SectionMessage>
      ) : null}
      <HiddenList sources={sources} revealed={revealed} onToggle={toggle} />
      <Actions sources={sources} canEdit={view.canEdit} onNotice={onNotice} />
      <Copies copies={view.copies} canEdit={view.canEdit} onNotice={onNotice} />
      <Details
        sources={sources}
        canEdit={view.canEdit}
        revealed={revealed}
        onReveal={toggle}
        onNotice={onNotice}
      />
      <div style={row}>
        <span style={small}>Last scan: {formatTime(view.lastScanAt)}</span>
        {refresh}
      </div>
    </div>
  );
}
