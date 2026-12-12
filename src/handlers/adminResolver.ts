import api from '@forge/api';
import Resolver from '@forge/resolver';
import { at, str } from '../jira/client';
import { log } from '../lib/log';
import {
  fail,
  getAudit,
  getDetectionInfo,
  getOverview,
  getSettings,
  isAdmin,
  listDetections,
  listServiceDeskProjects,
  listTextFields,
  updateSettings,
  type AdminDeps,
  type AdminResult,
} from '../pipeline/admin';
import { cancelBackfill, getBackfill, startBackfill } from '../pipeline/backfill';
import { getCapabilities, setRecipeDone } from '../pipeline/capabilities';
import { runDemoKit } from '../pipeline/demoKit';
import { forgeDeps } from '../pipeline/runtime';

// Admin and Get started resolver (thin). Every call is checked for ADMINISTER first (AC-11).

type Call = { payload: unknown; context: unknown };
type Step = (deps: AdminDeps, payload: unknown) => Promise<AdminResult<unknown>>;

function run(name: string, step: Step) {
  return async ({ payload, context }: Call): Promise<AdminResult<unknown>> => {
    try {
      const user = api.asUser();
      const deps: AdminDeps = {
        ...(await forgeDeps()),
        userRequest: (path, init) => user.requestJira(path, init),
        accountId: str(at(context, 'accountId')),
      };
      if (!(await isAdmin(deps))) return fail('forbidden', 'You need Jira admin rights');
      return await step(deps, payload);
    } catch {
      log.error('admin.failed', { kind: name });
      return fail('failed', 'Something went wrong');
    }
  };
}

const resolver = new Resolver();
resolver.define('getOverview', run('getOverview', getOverview));
resolver.define('listDetections', run('listDetections', listDetections));
resolver.define(
  'getSettings',
  run('getSettings', (deps) => getSettings(deps)),
);
resolver.define('saveSettings', run('saveSettings', updateSettings));
resolver.define(
  'listServiceDeskProjects',
  run('listServiceDeskProjects', (deps) => listServiceDeskProjects(deps)),
);
resolver.define('getAudit', run('getAudit', getAudit));
resolver.define(
  'getDetectionInfo',
  run('getDetectionInfo', (deps) => getDetectionInfo(deps)),
);
resolver.define('runDemoKit', run('runDemoKit', runDemoKit));
resolver.define(
  'getCapabilities',
  run('getCapabilities', (deps) => getCapabilities(deps)),
);
resolver.define('setRecipeDone', run('setRecipeDone', setRecipeDone));

resolver.define(
  'listTextFields',
  run('listTextFields', (deps) => listTextFields(deps)),
);
resolver.define(
  'getBackfill',
  run('getBackfill', (deps) => getBackfill(deps)),
);
resolver.define('startBackfill', run('startBackfill', startBackfill));
resolver.define(
  'cancelBackfill',
  run('cancelBackfill', (deps) => cancelBackfill(deps)),
);

export const handler = resolver.getDefinitions();
