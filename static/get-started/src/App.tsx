import Button from '@atlaskit/button/new';
import Lozenge from '@atlaskit/lozenge';
import SectionMessage from '@atlaskit/section-message';
import { token } from '@atlaskit/tokens';
import { rovo, view } from '@forge/bridge';
import React, { useEffect, useState } from 'react';
import type { ProjectRef, SettingsView } from '../../../src/pipeline/admin';
import type { Capabilities } from '../../../src/pipeline/capabilities';
import type { DemoResult } from '../../../src/pipeline/demoKit';
import type { PanelResult } from '../../../src/pipeline/panel';
import { call } from '../../shared/src/call';
import { DemoResultTable } from '../../shared/src/demo';
import { card, heading, page, quote, row, small, stack } from '../../shared/src/styles';
import { CopyButton, Failure, IssueLink, LIMITS, Loading, useResolver } from '../../shared/src/ui';
import { FLAGGED_JQL, GATE_JQL, QUEUE_JQL, TAGLINE } from '../../shared/src/view';

// Get started (UPGRADE U-2, U-11): three steps with a progress tracker, capability check, limits.

/** The app id from the extension's localId (`ari:cloud:ecosystem::extension/<appId>/...`). */
export function appIdFrom(localId: unknown): string | undefined {
  if (typeof localId !== 'string') return undefined;
  return /extension\/([0-9a-f-]{36})\//.exec(localId)?.[1];
}

const mcpCommand = (appId: string | undefined) =>
  `claude mcp add --transport http injection-shield https://mcp.atlassian.com/forge/${appId ?? '<app id>'}`;

function Step(props: {
  n: number;
  title: string;
  done: boolean;
  children: React.ReactNode;
}): React.JSX.Element {
  return (
    <li style={{ ...card, listStyle: 'none' }} aria-label={`Step ${props.n}: ${props.title}`}>
      <div style={row}>
        <span
          aria-hidden
          style={{
            display: 'inline-grid',
            placeItems: 'center',
            width: token('space.400'),
            height: token('space.400'),
            borderRadius: token('radius.full'),
            background: props.done
              ? token('color.background.success.bold')
              : token('color.background.neutral'),
            color: props.done ? token('color.text.inverse') : token('color.text'),
            font: token('font.heading.small'),
          }}
        >
          {props.done ? '✓' : props.n}
        </span>
        <strong style={heading}>{props.title}</strong>
        <Lozenge appearance={props.done ? 'success' : 'default'}>
          {props.done ? 'Done' : 'To do'}
        </Lozenge>
      </div>
      {props.children}
    </li>
  );
}

function Protect(props: {
  projects: ProjectRef[];
  caps: Capabilities;
  onDone: () => void;
}): React.JSX.Element {
  const [picked, setPicked] = useState<string[]>(props.caps.protectedProjects);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const save = async () => {
    const res = await call<SettingsView>('saveSettings', { projects: picked });
    setMsg(res.ok ? { ok: true, text: 'Saved' } : { ok: false, text: res.error.message });
    if (res.ok) props.onDone();
  };
  return (
    <div style={stack('space.100')}>
      <span>Choose the service projects whose customer tickets Injection Shield should scan.</span>
      {props.projects.length === 0 ? (
        <SectionMessage appearance="warning">
          No service projects found on this site.
        </SectionMessage>
      ) : (
        props.projects.map((p) => (
          <label key={p.key} style={row}>
            <input
              type="checkbox"
              checked={picked.includes(p.key)}
              onChange={() =>
                setPicked(
                  picked.includes(p.key) ? picked.filter((k) => k !== p.key) : [...picked, p.key],
                )
              }
            />
            {p.name} ({p.key})
          </label>
        ))
      )}
      <div style={row}>
        <Button appearance="primary" onClick={() => void save()}>
          Save
        </Button>
        <span role="status" style={small}>
          {msg?.ok ? msg.text : null}
        </span>
      </div>
      {msg && !msg.ok ? <SectionMessage appearance="error">{msg.text}</SectionMessage> : null}
    </div>
  );
}

function Demo(props: { caps: Capabilities; onDone: () => void }): React.JSX.Element {
  const projectKey = props.caps.protectedProjects[0];
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<PanelResult<DemoResult> | null>(null);
  const run = async () => {
    if (!projectKey) return;
    setBusy(true);
    const r = await call<DemoResult>('runDemoKit', { projectKey });
    setRes(r);
    setBusy(false);
    if (r.ok) props.onDone();
  };
  return (
    <div style={stack('space.100')}>
      <span>
        Creates five sample tickets in {projectKey ?? 'your first protected project'} so you can see
        each kind of result in the issue panel.
      </span>
      <div style={row}>
        <Button
          appearance="primary"
          isLoading={busy}
          isDisabled={!projectKey}
          onClick={() => void run()}
        >
          Run demo kit
        </Button>
        {props.caps.demoLast ? (
          <span style={small}>
            Last run:{' '}
            {props.caps.demoLast.keys.map((k, i) => (
              <React.Fragment key={k}>
                {i > 0 ? ', ' : null}
                <IssueLink issueKey={k} />
              </React.Fragment>
            ))}
          </span>
        ) : null}
      </div>
      {res === null ? null : res.ok ? (
        <DemoResultTable result={res.data} />
      ) : (
        <Failure {...res.error} />
      )}
    </div>
  );
}

function Gate(props: { caps: Capabilities; onDone: () => void }): React.JSX.Element {
  const [done, setDone] = useState(props.caps.recipeDone);
  const [appId, setAppId] = useState<string | undefined>(undefined);
  useEffect(() => {
    view.getContext().then(
      (ctx) => setAppId(appIdFrom((ctx as { localId?: unknown }).localId)),
      () => setAppId(undefined),
    );
  }, []);
  const tick = async (value: boolean) => {
    const res = await call<{ recipeDone: boolean }>('setRecipeDone', { done: value });
    if (res.ok) {
      setDone(res.data.recipeDone);
      props.onDone();
    }
  };
  return (
    <div style={stack('space.150')}>
      <span>
        Make AI automation rules wait for the scan. In Project settings → Automation, add this JQL
        condition before your AI step:
      </span>
      <pre style={quote}>{GATE_JQL}</pre>
      <CopyButton text={GATE_JQL} label="Copy condition" />
      <span>Route flagged tickets to a person with a second rule on {FLAGGED_JQL}.</span>
      <span>
        Create a queue named <q>Flagged by Injection Shield</q> (Project settings → Queues) with:
      </span>
      <pre style={quote}>{QUEUE_JQL}</pre>
      <CopyButton text={QUEUE_JQL} label="Copy queue JQL" />
      <details>
        <summary>Optional: use Injection Shield from Claude and other MCP clients</summary>
        <ol>
          <li>
            admin.atlassian.com → Apps → Sites → your site → Connected apps → Injection Shield.
          </li>
          <li>
            Turn on the tools under Tools: <code>shield-check-ticket</code>,{' '}
            <code>shield-safe-get-ticket</code> and <code>shield-scan-text</code>.
          </li>
          <li>
            In a terminal: <code>{mcpCommand(appId)}</code>, then sign in with <code>/mcp</code>.
          </li>
        </ol>
      </details>
      <label style={row}>
        <input type="checkbox" checked={done} onChange={() => void tick(!done)} />
        I&apos;ve set up the condition and the queue
      </label>
    </div>
  );
}

function Checks(props: { caps: Capabilities; rovoOn: boolean | null }): React.JSX.Element {
  const c = props.caps;
  const items: [string, boolean | null, string][] = [
    ['Service projects on this site', c.jsmProjects > 0, `${c.jsmProjects} found`],
    [
      'Projects protected',
      c.protectedProjects.length > 0,
      c.protectedProjects.join(', ') || 'none',
    ],
    [
      'Scans in the last 30 days',
      c.activeProjects.length > 0,
      c.activeProjects.join(', ') || 'none yet',
    ],
    ['Shield status field', c.fieldPresent, c.fieldPresent ? 'installed' : 'not found'],
    [
      'Rovo on this site',
      props.rovoOn,
      props.rovoOn === null
        ? 'checking'
        : props.rovoOn
          ? 'available'
          : 'not available; Injection Shield works without it',
    ],
  ];
  return (
    <section style={card} aria-label="Capability check">
      <strong style={heading}>Capability check</strong>
      <ul style={{ margin: 0, paddingInlineStart: token('space.250') }}>
        {items.map(([label, ok, detail]) => (
          <li key={label}>
            <Lozenge appearance={ok === null ? 'default' : ok ? 'success' : 'moved'}>
              {ok === null ? '…' : ok ? 'OK' : 'Check'}
            </Lozenge>{' '}
            {label}: <span style={small}>{detail}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function App(props: { rovoEnabled?: () => Promise<boolean> }): React.JSX.Element {
  const [caps, reloadCaps] = useResolver<Capabilities>('getCapabilities', {});
  const [projects] = useResolver<ProjectRef[]>('listServiceDeskProjects', {});
  const [rovoOn, setRovoOn] = useState<boolean | null>(null);
  useEffect(() => {
    void (props.rovoEnabled ?? rovo.isEnabled)().then(setRovoOn, () => setRovoOn(false));
  }, [props.rovoEnabled]);

  let body: React.JSX.Element;
  if (!caps || !projects) body = <Loading label="Loading Get started" rows={4} />;
  else if (!caps.ok) body = <Failure {...caps.error} />;
  else if (!projects.ok) body = <Failure {...projects.error} />;
  else {
    const c = caps.data;
    const steps = [c.protectedProjects.length > 0, c.demoLast !== undefined, c.recipeDone];
    body = (
      <div style={stack('space.250')}>
        <span aria-live="polite">{steps.filter(Boolean).length} of 3 steps done</span>
        <ol style={{ ...stack('space.200'), margin: 0, padding: 0 }}>
          <Step n={1} title="Protect projects" done={steps[0] ?? false}>
            <Protect projects={projects.data} caps={c} onDone={reloadCaps} />
          </Step>
          <Step n={2} title="Run the demo kit" done={steps[1] ?? false}>
            <Demo caps={c} onDone={reloadCaps} />
          </Step>
          <Step n={3} title="Gate AI automations" done={steps[2] ?? false}>
            <Gate caps={c} onDone={reloadCaps} />
          </Step>
        </ol>
        <Checks caps={c} rovoOn={rovoOn} />
        <section style={card} aria-label="Clean or flag-only">
          <strong style={heading}>Clean or flag-only?</strong>
          <span>
            Clean removes hidden content and keeps the original so an agent can restore it.
            Flag-only never changes tickets; it labels them and adds a warning note. Change it under
            Settings on the admin page.
          </span>
        </section>
        <section style={card} aria-label="Limits">
          <strong style={heading}>Limits</strong>
          <ul style={{ margin: 0 }}>
            {LIMITS.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        </section>
      </div>
    );
  }
  return (
    <main style={page}>
      <span style={small}>Rovo and MCP bring powerful AI into your help desk. {TAGLINE}</span>
      {body}
    </main>
  );
}
