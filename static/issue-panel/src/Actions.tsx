import Button from '@atlaskit/button/new';
import ModalDialog, {
  ModalBody,
  ModalFooter,
  ModalHeader,
  ModalTitle,
  ModalTransition,
} from '@atlaskit/modal-dialog';
import React, { useState } from 'react';
import type { SourceView } from '../../../src/pipeline/panel';
import { call } from '../../shared/src/call';
import { SUGGESTED_QUESTION } from '../../shared/src/view';
import { row, small } from './styles';

async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function Actions(props: {
  source: SourceView;
  canEdit: boolean;
  onNotice: (text: string, refresh: boolean) => void;
}): React.JSX.Element {
  const { source, canEdit, onNotice } = props;
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [question, setQuestion] = useState(false);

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
    <div>
      <div style={row}>
        {canConfirm ? (
          <Button
            isDisabled={busy}
            onClick={() => void act('confirmSource', 'Marked as reviewed. Updating…')}
          >
            Mark reviewed
          </Button>
        ) : null}
        {canEdit && source.canRestore ? (
          <Button isDisabled={busy} appearance="warning" onClick={() => setConfirming(true)}>
            Restore original
          </Button>
        ) : null}
        <Button
          appearance="subtle"
          onClick={() =>
            void copy(SUGGESTED_QUESTION).then((ok) => {
              setQuestion(!ok);
              if (ok) onNotice('Question copied. Paste it into your AI assistant.', false);
            })
          }
        >
          Copy question for AI
        </Button>
      </div>
      {question ? (
        <p style={small}>
          Copy this question into your AI assistant: <q>{SUGGESTED_QUESTION}</q>
        </p>
      ) : null}
      <ModalTransition>
        {confirming ? (
          <ModalDialog onClose={() => setConfirming(false)} width="small">
            <ModalHeader>
              <ModalTitle appearance="danger">Restore the original text?</ModalTitle>
            </ModalHeader>
            <ModalBody>
              This puts the hidden content back where AI tools can read it. Restore only if you are
              sure the content is safe.
            </ModalBody>
            <ModalFooter>
              <Button appearance="subtle" onClick={() => setConfirming(false)}>
                Cancel
              </Button>
              <Button
                appearance="danger"
                isDisabled={busy}
                onClick={() => void act('restoreSource', 'Restore queued. Updating…')}
              >
                Restore
              </Button>
            </ModalFooter>
          </ModalDialog>
        ) : null}
      </ModalTransition>
    </div>
  );
}
