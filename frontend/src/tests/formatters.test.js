import { describe, expect, it } from 'vitest';
import {
  formatPaiseToINR,
  rupeesInputToPaise,
  paiseToRupeesInput,
  istDateRangeToIsoBounds,
  istDateTimeInputToIso,
  formatEventDateIST,
} from '../utils/formatters';

describe('formatters utility', () => {
  it('formats paise into Indian Rupee display strings', () => {
    expect(formatPaiseToINR(49900)).toBe('₹499.00');
    expect(formatPaiseToINR(0)).toBe('₹0.00');
    expect(formatPaiseToINR(125050)).toBe('₹1,250.50');
  });

  it('converts valid rupee inputs to integer paise without floating-point errors', () => {
    expect(rupeesInputToPaise('499')).toBe(49900);
    expect(rupeesInputToPaise('499.99')).toBe(49999);
    expect(rupeesInputToPaise('19.99')).toBe(1999);
    expect(rupeesInputToPaise('0')).toBe(0);
    expect(rupeesInputToPaise('')).toBeNull();
    expect(rupeesInputToPaise('-10')).toBeNull();
    expect(rupeesInputToPaise('12.345')).toBeNull();
    expect(rupeesInputToPaise('abc')).toBeNull();
  });

  it('converts paise back to rupee form input string', () => {
    expect(paiseToRupeesInput(49900)).toBe('499.00');
    expect(paiseToRupeesInput(0)).toBe('0.00');
  });

  it('builds IST (+05:30) date range bounds and datetime-local ISO strings', () => {
    expect(istDateRangeToIsoBounds('2026-12-20', '2026-12-25')).toEqual({
      startDate: '2026-12-20T00:00:00+05:30',
      endDate: '2026-12-25T23:59:59+05:30',
    });

    expect(istDateTimeInputToIso('2026-12-20T18:30')).toBe('2026-12-20T18:30:00+05:30');
    expect(formatEventDateIST('2026-12-20T13:00:00.000Z')).toContain('2026');
  });
});
