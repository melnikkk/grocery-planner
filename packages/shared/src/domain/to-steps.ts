// Counts how many steps, such as thousandths, a value is. Cutting to 15 digits first removes
// floating-point noise: 2.001 / 2 is 1000.4999999999999 thousandths and has to round up.
export const toSteps = (value: number, stepsPerUnit: number): number =>
  Math.round(Number((value * stepsPerUnit).toPrecision(15)));
