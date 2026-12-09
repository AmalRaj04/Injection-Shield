import Button from '@atlaskit/button/new';
import SectionMessage from '@atlaskit/section-message';
import { router } from '@forge/bridge';
import React, { useCallback, useEffect, useState } from 'react';
import type { PanelErrorCode, PanelResult } from '../../../src/pipeline/panel';
import { call } from './call';
import { linkButton, skeleton, small, stack } from './styles';

// Small shared pieces for the admin and Get started pages.

export function Loading(props: { label: string; rows?: number }): React.JSX.Element {
  return (
    <div style={stack('space.100')} aria-busy="true" aria-label={props.label}>
      {Array.from({ length: props.rows ?? 3 }, (_, i) => (
        <div key={i} style={skeleton(i === 0 ? '32px' : '16px')} />
      ))}
    </div>
  );
}

export function Failure(props: { code: PanelErrorCode; message: string }): React.JSX.Element {
  if (props.code === 'forbidden') {
    return (
      <SectionMessage appearance="warning" title="Jira admin rights needed">
        Only Jira admins can view and change Injection Shield settings.
      </SectionMessage>
    );
  }
  return (
    <SectionMessage appearance="error" title="Something went wrong">
      {props.message}. Try again in a moment.
    </SectionMessage>
  );
}

/** Opens an issue in Jira (the page runs in an iframe, so links go through the bridge). */
export function IssueLink(props: { issueKey: string }): React.JSX.Element {
  return (
    <button
      type="button"
      style={linkButton}
      onClick={() => void router.open(`/browse/${encodeURIComponent(props.issueKey)}`)}
    >
      {props.issueKey}
    </button>
  );
}

export function CopyButton(props: { text: string; label: string }): React.JSX.Element {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  return (
    <span>
      <Button
        appearance="subtle"
        onClick={() =>
          void navigator.clipboard.writeText(props.text).then(
            () => setState('copied'),
            () => setState('failed'),
          )
        }
      >
        {props.label}
      </Button>
      <span role="status" style={small}>
        {state === 'copied' ? ' Copied' : state === 'failed' ? ' Select the text to copy it' : ''}
      </span>
    </span>
  );
}

export const LIMITS: readonly string[] = [
  'It protects what is stored in Jira; it does not sit between AI tools and Jira at read time.',
  'Files uploaded straight into an AI chat are not covered.',
  'Jira issue history keeps the original text; the current version is clean.',
  'Text inside images is not scanned.',
  'Visible-instruction rules are English-only and are flag-only by design.',
  'Agent-written content is trusted unless "scan agent content" is on.',
  'The internal warning note lowers the risk that AI follows instructions; it is not a guarantee.',
  'AI that reads a ticket in the seconds before the scan finishes, outside a gated automation, can see the original.',
];

/**
 * Loads a resolver result. `null` until the first result for this payload; `reload` refreshes in
 * the background and keeps the current data on screen until the new result arrives.
 */
export function useResolver<T>(
  name: string,
  payload: Record<string, string | number | boolean>,
): [PanelResult<T> | null, () => void] {
  const key = JSON.stringify(payload);
  const [result, setResult] = useState<PanelResult<T> | null>(null);
  const fetchNow = useCallback(() => {
    void call<T>(name, JSON.parse(key) as Record<string, unknown>).then(setResult);
  }, [name, key]);
  useEffect(() => {
    setResult(null);
    fetchNow();
  }, [fetchNow]);
  return [result, fetchNow];
}
