import { describe, expect, it } from 'vitest';
import { groupSlotsByDay } from './slots';
import { addDays, formatBytes, lagosDateKey, lagosToIso } from './format';

const slot = (id, startsAt) => ({ id, startsAt, endsAt: startsAt });

describe('groupSlotsByDay', () => {
  it('groups by Lagos day and orders days and times', () => {
    const days = groupSlotsByDay([
      slot('c', '2026-12-29T09:00:00Z'),
      slot('b', '2026-12-28T13:00:00Z'),
      slot('a', '2026-12-28T08:00:00Z'),
    ]);

    expect(days.map((d) => d.key)).toEqual(['2026-12-28', '2026-12-29']);
    expect(days[0].slots.map((s) => s.id)).toEqual(['a', 'b']);
  });

  it('puts a slot after 23:00 UTC on the next Lagos day', () => {
    // 23:30 UTC on 31 Dec is 00:30 on 1 Jan in Lagos.
    const days = groupSlotsByDay([slot('late', '2026-12-31T23:30:00Z')]);
    expect(days[0].key).toBe('2027-01-01');
  });

  it('returns nothing for no slots', () => {
    expect(groupSlotsByDay([])).toEqual([]);
  });
});

describe('date helpers', () => {
  it('reads a Lagos calendar date from an instant', () => {
    expect(lagosDateKey('2026-12-31T23:30:00Z')).toBe('2027-01-01');
    expect(lagosDateKey('2026-12-31T22:30:00Z')).toBe('2026-12-31');
  });

  it('converts Lagos form input to the right UTC instant', () => {
    expect(lagosToIso('2027-01-05', '09:00')).toBe('2027-01-05T08:00:00.000Z');
    expect(lagosToIso('2027-01-05', '00:30')).toBe('2027-01-04T23:30:00.000Z');
  });

  it('adds days across month ends', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
  });

  it('formats file sizes', () => {
    expect(formatBytes(500)).toBe('500 B');
    expect(formatBytes(2048)).toBe('2.0 KB');
    expect(formatBytes(5 * 1024 * 1024)).toBe('5.0 MB');
  });
});