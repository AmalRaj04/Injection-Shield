import api, { route } from '@forge/api';
import Resolver from '@forge/resolver';
import { at, str } from '../jira/client';
import { log } from '../lib/log';

// Phase 5.5 spike: Rovo/MCP ping action (V-18, MCP end-to-end) and the Custom UI hello-world
// resolver (V-20 Teamwork Graph as the user). Removed at the end of the phase.

/** Action `shield-spike-ping`: proves the call arrives with a user and asUser works. */
export async function ping(payload: unknown): Promise<Record<string, unknown>> {
  const accountId =
    str(at(payload, 'context', 'principal', 'accountId')) ??
    str(at(payload, 'context', 'accountId'));
  let browseShld: number | null;
  try {
    const r = await api.asUser().requestJira(route`/rest/api/3/project/SHLD`, {
      headers: { Accept: 'application/json' },
    });
    browseShld = r.status;
  } catch {
    browseShld = null;
  }
  log.info('spike.ping', { status: browseShld === null ? 'no-user' : String(browseShld) });
  return {
    ok: true,
    app: 'Injection Shield',
    message: 'Injection Shield ping tool reached.',
    userHasAccount: accountId !== undefined,
    browseShldStatus: browseShld,
  };
}

const QUERY = `query injshield_spikeLinks($queryKey: String!, $queryParams: CypherRequestParams) {
  customQuery(queryKey: $queryKey, queryParams: $queryParams, first: 25) {
    edges { node { columns { key value { __typename } } } }
  }
}`;

const resolver = new Resolver();

/** V-20 from the backend, as the user. Returns shape and counts only. */
resolver.define('twg', async ({ payload }) => {
  const queryKey = str(at(payload, 'queryKey'));
  const issueAri = str(at(payload, 'issueAri'));
  if (!queryKey || !/^[\w:./-]{1,200}$/.test(queryKey) || !issueAri || issueAri.length > 200) {
    return { ok: false, reason: 'invalid-input' };
  }
  try {
    const r = await api
      .asUser()
      .requestTeamworkGraph(QUERY, { queryKey, queryParams: { id: issueAri } });
    const json = (await r.json()) as unknown;
    const edges = at(json, 'data', 'customQuery', 'edges');
    const errors = at(json, 'errors');
    return {
      ok: true,
      status: r.status,
      edges: Array.isArray(edges) ? edges.length : null,
      errors: Array.isArray(errors)
        ? errors.map(
            (e) => str(at(e, 'extensions', 'errorType')) ?? str(at(e, 'message'))?.slice(0, 120),
          )
        : [],
    };
  } catch {
    return { ok: false, reason: 'threw' };
  }
});

export const resolverHandler = resolver.getDefinitions();
