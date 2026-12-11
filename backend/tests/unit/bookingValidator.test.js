const { bookTicketsSchema, addSeatsSchema } = require('../../src/validators/bookingValidator');

describe('bookingValidator', () => {
  describe('bookTicketsSchema', () => {
    it('accepts positive whole integer ticket counts', () => {
      expect(bookTicketsSchema.parse({ tickets: 3 })).toEqual({ tickets: 3 });
    });

    it('rejects zero, negative, fractional, and non-numeric ticket counts', () => {
      expect(bookTicketsSchema.safeParse({ tickets: 0 }).success).toBe(false);
      expect(bookTicketsSchema.safeParse({ tickets: -2 }).success).toBe(false);
      expect(bookTicketsSchema.safeParse({ tickets: 1.5 }).success).toBe(false);
      expect(bookTicketsSchema.safeParse({ tickets: '2' }).success).toBe(false);
    });
  });

  describe('addSeatsSchema', () => {
    it('accepts positive whole integer seat counts', () => {
      expect(addSeatsSchema.parse({ seats: 50 })).toEqual({ seats: 50 });
    });

    it('rejects zero, negative, and fractional seat counts', () => {
      expect(addSeatsSchema.safeParse({ seats: 0 }).success).toBe(false);
      expect(addSeatsSchema.safeParse({ seats: -10 }).success).toBe(false);
      expect(addSeatsSchema.safeParse({ seats: 2.5 }).success).toBe(false);
    });
  });
});
