import { describe, expect, it } from 'vitest';
import { defaultSettings } from '../storage/settings';
import { emptyState, type IssueState } from '../storage/state';
import { FakeStore } from '../storage/testing/fakeStore';
import { keys } from '../storage/keys';
import { isoOffset, loadPanelStatus, statusFor } from './panelStatus';
import { FakeJira } from './testing/fakeJira';

const NOW = '2026-12-10T08:00:00.000Z';

function state(verdict: IssueState['issueVerdict']): IssueState {
  return {
    ...emptyState({ issueId: '1', issueKey: 'SHLD-1', projectKey: 'SHLD' }, NOW),
    issueVerdict: verdict,
  };
}

const label = (s: ReturnType<typeof statusFor>) => [s.status.value.label, s.status.value.type];

describe('statusFor (SPEC §11.2)', () => {
  const base = { isProtected: true, createdAt: undefined, now: NOW };

  it('maps every verdict', () => {
    expect(label(statusFor({ ...base, state: state('clean') }))).toEqual(['Clean', 'success']);
    expect(label(statusFor({ ...base, state: state('cleaned') }))).toEqual(['Cleaned', 'moved']);
    expect(label(statusFor({ ...base, state: state('flagged') }))).toEqual(['Flagged', 'removed']);
    expect(label(statusFor({ ...base, state: state('restored') }))).toEqual([
      'Restored',
      'default',
    ]);
    expect(label(statusFor({ ...base, state: state('error') }))).toEqual(['Error', 'removed']);
  });

  it('shows Off, Scanning and Not scanned without a verdict', () => {
    const none = { ...base, state: undefined };
    expect(label(statusFor({ ...none, isProtected: false }))).toEqual(['Off', 'default']);
    expect(label(statusFor({ ...none, createdAt: '2026-12-10T13:27:00.000+0530' }))).toEqual([
      'Scanning',
      'inprogress',
    ]);
    expect(label(statusFor({ ...none, createdAt: '2026-12-10T13:20:00.000+0530' }))).toEqual([
      'Not scanned',
      'default',
    ]);
    expect(label(statusFor(none))).toEqual(['Not scanned', 'default']);
    expect(label(statusFor({ ...base, state: state('pending') }))).toEqual([
      'Scanning',
      'inprogress',
    ]);
  });

  it('shows Team-written when only trusted content was skipped, however old', () => {
    const skipped = { ...state('pending'), gateHash: 'g' };
    expect(label(statusFor({ ...base, state: skipped }))).toEqual(['Team-written', 'default']);
    expect(label(statusFor({ ...base, state: skipped, isProtected: false }))).toEqual([
      'Off',
      'default',
    ]);
  });

  it('normalises Jira time offsets', () => {
    expect(isoOffset('2026-12-07T12:46:43.887+0530')).toBe('2026-12-07T12:46:43.887+05:30');
    expect(isoOffset(NOW)).toBe(NOW);
  });
});

describe('loadPanelStatus', () => {
  const settings = { ...defaultSettings(), projects: ['SHLD'] };

  it('uses the stored verdict without calling Jira', async () => {
    const jira = new FakeJira();
    const store = new FakeStore();
    await store.set(keys.state('1'), state('cleaned'));
    const s = await loadPanelStatus(
      { store, request: jira.request, clock: () => NOW, settings },
      '1',
    );
    expect(label(s)).toEqual(['Cleaned', 'moved']);
    expect(jira.calls).toEqual([]);
  });

  it('reads project and creation time for an unscanned issue', async () => {
    const jira = new FakeJira();
    jira.addIssue({ id: '2', key: 'OTHER-1', projectKey: 'OTHER' });
    jira.addIssue({ id: '3', key: 'SHLD-3', created: '2026-12-10T13:29:00.000+0530' });
    const deps = { store: new FakeStore(), request: jira.request, clock: () => NOW, settings };
    expect(label(await loadPanelStatus(deps, '2'))).toEqual(['Off', 'default']);
    expect(label(await loadPanelStatus(deps, '3'))).toEqual(['Scanning', 'inprogress']);
  });
});
