// The day that is as far from `to` as the given one is from `from`. Dates without a time are
// read as UTC, so a change to summer time never moves a day.
export const shiftedDay = (day: string, from: string, to: string): string =>
  new Date(Date.parse(day) - Date.parse(from) + Date.parse(to)).toISOString().slice(0, 10);
