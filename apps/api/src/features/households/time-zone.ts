const ianaNamePattern = /^[A-Za-z][A-Za-z0-9_+-]*(\/[A-Za-z0-9_+-]+)*$/;

const knownTimeZones = new Map(
  [...Intl.supportedValuesOf('timeZone'), 'UTC'].map((zone) => [zone.toLowerCase(), zone]),
);

export const canonicalTimeZone = (value: string): string | undefined => {
  if (!ianaNamePattern.test(value)) {
    return undefined;
  }
  try {
    Intl.DateTimeFormat('en', { timeZone: value });
    return knownTimeZones.get(value.toLowerCase()) ?? value;
  } catch {
    return undefined;
  }
};
