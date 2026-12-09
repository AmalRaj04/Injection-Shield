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

/**
 * Review actions. The restore confirmation is inline: a modal inside the narrow panel iframe
 * only fills the panel with empty space (seen on the dev site).
 */
export function Actions(props: {
  source: SourceView;
  canEdit: boolean;
  onNotice: (text: string, refresh: boolean) => void;
}): React.JSX.Element {
  const { source, canEdit, onNotice } = props;
  const [confirming, setConfirming] = useState(false);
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

  const act = async (name: 'restoreSource' | 'confirmSource', done: string) => {
    setBusy(true);
    const res = await call<{ queued: true }>(name, { sourceKey: source.sourceKey });
    setBusy(false);
    setConfirming(false);
    onNotice(res.ok ? done : res.error.message, res.ok);
  };

  const canConfirm =
    canEdit && !source.confirmed && (source.verdict === 'cleaned' || source.verdict === 'flagged');

  return (
    <div style={stack('space.100')}>
      {confirming ? (
        <SectionMessage appearance="error" title="Restore the original text?">
          <div style={stack('space.100')}>
            <span>
              This puts the hidden content back where AI tools can read it. Restore only if you are
              sure the content is safe.
            </span>
            <div style={row}>
              <Button
                appearance="danger"
                isDisabled={busy}
                onClick={() => void act('restoreSource', 'Restore queued. Updating…')}
              >
                Restore
              </Button>
              <Button appearance="subtle" onClick={() => setConfirming(false)}>
                Cancel
              </Button>
            </div>
          </div>
        </SectionMessage>
      ) : null}
      <div style={row}>
        {canConfirm ? (
          <Button
            isDisabled={busy}
            onClick={() => void act('confirmSource', 'Marked as reviewed. Updating…')}
          >
            Mark reviewed
          </Button>
        ) : null}
        {canEdit && source.canRestore && !confirming ? (
          <Button isDisabled={busy} appearance="warning" onClick={() => setConfirming(true)}>
            Restore original
          </Button>
        ) : null}
        {rovoOn ? (
          <Button appearance="subtle" onClick={askAnalyst}>
            Ask Shield Analyst
          </Button>
        ) : (
          <Button appearance="subtle" onClick={copyQuestion}>
            Copy question for AI
          </Button>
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
