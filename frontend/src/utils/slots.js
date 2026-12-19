import { formatDayLabel, lagosDateKey } from './format';

// Groups slots by Lagos calendar day, in time order.
export function groupSlotsByDay(slots) {
  const groups = new Map();
  for (const slot of slots) {
    const key = lagosDateKey(slot.startsAt);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(slot);
  }

  return [...groups.entries()]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([key, items]) => ({
      key,
      label: formatDayLabel(key),
      slots: [...items].sort((x, y) => new Date(x.startsAt) - new Date(y.startsAt)),
    }));
}