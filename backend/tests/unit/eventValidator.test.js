const {
  createEventSchema,
  updateEventSchema,
  searchEventsQuerySchema,
} = require('../../src/validators/eventValidator');

describe('eventValidator', () => {
  describe('createEventSchema', () => {
    it('normalizes eventCode to uppercase and accepts valid integer paise and future date', () => {
      const futureDate = new Date(Date.now() + 86400000).toISOString();
      const parsed = createEventSchema.parse({
        eventCode: '  evt-2026-01 ',
        name: '  Indie Rock Night  ',
        venue: '  Bengaluru Palace  ',
        category: 'concert',
        dateTime: futureDate,
        ticketPrice: 49900,
        seatsAvailable: 100,
      });

      expect(parsed.eventCode).toBe('EVT-2026-01');
      expect(parsed.name).toBe('Indie Rock Night');
      expect(parsed.venue).toBe('Bengaluru Palace');
      expect(parsed.ticketPrice).toBe(49900);
      expect(parsed.seatsAvailable).toBe(100);
    });

    it('rejects non-integer ticketPrice, past dateTime, and unknown category', () => {
      const pastDate = new Date(Date.now() - 86400000).toISOString();
      const result = createEventSchema.safeParse({
        eventCode: 'EVT-BAD',
        name: 'Bad Event',
        venue: 'Venue',
        category: 'invalid-category',
        dateTime: pastDate,
        ticketPrice: 499.5,
        seatsAvailable: -1,
      });

      expect(result.success).toBe(false);
    });
  });

  describe('updateEventSchema', () => {
    it('rejects direct seatsAvailable overwrite and empty updates', () => {
      const seatOverwrite = updateEventSchema.safeParse({ seatsAvailable: 500 });
      expect(seatOverwrite.success).toBe(false);

      const emptyUpdate = updateEventSchema.safeParse({});
      expect(emptyUpdate.success).toBe(false);
    });
  });

  describe('searchEventsQuerySchema', () => {
    it('rejects unknown query params and reversed price or date ranges', () => {
      expect(searchEventsQuerySchema.safeParse({ unknownFilter: 'abc' }).success).toBe(false);
      expect(
        searchEventsQuerySchema.safeParse({ minPrice: '50000', maxPrice: '10000' }).success
      ).toBe(false);
      expect(
        searchEventsQuerySchema.safeParse({
          startDate: '2027-05-10T00:00:00.000Z',
          endDate: '2027-05-01T00:00:00.000Z',
        }).success
      ).toBe(false);
      expect(searchEventsQuerySchema.safeParse({ minPrice: '12.5' }).success).toBe(false);
    });
  });
});
