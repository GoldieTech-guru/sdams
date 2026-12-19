const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const fsp = fs.promises;

// Outside any folder the web server exposes. Git-ignored.
const STORAGE_ROOT = path.resolve(__dirname, '../../storage/documents');

// The only file names we ever create: <uuid>.<pdf|jpg|png>
const KEY_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(pdf|jpg|png)$/;

// Every disk access goes through here, so a bad key can never escape the folder.
function resolveKey(key) {
  if (typeof key !== 'string' || !KEY_PATTERN.test(key)) {
    throw new Error('Invalid storage key');
  }
  return path.join(STORAGE_ROOT, key);
}

async function saveFile(buffer, ext) {
  const key = `${crypto.randomUUID()}.${ext}`;
  await fsp.mkdir(STORAGE_ROOT, { recursive: true });
  // 'wx' fails instead of overwriting an existing file.
  await fsp.writeFile(resolveKey(key), buffer, { flag: 'wx', mode: 0o600 });
  return key;
}

async function deleteFile(key) {
  try {
    await fsp.unlink(resolveKey(key));
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
  }
}

const statFile = (key) => fsp.stat(resolveKey(key));
const openReadStream = (key) => fs.createReadStream(resolveKey(key));

module.exports = { STORAGE_ROOT, resolveKey, saveFile, deleteFile, statFile, openReadStream };
