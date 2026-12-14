import { MINUTE } from '../src/index.js';

const timeFormatter = new Intl.DateTimeFormat(undefined, {
  hour: 'numeric',
  minute: '2-digit',
});

const dateFormatter = new Intl.DateTimeFormat(undefined, {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
});

const fullDateTimeFormatter = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});

export function formatTimeRange(startsAt, endsAtOrDurationMin) {
  const startMs = Date.parse(startsAt);
  const endMs =
    typeof endsAtOrDurationMin === 'number'
      ? startMs + endsAtOrDurationMin * MINUTE
      : Date.parse(endsAtOrDurationMin);
  return `${timeFormatter.format(startMs)} – ${timeFormatter.format(endMs)}`;
}

export function formatDateTimeRange(startsAt, endsAtOrDurationMin) {
  const startMs = Date.parse(startsAt);
  return `${dateFormatter.format(startMs)}, ${formatTimeRange(startsAt, endsAtOrDurationMin)}`;
}

export function formatShortDayTime(startsAt) {
  const startMs = Date.parse(startsAt);
  return `${dateFormatter.format(startMs)} · ${timeFormatter.format(startMs)}`;
}

export function formatTimestamp(iso) {
  return fullDateTimeFormatter.format(Date.parse(iso));
}

export function formatSignedCredits(amount) {
  if (amount > 0) return `+${amount}`;
  if (amount < 0) return `−${Math.abs(amount)}`;
  return '0';
}

export function creditLabel(count) {
  return `${count} credit${count === 1 ? '' : 's'}`;
}

export function toDatetimeLocalValue(ms) {
  const d = new Date(ms);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
