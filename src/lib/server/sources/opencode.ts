import { DatabaseSync } from 'node:sqlite';
import { pathToFileURL } from 'node:url';
import { config } from '../config';
import { num, type DbSource, type Event, type Parsed } from './types';

type Row = {
  id: string;
  session: string;
  version: string | null;
  directory: string | null;
  cwd: string | null;
  provider: string | null;
  model: string | null;
  created: number | null;
  input: unknown;
  output: unknown;
  reasoning: unknown;
  cache_read: unknown;
  cache_write: unknown;
};

const field = (path: string, as: string) => `json_extract(m.data, '$.${path}') ${as}`;

const columns = (model: string, provider: string) =>
  [
    'm.id, m.session_id session, s.version, s.directory',
    field('path.cwd', 'cwd'),
    field(provider, 'provider'),
    field(model, 'model'),
    field('time.created', 'created'),
    field('tokens.input', 'input'),
    field('tokens.output', 'output'),
    field('tokens.reasoning', 'reasoning'),
    field('tokens.cache.read', 'cache_read'),
    field('tokens.cache.write', 'cache_write')
  ].join(', ');

const HAS_TOKENS = "json_extract(m.data, '$.tokens') is not null";

const V1 = (sessions: string) =>
  `select ${columns('modelID', 'providerID')} from message m` +
  ` left join ${sessions} s on s.id = m.session_id` +
  ` where json_extract(m.data, '$.role') = 'assistant' and ${HAS_TOKENS}`;

const V2 = (sessions: string) =>
  `select ${columns('model.id', 'model.providerID')} from session_message m` +
  ` left join ${sessions} s on s.id = m.session_id where m.type = 'assistant' and ${HAS_TOKENS}`;

/** 2.x copies each session into session_v2, so that one wins and session fills the gaps */
const sessionsIn = (tables: Set<unknown>) =>
  tables.has('session_v2')
    ? '(select id, version, directory from session_v2 union all select id, version, directory' +
      ' from session where id not in (select id from session_v2))'
    : 'session';

/** OpenCode 1.4 took reasoning out of output, and a session keeps the version it began on */
const reasoningInOutput = (version: string | null) =>
  /^(0\.(?!0\.0-)|1\.[0-3]\.)/.test(version ?? '');

function toEvents(row: Row): Event[] {
  if (!row.created || !row.model) return [];
  const reasoning = num(row.reasoning);
  return [
    {
      id: `opencode:${row.id}`,
      model: row.provider ? `${row.provider}/${row.model}` : row.model,
      session: row.session,
      project: row.cwd || row.directory || '',
      ts: row.created < 1e12 ? row.created * 1000 : row.created,
      input: num(row.input),
      output: num(row.output) + (reasoningInOutput(row.version) ? 0 : reasoning),
      cache_read: num(row.cache_read),
      cache_write: num(row.cache_write),
      reasoning
    }
  ];
}

function read(path: string): Parsed {
  const handle = new DatabaseSync(path, { readOnly: true });
  try {
    const tables = new Set(
      handle
        .prepare("select name from sqlite_master where type = 'table'")
        .all()
        .map((row) => row.name)
    );
    const sessions = sessionsIn(tables);
    const queries = [
      tables.has('message') && V1(sessions),
      tables.has('session_message') && V2(sessions)
    ].filter(Boolean);
    if (!queries.length) return { events: [] };

    const rows = handle.prepare(queries.join(' union all ')).all() as Row[];
    return { events: rows.flatMap(toEvents) };
  } finally {
    handle.close();
  }
}

/**
 * READONLY and CANTOPEN, which is what a :ro mount says when it can't make the -shm. Once OpenCode
 * has closed the database, it's all in the main file anyway.
 */
const SHM_REFUSED = new Set([8, 14]);

/**
 * 1.x keeps messages in `message`, 2.x in `session_message`, and 2.x copies the old ones across
 * under the same ids, so reading both counts nothing twice.
 */
export const opencode: DbSource = {
  id: 'opencode',
  label: 'OpenCode',
  root: config.openCodeDb,

  load(path) {
    try {
      return read(path);
    } catch (error) {
      if (!SHM_REFUSED.has(Number((error as { errcode?: number }).errcode) & 0xff)) throw error;
      return read(`${pathToFileURL(path).href}?immutable=1`);
    }
  }
};
