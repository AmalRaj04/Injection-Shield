import SectionMessage from '@atlaskit/section-message';
import Toggle from '@atlaskit/toggle';
import React, { useEffect, useState } from 'react';
import type { PanelResult, SourceDetail, SourceView } from '../../../src/pipeline/panel';
import { call } from '../../shared/src/call';
import { Actions } from './Actions';
import { Findings } from './Findings';
import { row, skeleton, small, split, stack } from '../../shared/src/styles';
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

export function SourcePanel(props: {
  source: SourceView;
  canEdit: boolean;
  onNotice: (text: string, refresh: boolean) => void;
}): React.JSX.Element {
  const { source } = props;
  const [detail, setDetail] = useState<PanelResult<SourceDetail> | null>(null);
  const [after, setAfter] = useState(false);

  useEffect(() => {
    let live = true;
    setDetail(null);
    void call<SourceDetail>('getSourceDetail', { sourceKey: source.sourceKey }).then((r) => {
      if (live) setDetail(r);
    });
    return () => {
      live = false;
    };
  }, [source.sourceKey]);

  return (
    <div style={stack('space.150')}>
      {source.restoreConflict ? (
        <SectionMessage appearance="warning">
          The content changed after cleaning, so the restore was not applied.
        </SectionMessage>
      ) : null}
      {detail === null ? (
        <div style={stack('space.100')} aria-busy="true" aria-label="Loading X-ray">
          <div style={skeleton('16px')} />
          <div style={skeleton('96px')} />
        </div>
      ) : !detail.ok ? (
        <SectionMessage appearance="error">
          The X-ray view is not available right now.
        </SectionMessage>
      ) : (
        <>
          <Timeline steps={detail.data.timeline} />
          {detail.data.file ? (
            <span style={small}>{fileNote(detail.data.file)}</span>
          ) : (
            <div style={row}>
              <Toggle
                id={`after-${source.sourceKey}`}
                label="Show after cleaning"
                isChecked={after}
                onChange={() => setAfter(!after)}
              />
              <label htmlFor={`after-${source.sourceKey}`} style={small}>
                {after ? 'After cleaning (current content)' : 'Before cleaning (as received)'}
              </label>
            </div>
          )}
          <div style={split}>
            <XrayColumn
              title="What people see"
              hint="The ticket as it looks in Jira."
              segments={after ? detail.data.peopleViewAfter : detail.data.peopleView}
              ai={false}
              findings={detail.data.findings}
            />
            <XrayColumn
              title="What AI reads"
              hint="Everything a model receives, hidden parts included."
              segments={after ? detail.data.aiViewAfter : detail.data.aiView}
              ai
              findings={detail.data.findings}
            />
          </div>
          {detail.data.truncated ? (
            <span style={small}>Long content: only the first part is shown.</span>
          ) : null}
        </>
      )}
      <Findings source={source} />
      <Actions source={source} canEdit={props.canEdit} onNotice={props.onNotice} />
    </div>
  );
}
