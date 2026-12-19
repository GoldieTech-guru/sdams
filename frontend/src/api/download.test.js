import { describe, expect, it } from 'vitest';
import { filenameFromDisposition } from './download';

describe('filenameFromDisposition', () => {
  it('reads a plain filename', () => {
    expect(filenameFromDisposition('attachment; filename="scan.pdf"', 'x')).toBe('scan.pdf');
  });

  it('prefers the UTF-8 form', () => {
    const header = 'attachment; filename="r_sum_.pdf"; filename*=UTF-8\'\'r%C3%A9sum%C3%A9.pdf';
    expect(filenameFromDisposition(header, 'x')).toBe('résumé.pdf');
  });

  it('falls back when there is no header', () => {
    expect(filenameFromDisposition(undefined, 'document')).toBe('document');
  });
});