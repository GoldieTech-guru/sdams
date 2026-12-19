import { describe, expect, it } from 'vitest';
import { MAX_UPLOAD_BYTES, validateUploadFile } from './files';

const file = (size, type) => ({ size, type });

describe('validateUploadFile', () => {
  it('accepts PDF, JPEG, and PNG within the limit', () => {
    expect(validateUploadFile(file(1000, 'application/pdf'))).toBeNull();
    expect(validateUploadFile(file(1000, 'image/jpeg'))).toBeNull();
    expect(validateUploadFile(file(MAX_UPLOAD_BYTES, 'image/png'))).toBeNull();
  });

  it('explains each way a file can be unsuitable', () => {
    expect(validateUploadFile(null)).toMatch(/choose a file/i);
    expect(validateUploadFile(file(0, 'application/pdf'))).toMatch(/empty/i);
    expect(validateUploadFile(file(MAX_UPLOAD_BYTES + 1, 'application/pdf'))).toMatch(/too large/i);
    expect(validateUploadFile(file(1000, 'text/html'))).toMatch(/only pdf, jpeg, and png/i);
  });
});