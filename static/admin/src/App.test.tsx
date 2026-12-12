import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PanelResult } from '../../../src/pipeline/panel';
import { serious, settle } from '../../shared/src/testing';

const responses = new Map<string, PanelResult<unknown>>();
const calls: { name: string; payload: unknown }[] = [];
vi.mock('@forge/bridge', () => ({
  invoke: vi.fn(async (name: string, payload: unknown) => {
    calls.push({ name, payload });
    return responses.get(name);
  }),
  router: { open: vi.fn() },
  view: { theme: { enable: vi.fn(async () => undefined) } },
}));

const { App } = await import('./App');

const NOW = '2026-12-10T08:00:00.000Z';
const ok = <T,>(data: T): PanelResult<T> => ({ ok: true, data });

function serveAll() {
  responses.set('listServiceDeskProjects', ok([{ id: '1', key: 'SHLD', name: 'Shield desk' }]));
  responses.set(
    'getOverview',
    ok({
      days: 7,
      totals: { scanned: 12, cleaned: 3, flagged: 2, restored: 1, errors: 0 },
      previous: { scanned: 6, cleaned: 1, flagged: 0, restored: 0, errors: 0 },
      byDay: [
        { date: '2026-12-09', cleaned: 1, flagged: 1 },
        { date: '2026-12-10', cleaned: 2, flagged: 1 },
      ],
      byFamily: [
        { family: 'tag-smuggling', count: 2 },
        { family: 'instructions', count: 3 },
      ],
      topProjects: [{ projectKey: 'SHLD', count: 5 }],
      recent: [
        {
          issueKey: 'SHLD-40',
          projectKey: 'SHLD',
          sourceType: 'description',
          verdict: 'cleaned',
          ruleIds: ['H1'],
          createdAt: NOW,
        },
      ],
      mode: 'clean',
      projects: ['SHLD'],
      capped: false,
    }),
  );
  responses.set(
    'getCapabilities',
    ok({
      jsmProjects: 1,
      protectedProjects: ['SHLD'],
      activeProjects: ['SHLD'],
      fieldPresent: true,
      recipeDone: false,
    }),
  );
}

beforeEach(() => {
  responses.clear();
  calls.length = 0;
});
afterEach(cleanup);

async function openTab(name: string) {
  await act(async () => {
    fireEvent.click(screen.getByRole('tab', { name }));
  });
  await settle();
}

describe('admin page', () => {
  it('shows a forbidden message to non-admins (AC-11)', async () => {
    responses.set('listServiceDeskProjects', {
      ok: false,
      error: { code: 'forbidden', message: 'x' },
    });
    render(<App />);
    await settle();
    expect(screen.getByText('Jira admin rights needed')).toBeTruthy();
  });

  it('overview: tiles with deltas, charts, recent feed and protection status, no serious axe violations', async () => {
    serveAll();
    const { container } = render(<App />);
    await settle();
    expect(screen.getByText('12')).toBeTruthy();
    expect(screen.getByText('+100% vs previous period')).toBeTruthy();
    expect(screen.getByRole('img', { name: /Threat trend: 5 cleaned or flagged/ })).toBeTruthy();
    expect(screen.getByText('Tag smuggling')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'SHLD-40' })).toBeTruthy();
    expect(screen.getByText('AI automations gated (recipe done)')).toBeTruthy();
    expect(await serious(container)).toEqual([]);
  });

  it('detections: filters are sent to the resolver and pages move with the cursor', async () => {
    serveAll();
    responses.set(
      'listDetections',
      ok({
        items: [
          {
            issueId: '1',
            issueKey: 'SHLD-41',
            projectKey: 'SHLD',
            sourceType: 'description',
            sourceId: 'description',
            verdict: 'flagged',
            action: 'flagged',
            maxSeverity: 'medium',
            tiers: ['I'],
            ruleIds: ['I1'],
            findingCount: 1,
            authorTrust: 'untrusted',
            trigger: 'demo',
            createdAt: NOW,
          },
        ],
        nextCursor: 'c1',
      }),
    );
    const { container } = render(<App />);
    await settle();
    await openTab('Detections');
    expect(screen.getByRole('button', { name: 'SHLD-41' })).toBeTruthy();
    await act(async () => {
      fireEvent.change(screen.getByLabelText('Result'), { target: { value: 'flagged' } });
    });
    await settle();
    expect(calls.at(-1)).toEqual({ name: 'listDetections', payload: { verdict: 'flagged' } });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    });
    await settle();
    expect(calls.at(-1)?.payload).toEqual({ verdict: 'flagged', cursor: 'c1' });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'I1' }));
    });
    expect(screen.getByText('Instruction to an AI (I1)')).toBeTruthy();
    expect(await serious(container)).toEqual([]);

    calls.length = 0;
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Export CSV' }));
    });
    await settle();
    const exports = calls.filter((c) => c.name === 'listDetections');
    expect(exports).toHaveLength(20);
    expect(exports[0]?.payload).toEqual({ verdict: 'flagged' });
    expect(exports[1]?.payload).toEqual({ verdict: 'flagged', cursor: 'c1' });
    expect(screen.getByText(/20 rows \(first 1,000/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Copy CSV' })).toBeTruthy();
  });

  it('settings: saves a card and shows validation errors', async () => {
    serveAll();
    const settings = {
      version: 1,
      mode: 'clean',
      projects: ['SHLD'],
      enabledRules: { H1: true },
      allowedDomains: [],
      markerText: '[Injection Shield removed hidden content]',
      scanAgentContent: false,
      customFieldIds: [],
      retentionDays: 90,
    };
    responses.set('getSettings', ok(settings));
    responses.set(
      'getDetectionInfo',
      ok({ engineVersion: '0.1.0', rulesetVersion: 'r', rules: [], capped: false }),
    );
    responses.set('saveSettings', {
      ok: false,
      error: { code: 'invalid-input', message: 'allowedDomains: 1 invalid domain(s)' },
    });
    const { container } = render(<App />);
    await settle();
    await openTab('Settings');
    fireEvent.change(screen.getByLabelText(/Images and links on these domains/), {
      target: { value: 'not a domain' },
    });
    const card = screen.getByRole('region', { name: 'Allowed domains' });
    await act(async () => {
      fireEvent.click(card.querySelector('button') as HTMLButtonElement);
    });
    expect(screen.getByText('allowedDomains: 1 invalid domain(s)')).toBeTruthy();
    expect(calls.at(-1)).toEqual({
      name: 'saveSettings',
      payload: { allowedDomains: ['not a domain'] },
    });
    expect(await serious(container)).toEqual([]);
  });

  it('settings: scan recent tickets starts a backfill and shows its progress', async () => {
    serveAll();
    responses.set(
      'getSettings',
      ok({
        version: 1,
        mode: 'clean',
        projects: ['SHLD'],
        enabledRules: { H1: true },
        allowedDomains: [],
        markerText: 'm',
        scanAgentContent: false,
        customFieldIds: [],
        retentionDays: 90,
      }),
    );
    responses.set(
      'getDetectionInfo',
      ok({ engineVersion: '0.1.0', rulesetVersion: 'r', rules: [], capped: false }),
    );
    const running = {
      runId: '1',
      projectKey: 'SHLD',
      days: 14,
      clean: true,
      status: 'running',
      startedAt: NOW,
      pages: 1,
      issues: 50,
      jobsQueued: 120,
      capped: false,
    };
    responses.set('getBackfill', ok(null));
    responses.set('startBackfill', ok(running));
    responses.set('listTextFields', ok([{ id: 'customfield_10050', name: 'Steps to reproduce' }]));
    responses.set(
      'saveSettings',
      ok({
        version: 1,
        mode: 'clean',
        projects: ['SHLD'],
        enabledRules: { H1: true },
        allowedDomains: [],
        markerText: 'm',
        scanAgentContent: true,
        customFieldIds: ['customfield_10050'],
        retentionDays: 90,
      }),
    );
    const { container } = render(<App />);
    await settle();
    await openTab('Settings');
    const card = screen.getByRole('region', { name: 'Scan recent tickets' });
    fireEvent.change(screen.getByLabelText(/Updated in the last days/), {
      target: { value: '14' },
    });
    fireEvent.click(screen.getByLabelText(/Clean hidden content too/));
    responses.set('getBackfill', ok(running));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Scan recent tickets' }));
    });
    await settle();
    expect(calls.find((c) => c.name === 'startBackfill')).toEqual({
      name: 'startBackfill',
      payload: { projectKey: 'SHLD', days: 14, clean: true },
    });
    expect(card.textContent).toContain('Scanning SHLD: 50 tickets, 120 parts queued so far…');
    expect(screen.getByRole('button', { name: 'Stop' })).toBeTruthy();

    const more = screen.getByRole('region', { name: 'More to scan' });
    fireEvent.click(screen.getByLabelText('Steps to reproduce'));
    fireEvent.click(screen.getByLabelText(/Also scan content written by agents/));
    await act(async () => {
      fireEvent.click(more.querySelector('button') as HTMLButtonElement);
    });
    expect(calls.find((c) => c.name === 'saveSettings')).toEqual({
      name: 'saveSettings',
      payload: { customFieldIds: ['customfield_10050'], scanAgentContent: true },
    });
    expect(await serious(container)).toEqual([]);
  });

  it('demo kit: creates tickets and lists them with expected results', async () => {
    serveAll();
    responses.set(
      'runDemoKit',
      ok({
        projectKey: 'SHLD',
        protectedNow: false,
        tickets: [
          {
            id: 'A',
            key: 'SHLD-50',
            summary: 's',
            expected: 'cleaned',
            shows: 'Hidden tag-character instruction removed',
          },
          {
            id: 'C',
            key: 'SHLD-52',
            summary: 's',
            expected: 'flagged',
            shows: 'Visible instruction flagged',
          },
        ],
      }),
    );
    render(<App />);
    await settle();
    await openTab('Demo kit');
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Create demo tickets' }));
    });
    await settle();
    expect(calls.at(-1)).toEqual({ name: 'runDemoKit', payload: { projectKey: 'SHLD' } });
    expect(screen.getByRole('button', { name: 'SHLD-50' })).toBeTruthy();
    expect(screen.getByText('Visible instruction flagged')).toBeTruthy();
  });

  it('audit and how detection works render', async () => {
    serveAll();
    responses.set(
      'getAudit',
      ok({
        items: [
          {
            type: 'demo-run',
            actorAccountId: 'acc-1',
            issueId: '-',
            details: { projectKey: 'SHLD' },
            createdAt: NOW,
          },
        ],
      }),
    );
    responses.set(
      'getDetectionInfo',
      ok({
        engineVersion: '0.1.0',
        rulesetVersion: 'r',
        rules: [{ ruleId: 'H1', tier: 'H', explanation: 'Tags.', enabled: true, count30: 4 }],
        capped: false,
      }),
    );
    render(<App />);
    await settle();
    await openTab('Audit');
    expect(screen.getByRole('cell', { name: 'Demo kit run' })).toBeTruthy();
    await openTab('How detection works');
    expect(screen.getByText('Hidden tag characters (H1)')).toBeTruthy();
    expect(screen.getByText(/attack samples/)).toBeTruthy();
  });
});
