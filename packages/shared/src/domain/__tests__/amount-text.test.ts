import { describe, expect, it } from 'vitest';
import { amountText, needText } from '../amount-text';
import type { Need } from '../need';

const need = (overrides: Partial<Need>): Need => ({ g: null, ml: null, pcs: null, ...overrides });

describe('needText', () => {
  it.each([
    [0.001, '0.01 g'],
    [0.333, '0.33 g'],
    [1.005, '1.01 g'],
    [2.5, '2.5 g'],
    [9.999, '10 g'],
    [10.4, '10 g'],
    [999.4, '999 g'],
    [999.6, '1 kg'],
    [1000, '1 kg'],
    [1200, '1.2 kg'],
    [1234.5, '1.23 kg'],
    [999_999_000, '999999 kg'],
  ])('reads %d grams as %s', (g, text) => {
    expect(needText(need({ g }))).toBe(text);
  });

  it('reads millilitres in litres from 1000', () => {
    expect(needText(need({ ml: 750 }))).toBe('750 ml');
    expect(needText(need({ ml: 1500 }))).toBe('1.5 l');
  });

  it('rounds pieces up', () => {
    expect(needText(need({ pcs: 2.001 }))).toBe('3 pcs');
  });

  it('joins incompatible amounts, weight first and pieces last', () => {
    expect(needText({ g: 200, ml: 15, pcs: 2 })).toBe('200 g + 15 ml + 2 pcs');
    expect(needText(need({ g: 200, pcs: 2 }))).toBe('200 g + 2 pcs');
  });

  it('has no text for to taste', () => {
    expect(needText(need({}))).toBeNull();
  });
});

describe('amountText', () => {
  const kilogram = { amount: 1, unit: 'kg' } as const;

  it('adds the packs to buy', () => {
    expect(amountText({ need: need({ g: 1200 }), pack: kilogram })).toBe('1.2 kg (2 × 1 kg)');
  });

  it('leaves out packs that do not fit the amount', () => {
    expect(amountText({ need: need({ pcs: 2 }), pack: kilogram })).toBe('2 pcs');
  });

  it('counts only the part that fits the pack', () => {
    expect(amountText({ need: need({ g: 200, pcs: 2 }), pack: kilogram })).toBe(
      '200 g + 2 pcs (1 × 1 kg)',
    );
  });

  it('has no text for to taste, even with a pack size', () => {
    expect(amountText({ need: need({}), pack: kilogram })).toBeNull();
  });
});
