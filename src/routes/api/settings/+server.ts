import { saveSettings, settings, type Settings } from '#lib/server/settings.js';
import { clearUsageMemo } from '#lib/server/queries.js';
import { refresh, schedule } from '#lib/server/refresh.js';
import { refreshClaudeWindows } from '#lib/server/windows.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = () => Response.json(settings());

export const POST: RequestHandler = async ({ request }) => {
  const patch = (await request.json()) as Partial<Settings>;
  const next = saveSettings(patch);
  clearUsageMemo();
  if ('scanIntervalSec' in patch) schedule();
  if (patch.prices) await refresh();
  else if ('claudeWindows' in patch) await refreshClaudeWindows(true);
  return Response.json(next);
};
