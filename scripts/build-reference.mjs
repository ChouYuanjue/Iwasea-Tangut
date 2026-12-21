// Rebuild the bilingual lookup data without shipping the font, stroke and layout fields.
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
const revision = 'b97b82f2dd10a42776e3ae4e0b739a4e8e262d76';
const url = `https://raw.githubusercontent.com/tinbreaker/tangutdata/${revision}/tangutdata.json`;
const raw = process.argv[2]
  ? await readFile(process.argv[2])
  : Buffer.from(await (await fetch(url)).arrayBuffer());
const sha256 = createHash('sha256').update(raw).digest('hex');
if (sha256 !== '573bd4b7075b0a053e300c18e8f75d04a4b3f997ea5c46c2e6e0e4d422f6aa6d')
  throw Error('Unexpected source snapshot');
const { characters, words } = JSON.parse(raw);
const chars = characters.map((r) => [r.字, r.释义, r.英文释义, r.GX, r.LFW]);
const compounds = words.map((r) => [r.word, r.explanationCN, r.explanationEN, r.GX]);
await writeFile(
  new URL('../lib/tangutdata.json.gz', import.meta.url),
  gzipSync(JSON.stringify({ revision, sha256, chars, compounds }), { level: 9 }),
);
console.log({ characters: chars.length, words: compounds.length });
