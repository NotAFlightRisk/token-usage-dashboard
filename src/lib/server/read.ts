import { createReadStream } from 'node:fs';
import { open } from 'node:fs/promises';

const NEWLINE = 10;
const CHUNK = 8 * 1024 ** 2;

export type Lines = { text: string; end: number };

/** Whole lines in chunks, then any half-written tail, as Node caps a string at 512 MB */
export async function* readLines(path: string, from = 0, size = CHUNK): AsyncGenerator<Lines> {
  let rest: Buffer[] = [];
  let end = from;
  for await (const bytes of createReadStream(path, { start: from, highWaterMark: size })) {
    const cut = bytes.lastIndexOf(NEWLINE) + 1;
    rest.push(bytes.subarray(0, cut || bytes.length));
    if (!cut) continue;
    const lines = Buffer.concat(rest);
    end += lines.length;
    yield { text: lines.toString(), end };
    rest = [bytes.subarray(cut)];
  }
  yield { text: Buffer.concat(rest).toString(), end };
}

/** False once a file was cut or rewritten, since the old mark then lands mid-line */
export async function isLineEnd(path: string, at: number): Promise<boolean> {
  if (at < 1) return false;
  const file = await open(path);
  try {
    const { bytesRead, buffer } = await file.read(Buffer.alloc(1), 0, 1, at - 1);
    return bytesRead === 1 && buffer[0] === NEWLINE;
  } finally {
    await file.close();
  }
}
