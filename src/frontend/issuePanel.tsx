import React, { useCallback, useEffect, useState } from 'react';
import ForgeReconciler, {
  Badge,
  Button,
  ButtonGroup,
  CodeBlock,
  DynamicTable,
  EmptyState,
  Heading,
  Inline,
  Lozenge,
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
  ModalTitle,
  ModalTransition,
  SectionMessage,
  Spinner,
  Stack,
  Text,
  Toggle,
} from '@forge/react';
import { invoke } from '@forge/bridge';
import type { IssueView, PanelResult, SourceDetail, SourceView } from '../pipeline/panel';
import {
  cardsFor,
  displayText,
  findingRows,
  formatTime,
  headerFor,
  panelMode,
  verdictLozenge,
} from '../../static/shared/src/view';

// Issue context panel (SPEC §12.1). Untrusted text is rendered only as plain text in Text and
// CodeBlock; never as ADF or HTML.

/** Without invoke metadata the bridge returns the resolver's value as is. */
const call = async <T,>(
  name: string,
  payload: Record<string, string> = {},
): Promise<PanelResult<T>> =>
  (await invoke<Record<string, string>, PanelResult<T>>(name, payload)) as PanelResult<T>;

const FINDINGS_HEAD = {
  cells: [
    { key: 'rule', content: 'Rule' },
    { key: 'severity', content: 'Severity' },
    { key: 'where', content: 'Where' },
    { key: 'explanation', content: 'Explanation' },
  ],
};

function Findings({ source }: { source: SourceView }): React.JSX.Element {
  const rows = findingRows(source).map((r) => ({
    key: r.key,
    cells: [
      { key: 'rule', content: <Text>{r.rule}</Text> },
      { key: 'severity', content: <Lozenge appearance={r.appearance}>{r.severity}</Lozenge> },
      { key: 'where', content: <Text>{r.where}</Text> },
      { key: 'explanation', content: <Text>{r.explanation}</Text> },
    ],
  }));
  return <DynamicTable head={FINDINGS_HEAD} rows={rows} rowsPerPage={10} />;
}

function Compare({ sourceKey }: { sourceKey: string }): React.JSX.Element {
  const [detail, setDetail] = useState<SourceDetail | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    void call<SourceDetail>('getSourceDetail', { sourceKey }).then(
      (res) => (res.ok ? setDetail(res.data) : setFailed(true)),
      () => setFailed(true),
    );
  }, [sourceKey]);
  if (failed) return <Text>Could not load the text.</Text>;
  if (!detail) return <Spinner size="small" />;
  return (
    <Inline space="space.200" shouldWrap>
      <Stack space="space.050">
        <Text weight="bold">Original</Text>
        <CodeBlock text={displayText(detail.originalDisplay)} language="text" shouldWrapLongLines />
      </Stack>
      <Stack space="space.050">
        <Text weight="bold">Current</Text>
        <CodeBlock text={displayText(detail.cleanedDisplay)} language="text" shouldWrapLongLines />
      </Stack>
    </Inline>
  );
}

function SourceCard(props: {
  source: SourceView;
  canEdit: boolean;
  onQueued: (message: string) => void;
}): React.JSX.Element {
  const { source, canEdit, onQueued } = props;
  const [showText, setShowText] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [label, appearance] = verdictLozenge(source.verdict, source.confirmed);

  const act = async (name: 'restoreSource' | 'confirmSource', done: string) => {
    setBusy(true);
    const res = await call<{ queued: true }>(name, { sourceKey: source.sourceKey }).catch(
      () => null,
    );
    setBusy(false);
    setConfirming(false);
    onQueued(res?.ok ? done : (res?.error.message ?? 'Something went wrong.'));
  };

  return (
    <Stack space="space.100">
      <Inline space="space.100" alignBlock="center">
        <Heading size="small">{source.label}</Heading>
        <Lozenge appearance={appearance}>{label}</Lozenge>
        <Badge>{source.findingCount}</Badge>
      </Inline>
      {source.restoreConflict ? (
        <SectionMessage appearance="warning">
          <Text>Content changed after cleaning; restore was not applied.</Text>
        </SectionMessage>
      ) : null}
      {source.revealedPreview ? (
        <Stack space="space.050">
          <Text weight="bold">Hidden text decoded:</Text>
          <CodeBlock text={source.revealedPreview} language="text" shouldWrapLongLines />
        </Stack>
      ) : null}
      {source.findings.length > 0 ? <Findings source={source} /> : null}
      <Toggle
        id={`compare-${source.sourceKey}`}
        label="Show original and cleaned text"
        isChecked={showText}
        onChange={() => setShowText(!showText)}
      />
      {showText ? <Compare sourceKey={source.sourceKey} /> : null}
      {canEdit ? (
        <ButtonGroup label="Actions">
          {!source.confirmed && (source.verdict === 'cleaned' || source.verdict === 'flagged') ? (
            <Button
              isDisabled={busy}
              onClick={() =>
                void act('confirmSource', 'Marked as reviewed; refresh in a few seconds.')
              }
            >
              Mark reviewed
            </Button>
          ) : null}
          {source.canRestore ? (
            <Button isDisabled={busy} appearance="warning" onClick={() => setConfirming(true)}>
              Restore original
            </Button>
          ) : null}
        </ButtonGroup>
      ) : null}
      <ModalTransition>
        {confirming ? (
          <Modal onClose={() => setConfirming(false)}>
            <ModalHeader>
              <ModalTitle appearance="danger">Restore the original text?</ModalTitle>
            </ModalHeader>
            <ModalBody>
              <Text>
                This puts the hidden content back where AI tools can read it. Only restore if you
                are sure the content is safe.
              </Text>
            </ModalBody>
            <ModalFooter>
              <Button appearance="subtle" onClick={() => setConfirming(false)}>
                Cancel
              </Button>
              <Button
                appearance="danger"
                isDisabled={busy}
                onClick={() =>
                  void act('restoreSource', 'Restore queued; refresh in a few seconds.')
                }
              >
                Restore
              </Button>
            </ModalFooter>
          </Modal>
        ) : null}
      </ModalTransition>
    </Stack>
  );
}

function App(): React.JSX.Element {
  const [result, setResult] = useState<PanelResult<IssueView> | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const load = useCallback(() => {
    setResult(null);
    void call<IssueView>('getIssueView').then(setResult, () =>
      setResult({ ok: false, error: { code: 'failed', message: 'Could not load' } }),
    );
  }, []);
  useEffect(load, [load]);

  if (!result) return <Spinner />;
  if (!result.ok) {
    return (
      <SectionMessage appearance="error">
        <Text>Injection Shield details are not available for this ticket.</Text>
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
      <EmptyState
        header="This project is not protected"
        description="A Jira admin can turn on Injection Shield for this project in the app's settings."
      />
    );
  }
  if (mode === 'not-scanned') {
    return (
      <Stack space="space.100">
        <SectionMessage appearance="information">
          <Text>
            Injection Shield hasn&apos;t scanned this ticket yet. Scans can take up to a few minutes
            after a change.
          </Text>
        </SectionMessage>
        {refresh}
      </Stack>
    );
  }
  if (mode === 'clean') {
    return (
      <Stack space="space.100">
        <SectionMessage appearance="success">
          <Text>No hidden or AI-directed content found.</Text>
        </SectionMessage>
        <Text size="small">Last scan: {formatTime(view.lastScanAt)}</Text>
        {refresh}
      </Stack>
    );
  }
  const header = headerFor(view);
  return (
    <Stack space="space.300">
      <SectionMessage appearance={header.appearance}>
        <Text>{header.text}</Text>
      </SectionMessage>
      {notice ? (
        <SectionMessage appearance="information">
          <Text>{notice}</Text>
        </SectionMessage>
      ) : null}
      {cardsFor(view).map((s) => (
        <SourceCard key={s.sourceKey} source={s} canEdit={view.canEdit} onQueued={setNotice} />
      ))}
      <Inline space="space.100" alignBlock="center">
        <Text size="small">Last scan: {formatTime(view.lastScanAt)}</Text>
        {refresh}
      </Inline>
    </Stack>
  );
}

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
