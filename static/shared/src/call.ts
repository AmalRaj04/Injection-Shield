import { invoke } from '@forge/bridge';
import type { PanelResult } from '../../../src/pipeline/panel';

/** Resolver call. Without invoke metadata the bridge returns the resolver's value as is. */
export async function call<T>(
  name: string,
  payload: Record<string, unknown> = {},
): Promise<PanelResult<T>> {
  try {
    return (await invoke<Record<string, unknown>, PanelResult<T>>(name, payload)) as PanelResult<T>;
  } catch {
    return { ok: false, error: { code: 'failed', message: 'Could not reach Injection Shield' } };
  }
}
