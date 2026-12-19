export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
export const ACCEPTED_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];

// Friendly early feedback only. The server re-checks the real file contents.
export function validateUploadFile(file) {
  if (!file) return 'Choose a file to upload.';
  if (file.size === 0) return 'That file is empty.';
  if (file.size > MAX_UPLOAD_BYTES) return 'The file is too large. The maximum size is 5 MB.';
  if (!ACCEPTED_TYPES.includes(file.type)) return 'Only PDF, JPEG, and PNG files are accepted.';
  return null;
}