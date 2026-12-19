// We never trust the filename or the browser's Content-Type. We look at the
// first bytes of the file itself.
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

const SIGNATURES = [
  {
    type: 'application/pdf',
    ext: 'pdf',
    matches: (b) => b.length >= 5 && b.subarray(0, 5).toString('latin1') === '%PDF-',
  },
  {
    type: 'image/jpeg',
    ext: 'jpg',
    matches: (b) => b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  },
  {
    type: 'image/png',
    ext: 'png',
    matches: (b) => b.length >= 8 && b.subarray(0, 8).equals(PNG_SIGNATURE),
  },
];

function detectFileType(buffer) {
  const found = SIGNATURES.find((s) => s.matches(buffer));
  return found ? { type: found.type, ext: found.ext } : null;
}

function extensionFor(contentType) {
  const found = SIGNATURES.find((s) => s.type === contentType);
  return found ? found.ext : 'bin';
}

module.exports = { detectFileType, extensionFor };
