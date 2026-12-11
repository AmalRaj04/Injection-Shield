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
  rovo: { isEnabled: vi.fn(async () => false) },
  view: {
    theme: { enable: vi.fn(async () => undefined) },
    getContext: vi.fn(async () => ({
      localId:
        'ari:cloud:ecosystem::extension/6fd514a5-47f1-4e98-b281-4a39fe02d31d/env/static/shield-get-started',
    })),
  },
}));

const { App, appIdFrom } = await import('./App');
const ok = <T,>(data: T): PanelResult<T> => ({ ok: true, data });

const caps = (over: Record<string, unknown> = {}) =>
  ok({
    jsmProjects: 1,
    protectedProjects: [],
    activeProjects: [],
    fieldPresent: true,
    recipeDone: false,
    ...over,
  });

beforeEach(() => {
  responses.clear();
  calls.length = 0;
  responses.set('listServiceDeskProjects', ok([{ id: '1', key: 'SHLD', name: 'Shield desk' }]));
});
afterEach(cleanup);

describe('Get started', () => {
  it('fresh site: 0 of 3, protect a project, Rovo shown as optional, limits listed', async () => {
    responses.set('getCapabilities', caps());
    responses.set('saveSettings', ok({ projects: ['SHLD'] }));
    const { container } = render(<App rovoEnabled={async () => false} />);
    await settle();
    expect(screen.getByText('0 of 3 steps done')).toBeTruthy();
    expect(screen.getByText(/not available; Injection Shield works without it/)).toBeTruthy();
    expect(screen.getAllByRole('listitem').length).toBeGreaterThan(8);
    expect(await serious(container)).toEqual([]);

    responses.set('getCapabilities', caps({ protectedProjects: ['SHLD'] }));
    fireEvent.click(screen.getByLabelText('Shield desk (SHLD)'));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    });
    await settle();
    expect(calls.find((c) => c.name === 'saveSettings')?.payload).toEqual({ projects: ['SHLD'] });
    expect(screen.getByText('1 of 3 steps done')).toBeTruthy();
  });

  it('runs the demo kit on the first protected project and ticks the recipe', async () => {
    responses.set('getCapabilities', caps({ protectedProjects: ['SHLD'] }));
    responses.set(
      'runDemoKit',
      ok({
        projectKey: 'SHLD',
        protectedNow: false,
        tickets: [{ id: 'A', key: 'SHLD-60', summary: 's', expected: 'cleaned', shows: 'x' }],
      }),
    );
    responses.set('setRecipeDone', ok({ recipeDone: true }));
    render(<App rovoEnabled={async () => true} />);
    await settle();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Run demo kit' }));
    });
    await settle();
    expect(calls.find((c) => c.name === 'runDemoKit')?.payload).toEqual({ projectKey: 'SHLD' });
    expect(screen.getByRole('button', { name: 'SHLD-60' })).toBeTruthy();
    await act(async () => {
      fireEvent.click(screen.getByLabelText(/set up the condition and the queue/));
    });
    await settle();
    expect(calls.find((c) => c.name === 'setRecipeDone')?.payload).toEqual({ done: true });
    expect(screen.getByText(/https:\/\/mcp\.atlassian\.com\/forge\/6fd514a5/)).toBeTruthy();
  });

  it('separates the last demo run tickets', async () => {
    responses.set(
      'getCapabilities',
      caps({
        protectedProjects: ['SHLD'],
        demoLast: {
          projectKey: 'SHLD',
          keys: ['SHLD-1', 'SHLD-2'],
          at: '2026-12-11T13:03:00.000Z',
        },
      }),
    );
    render(<App rovoEnabled={async () => false} />);
    await settle();
    expect(screen.getByText('SHLD-1').parentElement?.textContent).toContain('SHLD-1, SHLD-2');
  });

  it('forbidden for non-admins', async () => {
    responses.set('getCapabilities', { ok: false, error: { code: 'forbidden', message: 'x' } });
    render(<App rovoEnabled={async () => false} />);
    await settle();
    expect(screen.getByText('Jira admin rights needed')).toBeTruthy();
  });

  it('parses the app id from the extension localId', () => {
    expect(
      appIdFrom('ari:cloud:ecosystem::extension/6fd514a5-47f1-4e98-b281-4a39fe02d31d/e/static/k'),
    ).toBe('6fd514a5-47f1-4e98-b281-4a39fe02d31d');
    expect(appIdFrom(undefined)).toBeUndefined();
    expect(appIdFrom('nope')).toBeUndefined();
  });
});
