import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const src = join(import.meta.dirname, '../../..');
const css = readFileSync(join(src, 'index.css'), 'utf8');

type Color = [lightness: number, chroma: number, hue: number];

const colorsOf = (selector: string): Map<string, Color> => {
  const block = css.split(`\n${selector} {`)[1]?.split('\n}')[0] ?? '';
  return new Map(
    [...block.matchAll(/--([\w-]+): oklch\(([\d.]+) ([\d.]+) ([\d.]+)\)/g)].map(
      ([, name = '', ...values]) => {
        const [lightness = 0, chroma = 0, hue = 0] = values.map(Number);
        return [name, [lightness, chroma, hue]];
      },
    ),
  );
};

// OKLCH to linear sRGB, then to the relative luminance of WCAG.
const luminance = ([lightness, chroma, hue]: Color): number => {
  const angle = (hue * Math.PI) / 180;
  const a = chroma * Math.cos(angle);
  const b = chroma * Math.sin(angle);
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const red = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const green = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const blue = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s;
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
};

const contrast = (colors: Map<string, Color>, first: string, second: string): number => {
  const [darker = 0, lighter = 0] = [first, second]
    .map((name) => {
      const color = colors.get(name);
      if (color === undefined) {
        throw new Error(`No color --${name}`);
      }
      return luminance(color);
    })
    .toSorted((one, other) => one - other);
  return (lighter + 0.05) / (darker + 0.05);
};

const surfaces = ['background', 'card', 'popover'];
const onEverySurface = (name: string): Array<[string, string]> =>
  surfaces.map((surface) => [name, surface]);

describe.each([':root', '.dark'])('the colors of %s', (selector) => {
  const colors = colorsOf(selector);

  it.each([
    ...['foreground', 'muted-foreground', 'primary', 'destructive', 'warning'].flatMap(
      onEverySurface,
    ),
    ['primary-foreground', 'primary'],
    ['secondary-foreground', 'secondary'],
    ['muted-foreground', 'muted'],
    ['accent-foreground', 'accent'],
    ['muted-foreground', 'accent'],
    ['destructive', 'destructive-muted'],
    ['background', 'destructive'],
    ['warning', 'warning-muted'],
  ])('make %s text readable on %s', (text, surface) => {
    expect(contrast(colors, text, surface)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(['input', 'primary', 'ring', 'destructive'].flatMap(onEverySurface))(
    'make a %s outline visible on %s',
    (outline, surface) => {
      expect(contrast(colors, outline, surface)).toBeGreaterThanOrEqual(3);
    },
  );
});

it('gives no component a fixed color, except the fridge and the browser bar', () => {
  const fixedColor =
    /#[\da-f]{3,8}\b|\b(?:oklch|rgba?|hsla?)\(|-(?:black|white|(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d+)\b/i;
  const offenders = globSync('**/*.{ts,tsx}', { cwd: src })
    .filter((file) => !file.includes('__tests__'))
    .filter((file) => fixedColor.test(readFileSync(join(src, file), 'utf8')));

  expect(offenders.toSorted()).toEqual([
    'app/apply-theme.ts',
    'features/theme/components/fridge-drawing.tsx',
  ]);
});
