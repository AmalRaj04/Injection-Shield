import Button from '@atlaskit/button/new';
import SectionMessage from '@atlaskit/section-message';
import { rovo } from '@forge/bridge';
import React, { useEffect, useState } from 'react';
import type { SourceView } from '../../../src/pipeline/panel';
import { call } from '../../shared/src/call';
import { SUGGESTED_QUESTION } from '../../shared/src/view';
import { row, small, stack } from '../../shared/src/styles';

/** Rovo chat on this site (V-23). Any failure means no: the copy fallback is always safe. */
function useRovo(): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let live = true;
    try {
      void rovo.isEnabled().then(
        (v) => live && setOn(v === true),
        () => live && setOn(false),
      );
    } catch {
      setOn(false);
    }
    return () => {
      live = false;
    };
  }, []);
  return on;
}

async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** Issue-level actions: mark every flagged or cleaned part reviewed, and ask an AI about it. */
export function Actions(props: {
  sources: readonly SourceView[];
  canEdit: boolean;
  onNotice: (text: string, refresh: boolean) => void;
}): React.JSX.Element {
  const { sources, canEdit, onNotice } = props;
  const [busy, setBusy] = useState(false);
  const [question, setQuestion] = useState(false);
  const rovoOn = useRovo();

  const copyQuestion = () =>
    void copy(SUGGESTED_QUESTION).then((ok) => {
      setQuestion(!ok);
      if (ok) onNotice('Question copied. Paste it into your AI assistant.', false);
    });

  const askAnalyst = () =>
    void rovo
      .open({
        type: 'forge',
        agentKey: 'shield-analyst',
        agentName: 'Shield Analyst',
        prompt: SUGGESTED_QUESTION,
      })
      .catch(() => copyQuestion());

  const toConfirm = sources.filter(
    (s) => !s.confirmed && (s.verdict === 'cleaned' || s.verdict === 'flagged'),
  );
  const confirmAll = async () => {
    setBusy(true);
    const results = await Promise.all(
      toConfirm.map((s) => call<{ queued: true }>('confirmSource', { sourceKey: s.sourceKey })),
    );
    setBusy(false);
    const failed = results.find((r) => !r.ok);
    onNotice(
      failed && !failed.ok ? failed.error.message : 'Marked as reviewed. Updating…',
      !failed,
    );
  };

  return (
    <div style={stack('space.100')}>
      <div style={row}>
        {canEdit && toConfirm.length > 0 ? (
          <Button appearance="primary" isDisabled={busy} onClick={() => void confirmAll()}>
            Mark reviewed
          </Button>
        ) : null}
        {rovoOn ? (
          <Button onClick={askAnalyst}>Ask Shield Analyst</Button>
        ) : (
          <Button onClick={copyQuestion}>Copy question for AI</Button>
        )}
      </div>
      {question ? (
        <p style={small}>
          Copy this question into your AI assistant: <q>{SUGGESTED_QUESTION}</q>
        </p>
      ) : null}
    </div>
  );
}

/**
 * Restore one part (inside Details: it puts the hidden content back). The confirmation is inline:
 * a modal inside the narrow panel iframe only fills the panel with empty space.
 */
export function RestoreAction(props: {
  source: SourceView;
  canEdit: boolean;
  onNotice: (text: string, refresh: boolean) => void;
}): React.JSX.Element | null {
  const { source, canEdit, onNotice } = props;
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!canEdit || !source.canRestore) return null;

  const restore = async () => {
    setBusy(true);
    const res = await call<{ queued: true }>('restoreSource', { sourceKey: source.sourceKey });
    setBusy(false);
    setConfirming(false);
    onNotice(res.ok ? 'Restore queued. Updating…' : res.error.message, res.ok);
  };

  return confirming ? (
    <SectionMessage appearance="error" title="Restore the original text?">
      <div style={stack('space.100')}>
        <span>
          This puts the hidden content back where AI tools can read it. Restore only if you are sure
          the content is safe.
        </span>
        <div style={row}>
          <Button appearance="danger" isDisabled={busy} onClick={() => void restore()}>
            Restore
          </Button>
          <Button appearance="subtle" onClick={() => setConfirming(false)}>
            Cancel
          </Button>
        </div>
      </div>
    </SectionMessage>
  ) : (
    <div style={row}>
      <Button appearance="subtle" onClick={() => setConfirming(true)}>
        Restore original…
      </Button>
    </div>
  );
}
