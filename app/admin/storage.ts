import { cache } from 'react';
import { randomUUID } from 'node:crypto';
import {
  mkdir,
  readFile,
  readdir,
  link,
  writeFile,
  unlink,
} from 'node:fs/promises';
import path from 'node:path';
import { initial, type Content } from './model';

const directory =
  process.env.CONTENT_DIRECTORY || path.join(process.cwd(), '.site-content');
const endpoint = process.env.UPSTASH_REDIS_REST_URL;
const key = process.env.CONTENT_REDIS_KEY || 'movrax60:content';
async function redis(command: (string | number)[]) {
  const response = await fetch(endpoint!, {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + process.env.UPSTASH_REDIS_REST_TOKEN,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(command),
    cache: 'no-store',
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw Error('Content storage unavailable.');
  const reply = await response.json();
  if (reply.error) throw Error('Content storage rejected the operation.');
  return reply.result;
}
function current(content: Content) {
  const byHandle = new Map(
    initial.members.map((member) => [member.handle, member]),
  );
  const members = content.members.map((member) => {
    const record = byHandle.get(member.handle?.trim() || member.name?.trim());
    return {
      ...member,
      specialities: record?.specialities,
      links: record?.links,
    };
  });
  const seo = content.seo.filter((entry) => entry.path !== '/field-notes/');
  if (seo.length === content.seo.length) return { ...content, members };
  return {
    ...content,
    members,
    seo: seo.map((entry) =>
      entry.path === '/' &&
      entry.description.includes('competition field notes')
        ? { ...entry, description: initial.seo[0].description }
        : entry,
    ),
  };
}

export const getSnapshot = cache(
  async (): Promise<{ revision: number; content: Content }> => {
    if (endpoint) {
      const stored = await redis(['GET', key]);
      if (stored) {
        const snapshot = JSON.parse(stored);
        return { ...snapshot, content: current(snapshot.content) };
      }
    } else if (!process.env.VERCEL) {
      try {
        const files = await readdir(/*turbopackIgnore: true*/ directory);
        const revision = Math.max(
          0,
          ...files.filter((f) => /^\d+\.json$/.test(f)).map((f) => parseInt(f)),
        );
        if (revision)
          return {
            revision,
            content: current(
              JSON.parse(
                await readFile(
                  path.join(directory, revision + '.json'),
                  'utf8',
                ),
              ),
            ),
          };
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e;
      }
    }
    return { revision: 0, content: initial };
  },
);
export async function storeContent(revision: number, content: Content) {
  if (endpoint) {
    const script =
      "local old=redis.call('GET',KEYS[1]); local rev=0; if old then rev=cjson.decode(old).revision end; if rev~=tonumber(ARGV[1]) then return 0 end; redis.call('SET',KEYS[1],ARGV[2]); return 1";
    return Boolean(
      await redis([
        'EVAL',
        script,
        1,
        key,
        revision,
        JSON.stringify({ revision: revision + 1, content }),
      ]),
    );
  }
  if (process.env.VERCEL)
    throw Error('Configure durable storage before publishing.');
  if ((await getSnapshot()).revision !== revision) return false;
  await mkdir(directory, { recursive: true });
  const temporary = path.join(
    /*turbopackIgnore: true*/ directory,
    randomUUID(),
  );
  await writeFile(temporary, JSON.stringify(content), { mode: 0o600 });
  try {
    await link(temporary, path.join(directory, revision + 1 + '.json'));
    return true;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'EEXIST') return false;
    throw e;
  } finally {
    await unlink(temporary);
  }
}
