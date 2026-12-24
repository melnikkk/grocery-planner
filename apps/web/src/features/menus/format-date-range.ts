// A calendar day has no time zone, so it is read and written as UTC to keep the same day.
const dayFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

const formatDay = (day: string): string => dayFormat.format(new Date(`${day}T00:00:00Z`));

export const formatDateRange = ({
  startDate,
  endDate,
}: {
  startDate: string;
  endDate: string;
}): string =>
  startDate === endDate ? formatDay(startDate) : `${formatDay(startDate)} – ${formatDay(endDate)}`;
