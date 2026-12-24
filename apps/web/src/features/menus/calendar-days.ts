// A calendar day has no time zone, so it is read and written as UTC to keep the same day.
const dayFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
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

export const formatDateRange = ({ startDate, endDate }: DateRange): string =>
  startDate === endDate ? formatDay(startDate) : `${formatDay(startDate)} – ${formatDay(endDate)}`;

export const daysOfRange = ({ startDate, endDate }: DateRange): Array<string> => {
  const first = toUtcDate(startDate).getTime();
  const count = (toUtcDate(endDate).getTime() - first) / millisecondsPerDay + 1;
  return Array.from({ length: count }, (_, index) =>
    new Date(first + index * millisecondsPerDay).toISOString().slice(0, 10),
  );
};
