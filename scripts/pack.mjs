// Packs the extension into the two things a user needs: a zip to install from the store, and a folder
// to load unpacked.
//
// The zip is written by this file: no dependency, no external tool, and the same bytes on every
// machine. The key of the manifest is kept, because it is what gives the extension its id, and an id
// that changes would lose the list of every user who installs an update.
//
//   node scripts/pack.mjs
//
// writes dist/selfhostmultilist-<version>.zip and copies the same files over dist/unpacked/, which is
// the folder that Chrome loads. The folder is copied over and never deleted: Chrome drops an unpacked
// extension whose folder is replaced, and asks the user to add it again.

import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, readdir, stat, writeFile } from 'node:fs/promises';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateRawSync } from 'node:zlib';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const source = join(root, 'extension');
const dist = join(root, 'dist');

// ── the files ──
async function walk(dir) {
  const found = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) found.push(...(await walk(path)));
    else if (entry.isFile()) found.push(path);
  }
  return found;
}

const manifest = JSON.parse(await readFile(join(source, 'manifest.json'), 'utf8'));
const version = manifest.version;

// A file that the manifest names but the folder does not hold would install and then fail.
const named = [
  manifest.background?.service_worker,
  manifest.side_panel?.default_path,
  ...Object.values(manifest.icons ?? {}),
  ...Object.values(manifest.action?.default_icon ?? {}),
  ...(manifest.declarative_net_request?.rule_resources ?? []).map((rule) => rule.path),
].filter(Boolean);

const files = (await walk(source)).map((path) => ({ path, name: relative(source, path).split(sep).join('/') })).sort((a, b) => a.name.localeCompare(b.name));

const missing = [];
for (const name of new Set(named)) {
  try {
    await stat(join(source, name));
  } catch {
    missing.push(name);
  }
}
if (missing.length > 0) {
  console.error(`the manifest names a file that is not there: ${missing.join(', ')}`);
  process.exit(1);
}

// The three locales are read here, so a broken file stops a release instead of a browser.
for (const locale of ['en', 'zh_CN', 'zh_TW']) {
  const path = join(source, '_locales', locale, 'messages.json');
  const messages = JSON.parse(await readFile(path, 'utf8'));
  for (const key of ['extName', 'extDescription']) {
    if (typeof messages[key]?.message !== 'string' || !messages[key].message) {
      console.error(`${locale}: ${key} is missing`);
      process.exit(1);
    }
  }
  if (messages.extDescription.message.length > 132) {
    console.error(`${locale}: the description is longer than the store allows`);
    process.exit(1);
  }
}
if (typeof manifest.key !== 'string' || manifest.key.length < 100) {
  console.error('the manifest has no key, so an update would lose the list of every user');
  process.exit(1);
}

// ── the zip ──
// [0, 0xffff] in the table of a checksum, bit by bit, as the format defines it.
const CRC_TABLE = Array.from({ length: 256 }, (_, at) => {
  let value = at;
  for (let bit = 0; bit < 8; bit += 1) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  return value >>> 0;
});

function crc32(buffer) {
  let value = 0xffffffff;
  for (const byte of buffer) value = CRC_TABLE[(value ^ byte) & 0xff] ^ (value >>> 8);
  return (value ^ 0xffffffff) >>> 0;
}

const now = new Date();
const dosTime = (now.getHours() << 11) | (now.getMinutes() << 5) | Math.floor(now.getSeconds() / 2);
const dosDate = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();

const local = [];
const central = [];
let offset = 0;

for (const file of files) {
  const body = await readFile(file.path);
  const compressed = deflateRawSync(body, { level: 9 });
  // A stored entry is smaller than a deflated one only for an already compressed file, and a PNG of
  // this project is small: the method that wins is chosen per file.
  const stored = compressed.length >= body.length;
  const data = stored ? body : compressed;
  const method = stored ? 0 : 8;
  const name = Buffer.from(file.name, 'utf8');
  const sum = crc32(body);

  const header = Buffer.alloc(30);
  header.writeUInt32LE(0x04034b50, 0);
  header.writeUInt16LE(20, 4);
  header.writeUInt16LE(0x0800, 6);
  header.writeUInt16LE(method, 8);
  header.writeUInt16LE(dosTime, 10);
  header.writeUInt16LE(dosDate, 12);
  header.writeUInt32LE(sum, 14);
  header.writeUInt32LE(data.length, 18);
  header.writeUInt32LE(body.length, 22);
  header.writeUInt16LE(name.length, 26);
  header.writeUInt16LE(0, 28);
  local.push(header, name, data);

  const entry = Buffer.alloc(46);
  entry.writeUInt32LE(0x02014b50, 0);
  entry.writeUInt16LE(20, 4);
  entry.writeUInt16LE(20, 6);
  entry.writeUInt16LE(0x0800, 8);
  entry.writeUInt16LE(method, 10);
  entry.writeUInt16LE(dosTime, 12);
  entry.writeUInt16LE(dosDate, 14);
  entry.writeUInt32LE(sum, 16);
  entry.writeUInt32LE(data.length, 20);
  entry.writeUInt32LE(body.length, 24);
  entry.writeUInt16LE(name.length, 28);
  entry.writeUInt16LE(0, 30);
  entry.writeUInt16LE(0, 32);
  entry.writeUInt16LE(0, 34);
  entry.writeUInt16LE(0, 36);
  entry.writeUInt32LE(0, 38);
  entry.writeUInt32LE(offset, 42);
  central.push(entry, name);

  offset += header.length + name.length + data.length;
}

const centralBody = Buffer.concat(central);
const end = Buffer.alloc(22);
end.writeUInt32LE(0x06054b50, 0);
end.writeUInt16LE(0, 4);
end.writeUInt16LE(0, 6);
end.writeUInt16LE(files.length, 8);
end.writeUInt16LE(files.length, 10);
end.writeUInt32LE(centralBody.length, 12);
end.writeUInt32LE(offset, 16);
end.writeUInt16LE(0, 20);

await mkdir(dist, { recursive: true });
const zipPath = join(dist, `selfhostmultilist-${version}.zip`);
const zip = Buffer.concat([...local, centralBody, end]);
await writeFile(zipPath, zip);

// ── the folder that Chrome loads ──
// The files are copied over the folder, and the folder itself is not deleted: Chrome drops an
// unpacked extension whose folder disappears, and asks the user to add it again.
const unpacked = join(dist, 'unpacked');
await mkdir(unpacked, { recursive: true });
await cp(source, unpacked, { recursive: true, force: true });

// A hash of what was packed, so an install can be compared with a build.
const digest = createHash('sha256');
for (const file of files) {
  digest.update(file.name);
  digest.update(await readFile(file.path));
}
const hash = digest.digest('hex').slice(0, 12);

console.log(`packed ${files.length} files, ${(zip.length / 1024).toFixed(1)} KiB, ${zipPath}`);
console.log(`unpacked copy: ${unpacked}`);
console.log(`content hash: ${hash}`);
