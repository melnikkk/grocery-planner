// A calendar day has no time zone, so it is read and written as UTC to keep the same day.
const dayFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

const yearlessFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});

const weekdayFormat = new Intl.DateTimeFormat('en-GB', { weekday: 'short', timeZone: 'UTC' });

const millisecondsPerDay = 86_400_000;

interface DateRange {
  startDate: string;
  endDate: string;
}

const toUtcDate = (day: string): Date => new Date(`${day}T00:00:00Z`);

const formatDay = (day: string): string => dayFormat.format(toUtcDate(day));

// Formatted in two parts, because one format puts a comma after the weekday.
export const formatWeekday = (day: string): string =>
  `${weekdayFormat.format(toUtcDate(day))} ${formatDay(day)}`;

const formatDayOfMonth = (day: string): string =>
  `${weekdayFormat.format(toUtcDate(day))} ${toUtcDate(day).getUTCDate()}`;

const formatDayAndMonth = (day: string): string =>
  `${weekdayFormat.format(toUtcDate(day))} ${yearlessFormat.format(toUtcDate(day))}`;

// Among the days of one menu the month goes without saying, unless the menu is longer than four
// weeks and two of its days could share a weekday and a number, such as Thu 5 Feb and Thu 5 Mar.
export const dayFormatAmong = (days: ReadonlyArray<string>): ((day: string) => string) =>
  days.length > 28 ? formatDayAndMonth : formatDayOfMonth;

const formatRange = ({ startDate, endDate }: DateRange, format: (day: string) => string): string =>
  startDate === endDate ? format(startDate) : `${format(startDate)} – ${format(endDate)}`;

export const formatDateRange = (range: DateRange): string => formatRange(range, formatDay);

// For where the year would not fit and the menu is already known.
export const formatShortDateRange = (range: DateRange): string =>
  formatRange(range, (day) => yearlessFormat.format(toUtcDate(day)));

export const daysOfRange = ({ startDate, endDate }: DateRange): Array<string> => {
  const first = toUtcDate(startDate).getTime();
  const count = (toUtcDate(endDate).getTime() - first) / millisecondsPerDay + 1;
  return Array.from({ length: count }, (_, index) =>
    new Date(first + index * millisecondsPerDay).toISOString().slice(0, 10),
  );
};
