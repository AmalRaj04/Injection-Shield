import Button from '@atlaskit/button/new';
import SectionMessage from '@atlaskit/section-message';
import Tabs, { Tab, TabList, TabPanel } from '@atlaskit/tabs';
import React, { useCallback, useEffect, useState } from 'react';
import type { IssueView, PanelResult } from '../../../src/pipeline/panel';
import { call } from '../../shared/src/call';
import {
  cardsFor,
  formatTime,
  headerFor,
  panelMode,
  TAGLINE,
  threatSource,
} from '../../shared/src/view';
import { SourcePanel } from './SourcePanel';
import { row, skeleton, small, stack } from '../../shared/src/styles';
import { ThreatCard } from './ThreatCard';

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
      <SectionMessage appearance="information" title="This project is not protected">
        A Jira admin can turn on Injection Shield for this project in the app settings.
      </SectionMessage>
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
  const header = headerFor(view);
  return (
    <div style={stack('space.200')}>
      {top ? <ThreatCard source={top} at={top.lastScanAt} now={now()} /> : null}
      <SectionMessage appearance={header.appearance}>{header.text}</SectionMessage>
      {notice ? (
        <SectionMessage appearance="information" title="Update">
          {notice}
        </SectionMessage>
      ) : null}
      {sources.length === 1 && sources[0] ? (
        <SourcePanel source={sources[0]} canEdit={view.canEdit} onNotice={onNotice} />
      ) : (
        <Tabs id="shield-sources">
          <TabList>
            {sources.map((s) => (
              <Tab key={s.sourceKey}>{s.label}</Tab>
            ))}
          </TabList>
          {sources.map((s) => (
            <TabPanel key={s.sourceKey}>
              <div style={{ width: '100%' }}>
                <SourcePanel source={s} canEdit={view.canEdit} onNotice={onNotice} />
              </div>
            </TabPanel>
          ))}
        </Tabs>
      )}
      <div style={row}>
        <span style={small}>Last scan: {formatTime(view.lastScanAt)}</span>
        {refresh}
      </div>
    </div>
  );
}
