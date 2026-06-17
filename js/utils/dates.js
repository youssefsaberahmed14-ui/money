/**
 * @fileoverview Date formatting, range computation, and grouping utilities.
 * Week boundaries follow the Egyptian calendar (Saturday → Friday).
 * @module utils/dates
 */

/**
 * Formats a Date object according to the specified format preset.
 *
 * @param {Date|string|number} date - The date to format (Date, ISO string, or timestamp).
 * @param {'short'|'long'|'time'|'full'|'iso'|'day'} [format='short'] - Format preset.
 * @returns {string} The formatted date string.
 *
 * @example
 * formatDate(new Date(2025, 5, 15), 'short');  // 'Jun 15'
 * formatDate(new Date(2025, 5, 15), 'long');   // 'June 15, 2025'
 * formatDate(new Date(2025, 5, 15, 14, 30), 'time');  // '2:30 PM'
 * formatDate(new Date(2025, 5, 15, 14, 30), 'full');  // 'June 15, 2025 2:30 PM'
 * formatDate(new Date(2025, 5, 15), 'iso');    // '2025-06-15'
 * formatDate(new Date(2025, 5, 15), 'day');    // 'Sunday'
 */
export function formatDate(date, format = 'short') {
  const d = _toDate(date);
  if (!d || isNaN(d.getTime())) return '';

  switch (format) {
    case 'short':
      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

    case 'long':
      return d.toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      });

    case 'time':
      return d.toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      });

    case 'full':
      return d.toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      }) + ' ' + d.toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      });

    case 'iso': {
      const yyyy = d.getFullYear();
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const dd = String(d.getDate()).padStart(2, '0');
      return `${yyyy}-${mm}-${dd}`;
    }

    case 'day':
      return d.toLocaleDateString('en-US', { weekday: 'long' });

    default:
      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }
}

/**
 * Returns the Saturday→Friday week range containing the given date.
 * Egypt's work week starts on Saturday.
 *
 * @param {Date|string|number} date - Any date within the desired week.
 * @returns {{ start: Date, end: Date }} Start (Saturday 00:00:00) and end (Friday 23:59:59.999).
 */
export function getWeekRange(date) {
  const d = _toDate(date);
  const day = d.getDay(); // 0 = Sunday, 6 = Saturday

  // Days since last Saturday: Saturday=0, Sunday=1, ..., Friday=6
  const daysSinceSaturday = (day + 1) % 7;

  const start = new Date(d);
  start.setDate(d.getDate() - daysSinceSaturday);
  start.setHours(0, 0, 0, 0);

  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  end.setHours(23, 59, 59, 999);

  return { start, end };
}

/**
 * Returns the calendar month range for the given date.
 *
 * @param {Date|string|number} date - Any date within the desired month.
 * @returns {{ start: Date, end: Date }} First day 00:00:00 and last day 23:59:59.999.
 */
export function getMonthRange(date) {
  const d = _toDate(date);

  const start = new Date(d.getFullYear(), d.getMonth(), 1, 0, 0, 0, 0);
  const end = new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59, 999);

  return { start, end };
}

/**
 * Returns the 24-hour range for the given date.
 *
 * @param {Date|string|number} date - The target date.
 * @returns {{ start: Date, end: Date }} Midnight 00:00:00 to 23:59:59.999.
 */
export function getDayRange(date) {
  const d = _toDate(date);

  const start = new Date(d);
  start.setHours(0, 0, 0, 0);

  const end = new Date(d);
  end.setHours(23, 59, 59, 999);

  return { start, end };
}

/**
 * Checks whether the given date falls on the current calendar day.
 *
 * @param {Date|string|number} date - The date to check.
 * @returns {boolean} True if the date is today.
 */
export function isToday(date) {
  const d = _toDate(date);
  const now = new Date();
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  );
}

/**
 * Checks whether the given date falls within the current Egyptian week (Sat–Fri).
 *
 * @param {Date|string|number} date - The date to check.
 * @returns {boolean} True if the date is in this week.
 */
export function isThisWeek(date) {
  const d = _toDate(date);
  const { start, end } = getWeekRange(new Date());
  return d >= start && d <= end;
}

/**
 * Checks whether the given date falls within the current calendar month.
 *
 * @param {Date|string|number} date - The date to check.
 * @returns {boolean} True if the date is in this month.
 */
export function isThisMonth(date) {
  const d = _toDate(date);
  const now = new Date();
  return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
}

/**
 * Returns a human-readable relative time string.
 *
 * @param {Date|string|number} date - The past date.
 * @returns {string} Relative time, e.g. 'just now', '2h ago', 'yesterday', '3 days ago'.
 *
 * @example
 * timeAgo(new Date(Date.now() - 60000));   // '1m ago'
 * timeAgo(new Date(Date.now() - 7200000)); // '2h ago'
 */
export function timeAgo(date) {
  const d = _toDate(date);
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();

  if (diffMs < 0) return 'just now';

  const seconds = Math.floor(diffMs / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  const weeks = Math.floor(days / 7);
  const months = Math.floor(days / 30);

  if (seconds < 60) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days === 1) return 'yesterday';
  if (days < 7) return `${days} days ago`;
  if (weeks === 1) return '1 week ago';
  if (weeks < 4) return `${weeks} weeks ago`;
  if (months === 1) return '1 month ago';
  if (months < 12) return `${months} months ago`;
  return formatDate(d, 'long');
}

/**
 * Groups an array of items by their date field into a Map.
 * Keys are 'Today', 'Yesterday', or a formatted date string.
 *
 * @param {Array<Object>} items - Array of objects containing a date field.
 * @param {string} [dateField='date'] - Property name of the date field.
 * @returns {Map<string, Array<Object>>} Map of grouped items ordered newest first.
 */
export function groupByDate(items, dateField = 'date') {
  /** @type {Map<string, Array<Object>>} */
  const groups = new Map();

  if (!items || !items.length) return groups;

  // Sort items newest first
  const sorted = [...items].sort((a, b) => {
    const da = _toDate(a[dateField]).getTime();
    const db = _toDate(b[dateField]).getTime();
    return db - da;
  });

  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);

  for (const item of sorted) {
    const d = _toDate(item[dateField]);
    let key;

    if (_isSameDay(d, today)) {
      key = 'Today';
    } else if (_isSameDay(d, yesterday)) {
      key = 'Yesterday';
    } else {
      key = formatDate(d, 'long');
    }

    if (!groups.has(key)) {
      groups.set(key, []);
    }
    groups.get(key).push(item);
  }

  return groups;
}

/**
 * Calculates the number of full days between two dates.
 *
 * @param {Date|string|number} date1 - First date.
 * @param {Date|string|number} date2 - Second date.
 * @returns {number} Absolute number of days between the two dates.
 */
export function daysBetween(date1, date2) {
  const d1 = _toDate(date1);
  const d2 = _toDate(date2);

  // Strip time component for accurate day diff
  const utc1 = Date.UTC(d1.getFullYear(), d1.getMonth(), d1.getDate());
  const utc2 = Date.UTC(d2.getFullYear(), d2.getMonth(), d2.getDate());

  return Math.abs(Math.round((utc2 - utc1) / (1000 * 60 * 60 * 24)));
}

/**
 * Returns a new Date that is the given number of days from the input date.
 *
 * @param {Date|string|number} date - The starting date.
 * @param {number} days - Number of days to add (negative to subtract).
 * @returns {Date} A new Date object.
 */
export function addDays(date, days) {
  const d = _toDate(date);
  const result = new Date(d);
  result.setDate(d.getDate() + days);
  return result;
}

/* ──────────────────────────────────────────────
 * Private helpers
 * ────────────────────────────────────────────── */

/**
 * Coerces a value to a Date object.
 * @private
 * @param {Date|string|number} val - Date, ISO string, or timestamp.
 * @returns {Date}
 */
function _toDate(val) {
  if (val instanceof Date) return new Date(val);
  return new Date(val);
}

/**
 * Checks whether two Dates fall on the same calendar day.
 * @private
 * @param {Date} a
 * @param {Date} b
 * @returns {boolean}
 */
function _isSameDay(a, b) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}
