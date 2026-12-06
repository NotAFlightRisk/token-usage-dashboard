import { error } from '@sveltejs/kit';
import { checkPatch, saveSettings, settings } from '#lib/server/settings.js';
import { clearUsageMemo } from '#lib/server/queries.js';
import { schedule } from '#lib/server/refresh.js';
import { refreshClaudeWindows } from '#lib/server/windows.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = () => Response.json(settings());

export const POST: RequestHandler = async ({ request }) => {
  const patch = checkPatch(await request.json().catch(() => null));
  if (!patch) error(400, "That's a setting I don't know, or a value it can't take");
  const next = saveSettings(patch);
  clearUsageMemo();
  if ('scanIntervalSec' in patch) schedule();
  if ('claudeWindows' in patch) await refreshClaudeWindows(true);
  return Response.json(next);
};
