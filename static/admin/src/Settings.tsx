import Button from '@atlaskit/button/new';
import SectionMessage from '@atlaskit/section-message';
import Toggle from '@atlaskit/toggle';
import React, { useEffect, useState } from 'react';
import type { RuleId, Tier } from '../../../src/engine/types';
import type {
  DetectionInfo,
  ProjectRef,
  SettingsView,
  TextField,
} from '../../../src/pipeline/admin';
import { call } from '../../shared/src/call';
import { card, grid, heading, input, row, small, stack } from '../../shared/src/styles';
import { Failure, Loading, useResolver } from '../../shared/src/ui';
import { RULE_NAMES } from '../../shared/src/view';
import { Backfill } from './Backfill';

// Settings as grouped cards (U-2); each card saves only its own keys.

type Patch = Partial<
  Pick<
    SettingsView,
    | 'projects'
    | 'mode'
    | 'enabledRules'
    | 'allowedDomains'
    | 'markerText'
    | 'retentionDays'
    | 'customFieldIds'
    | 'scanAgentContent'
  >
>;

const TIER_NAMES: Record<Tier, string> = {
  H: 'Hidden content (cleaned)',
  L: 'Links and images (cleaned)',
  I: 'Visible instructions (flagged only)',
};

function SaveCard(props: {
  title: string;
  patch: () => Patch;
  onSaved: (s: SettingsView) => void;
  children: React.ReactNode;
}): React.JSX.Element {
  const [state, setState] = useState<{ kind: 'idle' | 'saving' | 'ok' | 'error'; text?: string }>({
    kind: 'idle',
  });
  const save = async () => {
    setState({ kind: 'saving' });
    const res = await call<SettingsView>('saveSettings', props.patch());
    if (res.ok) {
      props.onSaved(res.data);
      setState({ kind: 'ok', text: 'Saved' });
    } else {
      setState({ kind: 'error', text: res.error.message });
    }
  };
  return (
    <section style={card} aria-label={props.title}>
      <strong style={heading}>{props.title}</strong>
      {props.children}
      <div style={row}>
        <Button
          appearance="primary"
          isLoading={state.kind === 'saving'}
          onClick={() => void save()}
        >
          Save
        </Button>
        <span role="status" style={small}>
          {state.kind === 'ok' ? state.text : null}
        </span>
      </div>
      {state.kind === 'error' ? (
        <SectionMessage appearance="error">{state.text}</SectionMessage>
      ) : null}
    </section>
  );
}

export function Settings(props: { projects: ProjectRef[] }): React.JSX.Element {
  const [res] = useResolver<SettingsView>('getSettings', {});
  const [info] = useResolver<DetectionInfo>('getDetectionInfo', {});
  const [fieldsRes] = useResolver<TextField[]>('listTextFields', {});
  const textFields = fieldsRes?.ok ? fieldsRes.data : [];
  const [s, setS] = useState<SettingsView | null>(null);
  const [domains, setDomains] = useState('');
  useEffect(() => {
    if (res?.ok) {
      setS(res.data);
      setDomains(res.data.allowedDomains.join('\n'));
    }
  }, [res]);
  if (!res) return <Loading label="Loading settings" rows={5} />;
  if (!res.ok) return <Failure {...res.error} />;
  if (!s) return <Loading label="Loading settings" rows={5} />;
  const onSaved = (next: SettingsView) => setS(next);
  const toggleProject = (key: string) =>
    setS({
      ...s,
      projects: s.projects.includes(key)
        ? s.projects.filter((p) => p !== key)
        : [...s.projects, key],
    });
  const rules = info?.ok ? info.data.rules : [];

  return (
    <div style={grid('360px')}>
      <SaveCard
        title="Protection"
        onSaved={onSaved}
        patch={() => ({ projects: s.projects, mode: s.mode })}
      >
        <fieldset style={{ border: 'none', margin: 0, padding: 0, ...stack('space.050') }}>
          <legend style={small}>Service projects to protect</legend>
          {props.projects.length === 0 ? (
            <span style={small}>No service projects found.</span>
          ) : null}
          {props.projects.map((p) => (
            <label key={p.key} style={row}>
              <input
                type="checkbox"
                checked={s.projects.includes(p.key)}
                onChange={() => toggleProject(p.key)}
              />
              {p.name} ({p.key})
            </label>
          ))}
        </fieldset>
        <fieldset style={{ border: 'none', margin: 0, padding: 0, ...stack('space.050') }}>
          <legend style={small}>Mode</legend>
          <label style={row}>
            <input
              type="radio"
              name="mode"
              checked={s.mode === 'clean'}
              onChange={() => setS({ ...s, mode: 'clean' })}
            />
            Clean: remove hidden content and keep the original for review.
          </label>
          <label style={row}>
            <input
              type="radio"
              name="mode"
              checked={s.mode === 'flag-only'}
              onChange={() => setS({ ...s, mode: 'flag-only' })}
            />
            Flag-only: never change tickets, only label and warn.
          </label>
        </fieldset>
      </SaveCard>

      <SaveCard
        title="Detection rules"
        onSaved={onSaved}
        patch={() => ({ enabledRules: s.enabledRules })}
      >
        {(['H', 'L', 'I'] as Tier[]).map((tier) => (
          <fieldset
            key={tier}
            style={{ border: 'none', margin: 0, padding: 0, ...stack('space.025') }}
          >
            <legend style={small}>{TIER_NAMES[tier]}</legend>
            {rules
              .filter((r) => r.tier === tier)
              .map((r) => (
                <div key={r.ruleId} style={row}>
                  <Toggle
                    id={`rule-${r.ruleId}`}
                    label={RULE_NAMES[r.ruleId]}
                    isChecked={s.enabledRules[r.ruleId as RuleId]}
                    onChange={() =>
                      setS({
                        ...s,
                        enabledRules: { ...s.enabledRules, [r.ruleId]: !s.enabledRules[r.ruleId] },
                      })
                    }
                  />
                  <label htmlFor={`rule-${r.ruleId}`}>
                    {RULE_NAMES[r.ruleId]} ({r.ruleId})
                  </label>
                </div>
              ))}
          </fieldset>
        ))}
      </SaveCard>

      <SaveCard
        title="Allowed domains"
        onSaved={(next) => {
          onSaved(next);
          setDomains(next.allowedDomains.join('\n'));
        }}
        patch={() => ({
          allowedDomains: domains
            .split('\n')
            .map((d) => d.trim())
            .filter(Boolean),
        })}
      >
        <label htmlFor="domains" style={small}>
          Images and links on these domains are never removed. One per line, for example
          support.example.com.
        </label>
        <textarea
          id="domains"
          rows={5}
          style={input}
          value={domains}
          onChange={(e) => setDomains(e.target.value)}
        />
      </SaveCard>

      <SaveCard
        title="Customer marker"
        onSaved={onSaved}
        patch={() => ({ markerText: s.markerText })}
      >
        <label htmlFor="marker" style={small}>
          Shown in place of removed content.
        </label>
        <input
          id="marker"
          style={input}
          value={s.markerText}
          onChange={(e) => setS({ ...s, markerText: e.target.value })}
        />
      </SaveCard>

      <SaveCard
        title="Data retention"
        onSaved={onSaved}
        patch={() => ({ retentionDays: s.retentionDays })}
      >
        <label htmlFor="retention" style={small}>
          Days to keep original text for restore (7–365).
        </label>
        <input
          id="retention"
          type="number"
          min={7}
          max={365}
          style={input}
          value={s.retentionDays}
          onChange={(e) => setS({ ...s, retentionDays: Number(e.target.value) })}
        />
      </SaveCard>

      <SaveCard
        title="More to scan"
        onSaved={onSaved}
        patch={() => ({ customFieldIds: s.customFieldIds, scanAgentContent: s.scanAgentContent })}
      >
        <fieldset style={{ border: 'none', margin: 0, padding: 0, ...stack('space.050') }}>
          <legend style={small}>Text custom fields customers can fill in</legend>
          {textFields.length === 0 ? <span style={small}>No text custom fields found.</span> : null}
          {textFields.map((f) => (
            <label key={f.id} style={row}>
              <input
                type="checkbox"
                checked={s.customFieldIds.includes(f.id)}
                onChange={() =>
                  setS({
                    ...s,
                    customFieldIds: s.customFieldIds.includes(f.id)
                      ? s.customFieldIds.filter((id) => id !== f.id)
                      : [...s.customFieldIds, f.id],
                  })
                }
              />
              {f.name}
            </label>
          ))}
        </fieldset>
        <label style={row}>
          <input
            type="checkbox"
            checked={s.scanAgentContent}
            onChange={(e) => setS({ ...s, scanAgentContent: e.target.checked })}
          />
          Also scan content written by agents (flag only; never cleaned)
        </label>
      </SaveCard>

      <Backfill projects={s.projects} />
    </div>
  );
}
