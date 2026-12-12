import api from '@forge/api';
import Resolver from '@forge/resolver';
import { at, str } from '../jira/client';
import { log } from '../lib/log';
import {
  getIssueView,
  getSourceDetail,
  requestAction,
  type PanelDeps,
  type PanelResult,
} from '../pipeline/panel';
import { forgeDeps } from '../pipeline/runtime';
import { checkCopies, cleanCopy } from '../pipeline/copies';

// Issue panel resolver (thin). The issue id comes only from the extension context, never the payload.

type Call = { payload: unknown; context: unknown };
type Step = (deps: PanelDeps, issueId: string, payload: unknown) => Promise<PanelResult<unknown>>;

function run(name: string, step: Step) {
  return async ({ payload, context }: Call): Promise<PanelResult<unknown>> => {
    const issueId = str(at(context, 'extension', 'issue', 'id'));
    if (!issueId) return { ok: false, error: { code: 'forbidden', message: 'No issue' } };
    try {
      const user = api.asUser();
      const deps: PanelDeps = {
        ...(await forgeDeps()),
        userRequest: (path, init) => user.requestJira(path, init),
        accountId: str(at(context, 'accountId')),
      };
      return await step(deps, issueId, payload);
    } catch {
      log.error('panel.failed', { issueId, kind: name });
      return { ok: false, error: { code: 'failed', message: 'Something went wrong' } };
    }
  };
}

const resolver = new Resolver();
resolver.define(
  'getIssueView',
  run('getIssueView', (deps, issueId) => getIssueView(deps, issueId)),
);
resolver.define('getSourceDetail', run('getSourceDetail', getSourceDetail));
resolver.define(
  'restoreSource',
  run('restoreSource', (deps, id, p) => requestAction(deps, id, p, 'restore')),
);
resolver.define(
  'confirmSource',
  run('confirmSource', (deps, id, p) => requestAction(deps, id, p, 'confirm')),
);

resolver.define(
  'checkCopies',
  run('checkCopies', (deps, id) => checkCopies(deps, id)),
);
resolver.define('cleanCopy', run('cleanCopy', cleanCopy));

export const handler = resolver.getDefinitions();
