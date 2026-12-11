const { escapeRegex } = require('../../src/utils/regex');

describe('escapeRegex', () => {
  it('escapes all regular expression metacharacters literally', () => {
    const raw = 'Rock & Roll (Live) [2026] $100+ *.?^|\\';
    const escaped = escapeRegex(raw);
    const regex = new RegExp(escaped, 'i');

    expect(regex.test(raw)).toBe(true);
    expect(regex.test('Rock & Roll Live 2026 100')).toBe(false);
  });
});
