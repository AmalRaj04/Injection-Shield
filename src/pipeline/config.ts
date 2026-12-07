import type { Settings } from '../storage/settings';

/**
 * Development-only override (Phase 4 decision): until the admin UI (Phase 6) saves projects,
 * Forge variables `SHIELD_DEV_PROJECTS` (comma-separated keys) and `SHIELD_DEV_MODE`
 * (`clean` | `flag-only`) stand in for them. Ignored as soon as stored settings name a project.
 */
export function withDevOverride(
  settings: Settings,
  env: Readonly<Record<string, string | undefined>>,
): Settings {
  if (settings.projects.length > 0) return settings;
  const projects = (env.SHIELD_DEV_PROJECTS ?? '')
    .split(',')
    .map((p) => p.trim().toUpperCase())
    .filter((p) => /^[A-Z][A-Z0-9_]{1,19}$/.test(p));
  if (projects.length === 0) return settings;
  const mode = env.SHIELD_DEV_MODE === 'flag-only' ? 'flag-only' : 'clean';
  return { ...settings, projects, mode };
}
