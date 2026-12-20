import { formatTime } from '../utils/format';
import { groupSlotsByDay } from '../utils/slots';

export default function SlotPicker({ slots, value, onChange }) {
  const days = groupSlotsByDay(slots);

  if (days.length === 0) {
    return <p className="text-ink-soft">There are no open times in the next 30 days. Please check back later.</p>;
  }

  return (
    <div className="space-y-5">
      {days.map((day) => (
        <fieldset key={day.key}>
          <legend className="mb-2 text-sm font-semibold text-ink">{day.label}</legend>
          <div className="flex flex-wrap gap-2">
            {day.slots.map((slot) => {
              const selected = slot.id === value;
              return (
                <button
                  key={slot.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => onChange(slot.id)}
                  className={`rounded-md border px-3 py-2 text-sm font-medium ${
                    selected
                      ? 'border-brand-800 bg-brand-800 text-white'
                      : 'border-line bg-white text-ink hover:border-brand-400'
                  }`}
                >
                  {formatTime(slot.startsAt)}{'–'}{formatTime(slot.endsAt)}
                </button>
              );
            })}
          </div>
        </fieldset>
      ))}
    </div>
  );
}