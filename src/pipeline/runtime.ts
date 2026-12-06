import api from '@forge/api';
import { systemClock } from '../lib/time';
import { forgeStore } from '../storage/forgeStore';
import { loadSettings } from '../storage/settings';
import { withDevOverride } from './config';
import type { PipelineDeps } from './deps';
import { forgeSink } from './jobs';

/** Production bindings for pipeline steps (Forge KVS, asApp Jira, Forge queues). */
export async function forgeDeps(): Promise<PipelineDeps> {
  const app = api.asApp();
  return {
    store: forgeStore,
    request: (path, init) => app.requestJira(path, init),
    clock: systemClock,
    sink: forgeSink,
    settings: withDevOverride(await loadSettings(forgeStore), process.env),
  };
}
