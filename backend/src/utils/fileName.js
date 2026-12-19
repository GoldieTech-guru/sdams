const path = require('path');

// The user's filename is a display label only.
// It is never used as a path on disk.
function sanitizeFileName(name) {
  const base = path.basename(String(name || '').replace(/\\/g, '/'));

  const cleaned = base
    .normalize('NFC')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f<>:"|?*]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 150);

  return cleaned || 'document';
}

module.exports = { sanitizeFileName };
