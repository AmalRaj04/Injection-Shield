import { token } from '@atlaskit/tokens';
import { invoke, requestTeamworkGraph, rovo, view } from '@forge/bridge';
import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';

// Phase 5.5 Custom UI hello-world (V-17, V-20, V-23, theming). Removed at the end of the phase.

const QUERY = `query injshield_spikeLinks($queryKey: String!, $queryParams: CypherRequestParams) {
  customQuery(queryKey: $queryKey, queryParams: $queryParams, first: 25) {
    edges { node { columns { key value { __typename } } } }
  }
}`;

const box: React.CSSProperties = {
  padding: token('space.150'),
  borderRadius: token('radius.small'),
  background: token('color.background.neutral'),
  color: token('color.text'),
  font: token('font.body'),
  display: 'grid',
  gap: token('space.100'),
};

const button: React.CSSProperties = {
  padding: `${token('space.050')} ${token('space.150')}`,
  border: 'none',
  borderRadius: token('radius.small'),
  background: token('color.background.brand.bold'),
  color: token('color.text.inverse'),
  font: token('font.body'),
  cursor: 'pointer',
};

function App(): React.JSX.Element {
  const [rovoOn, setRovoOn] = useState<string>('checking…');
  const [issueAri, setIssueAri] = useState<string>('');
  const [queryKey, setQueryKey] = useState('');
  const [result, setResult] = useState<string>('');

  useEffect(() => {
    rovo.isEnabled().then(
      (on) => setRovoOn(on ? 'yes' : 'no'),
      (e: unknown) => setRovoOn(`error: ${e instanceof Error ? e.name : 'unknown'}`),
    );
    view.getContext().then(
      (ctx) => {
        const issueId = (ctx.extension as { issue?: { id?: string } }).issue?.id ?? '';
        setIssueAri(`ari:cloud:jira:${ctx.cloudId ?? ''}:issue/${issueId}`);
      },
      () => setIssueAri(''),
    );
  }, []);

  const openRovo = () =>
    rovo
      .open({
        type: 'forge',
        agentKey: 'shield-spike-agent',
        agentName: 'Shield Spike',
        prompt: 'Say hello and list your skills.',
      })
      .then(
        () => setResult('rovo.open resolved'),
        (e: unknown) =>
          setResult(`rovo.open failed: ${e instanceof Error ? e.message : 'unknown'}`),
      );

  const twgFrontend = async () => {
    try {
      const r = await requestTeamworkGraph(QUERY, { queryKey, queryParams: { id: issueAri } });
      setResult(`bridge TWG: ${JSON.stringify(r).slice(0, 600)}`);
    } catch (e) {
      setResult(`bridge TWG threw: ${e instanceof Error ? e.message : 'unknown'}`);
    }
  };

  const twgBackend = async () => {
    const r = await invoke('twg', { queryKey, issueAri });
    setResult(`resolver TWG (asUser): ${JSON.stringify(r)}`);
  };

  return (
    <div style={box}>
      <strong style={{ font: token('font.heading.small') }}>
        Injection Shield: Custom UI spike
      </strong>
      <span>Theme tokens active. Rovo enabled: {rovoOn}</span>
      <span style={{ color: token('color.text.subtle'), font: token('font.body.small') }}>
        Issue ARI: {issueAri || 'unknown'}
      </span>
      <div>
        <button type="button" style={button} onClick={() => void openRovo()}>
          Open Rovo
        </button>
      </div>
      <label>
        Persisted query key{' '}
        <input
          value={queryKey}
          onChange={(e) => setQueryKey(e.target.value)}
          aria-label="Query key"
        />
      </label>
      <div style={{ display: 'flex', gap: token('space.100') }}>
        <button type="button" style={button} onClick={() => void twgFrontend()}>
          TWG via bridge
        </button>
        <button type="button" style={button} onClick={() => void twgBackend()}>
          TWG via resolver
        </button>
      </div>
      <pre style={{ whiteSpace: 'pre-wrap', font: token('font.code'), margin: 0 }}>{result}</pre>
    </div>
  );
}

async function start(): Promise<void> {
  await view.theme.enable();
  const root = document.getElementById('root');
  if (root) createRoot(root).render(<App />);
}

void start();
