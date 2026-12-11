import Button from '@atlaskit/button/new';
import SectionMessage from '@atlaskit/section-message';
import Tabs, { Tab, TabList, TabPanel } from '@atlaskit/tabs';
import { token } from '@atlaskit/tokens';
import React, { useEffect, useState } from 'react';
import type { PanelResult, SourceDetail, SourceView } from '../../../src/pipeline/panel';
import { call } from '../../shared/src/call';
import { detailsLabel } from '../../shared/src/view';
import { row, skeleton, small, stack } from '../../shared/src/styles';
import { RestoreAction } from './Actions';
import { Findings } from './Findings';
import { Timeline } from './Timeline';
import { XrayColumn } from './Xray';

const KINDS: Record<string, string> = {
  pdf: 'PDF',
  docx: 'Word file',
  html: 'HTML file',
  text: 'text file',
};

/** Plain words for the attachment X-ray header; files are never changed. */
export function fileNote(file: NonNullable<SourceDetail['file']>): string {
  const what = KINDS[file.kind] ?? 'file';
  const pages = file.pages ? ` (${file.pages} page${file.pages === 1 ? '' : 's'})` : '';
  const part = file.partial ? ' Showing the parts around what was found.' : '';
  return `File not changed: Injection Shield never edits attachments. ${what}${pages}.${part}`;
}

const summary: React.CSSProperties = {
  cursor: 'pointer',
  font: token('font.body'),
  color: token('color.text.subtle'),
};

interface PartProps {
  source: SourceView;
  canEdit: boolean;
  reveal: boolean;
  onReveal: () => void;
  onNotice: (text: string, refresh: boolean) => void;
}

/** X-ray, findings, timeline and restore for one part, loaded when details are opened. */
function PartDetail(props: PartProps): React.JSX.Element {
  const { source } = props;
  const [detail, setDetail] = useState<PanelResult<SourceDetail> | null>(null);
  const [after, setAfter] = useState(false);

  useEffect(() => {
    let live = true;
    void call<SourceDetail>('getSourceDetail', { sourceKey: source.sourceKey }).then((r) => {
      if (live) setDetail(r);
    });
    return () => {
      live = false;
    };
  }, [source.sourceKey]);

  if (detail === null) {
    return (
      <div style={stack('space.100')} aria-busy="true" aria-label="Loading X-ray">
        <div style={skeleton('16px')} />
        <div style={skeleton('96px')} />
      </div>
    );
  }
  if (!detail.ok) {
    return (
      <SectionMessage appearance="error">The X-ray view is not available right now.</SectionMessage>
    );
  }
  const d = detail.data;
  const compare = !d.file && source.verdict === 'cleaned';
  return (
    <div style={stack('space.150')}>
      <Timeline steps={d.timeline} />
      {d.file ? <span style={small}>{fileNote(d.file)}</span> : null}
      {compare ? (
        <div style={row} role="group" aria-label="Which version">
          <Button isSelected={!after} onClick={() => setAfter(false)}>
            As received
          </Button>
          <Button isSelected={after} onClick={() => setAfter(true)}>
            Now
          </Button>
        </div>
      ) : null}
      <XrayColumn
        title="What AI reads"
        hint={
          after
            ? 'The current text, as a model receives it.'
            : 'Everything a model receives, hidden parts included.'
        }
        segments={after ? d.aiViewAfter : d.aiView}
        ai
        findings={d.findings}
        reveal={props.reveal}
        onReveal={props.onReveal}
      />
      <XrayColumn
        title="What people see"
        hint="The same text as it looks in Jira."
        segments={after ? d.peopleViewAfter : d.peopleView}
        ai={false}
        findings={d.findings}
        reveal={props.reveal}
        onReveal={props.onReveal}
      />
      {d.truncated ? <span style={small}>Long content: only the first part is shown.</span> : null}
      <Findings source={source} />
      <RestoreAction source={source} canEdit={props.canEdit} onNotice={props.onNotice} />
    </div>
  );
}

/** Collapsed technical details (U-3 X-ray, findings, timeline); nothing loads until opened. */
export function Details(props: {
  sources: readonly SourceView[];
  canEdit: boolean;
  revealed: ReadonlySet<string>;
  onReveal: (sourceKey: string) => void;
  onNotice: (text: string, refresh: boolean) => void;
}): React.JSX.Element {
  const [open, setOpen] = useState(false);
  const part = (s: SourceView) => (
    <PartDetail
      source={s}
      canEdit={props.canEdit}
      reveal={props.revealed.has(s.sourceKey)}
      onReveal={() => props.onReveal(s.sourceKey)}
      onNotice={props.onNotice}
    />
  );
  const [only] = props.sources;
  return (
    <details onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary style={summary}>{detailsLabel(props.sources)}</summary>
      {open ? (
        <div style={{ paddingBlockStart: token('space.150') }}>
          {props.sources.length === 1 && only ? (
            part(only)
          ) : (
            <Tabs id="shield-sources">
              <TabList>
                {props.sources.map((s) => (
                  <Tab key={s.sourceKey}>{s.label}</Tab>
                ))}
              </TabList>
              {props.sources.map((s) => (
                <TabPanel key={s.sourceKey}>
                  <div style={{ width: '100%' }}>{part(s)}</div>
                </TabPanel>
              ))}
            </Tabs>
          )}
        </div>
      ) : null}
    </details>
  );
}
